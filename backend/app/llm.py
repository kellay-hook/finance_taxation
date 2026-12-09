from __future__ import annotations

import os
import time
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Any

import httpx
from sqlalchemy.orm import Session

from .crypto import decrypt, encrypt, mask
from .models import (
    AccountSet,
    Client,
    Contract,
    FilingTask,
    Invoice,
    KnowledgeDoc,
    Receivable,
    RiskEvent,
    Tenant,
    TenantSetting,
)

PROVIDER_LABELS = {
    "ollama": "本地 Ollama",
    "deepseek": "DeepSeek",
    "openai": "OpenAI 兼容",
    "disabled": "未连接",
}

DEFAULT_OLLAMA_BASE = "http://127.0.0.1:11434/v1"
DEFAULT_OLLAMA_MODEL = "qwen2:7b-instruct"
DEFAULT_DEEPSEEK_BASE = "https://api.deepseek.com/v1"
DEFAULT_DEEPSEEK_MODEL = "deepseek-chat"
DEFAULT_OPENAI_BASE = "https://api.openai.com/v1"
DEFAULT_OPENAI_MODEL = "gpt-4o-mini"

SYSTEM_PROMPT = (
    "你是「财税云台」的 AI 助手，服务于代理记账机构的会计、报税会计和企业主。\n"
    "必须遵守：\n"
    "1. 使用简体中文，先给结论，再给依据和可执行步骤。\n"
    "2. 金额、客户名称、申报状态、日期等业务事实，只能来自提供的「业务快照」；不能臆造。\n"
    "3. 使用了知识库片段时，在相关句子后标注 [来源: 文档标题]。\n"
    "4. 业务快照或知识库没有的信息，明确说明缺少什么，并给出下一步补充建议。\n"
    "5. 不得直接执行开票、记账、申报、付款等写操作，只能给出草稿或建议，并说明需要人工审批。\n"
    "6. 不要编造政策文号、税率或优惠金额；政策以主管税务机关口径为准。\n"
)

_BUSINESS_KEYWORDS = (
    "客户", "合同", "应收", "欠费", "催收", "发票", "申报", "报税", "风险", "税负",
    "账套", "凭证", "记账", "结账", "工资", "资产", "本月", "上月", "这个月", "逾期",
    "待办", "进度", "多少户", "哪些", "哪家",
)

_ollama_cache: dict[str, Any] = {"at": 0.0, "models": []}


class LLMError(RuntimeError):
    pass


@dataclass
class LLMConfig:
    provider: str
    base_url: str
    model: str
    api_key: str = ""
    temperature: float = 0.2
    max_tokens: int = 1500
    timeout: float = 180.0
    mode: str = "auto"

    @property
    def label(self) -> str:
        return PROVIDER_LABELS.get(self.provider, self.provider)

    @property
    def configured(self) -> bool:
        if self.provider == "disabled" or not self.base_url or not self.model:
            return False
        return bool(self.api_key) or self.provider == "ollama"

    @property
    def public_id(self) -> str:
        return f"{self.provider}:{self.model}"


def _env(*names: str, default: str = "") -> str:
    for name in names:
        value = os.getenv(name, "").strip()
        if value:
            return value
    return default


def _env_api_key() -> str:
    return _env("AI_API_KEY", "DEEPSEEK_API_KEY", "OPENAI_API_KEY")


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, "") or default)
    except ValueError:
        return default


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, "") or default)
    except ValueError:
        return default


def defaults_for(provider: str) -> tuple[str, str]:
    if provider == "deepseek":
        return (
            _env("DEEPSEEK_BASE_URL", "AI_API_BASE", default=DEFAULT_DEEPSEEK_BASE),
            _env("DEEPSEEK_MODEL", "AI_MODEL", default=DEFAULT_DEEPSEEK_MODEL),
        )
    if provider == "openai":
        return (
            _env("OPENAI_BASE_URL", "AI_API_BASE", default=DEFAULT_OPENAI_BASE),
            _env("OPENAI_MODEL", "AI_MODEL", default=DEFAULT_OPENAI_MODEL),
        )
    return (
        _env("AI_OLLAMA_BASE", "OLLAMA_BASE_URL", default=DEFAULT_OLLAMA_BASE),
        _env("AI_OLLAMA_MODEL", default=DEFAULT_OLLAMA_MODEL),
    )


def ollama_root(base_url: str = "") -> str:
    base = (base_url or _env("AI_OLLAMA_BASE", "OLLAMA_BASE_URL", default=DEFAULT_OLLAMA_BASE)).rstrip("/")
    if base.endswith("/v1"):
        base = base[:-3].rstrip("/")
    return base


def list_ollama_models(base_url: str = "", force: bool = False) -> list[str]:
    now = time.time()
    if not force and _ollama_cache["models"] and now - float(_ollama_cache["at"]) < 8:
        return list(_ollama_cache["models"])
    timeout = _env_float("AI_OLLAMA_DISCOVERY_TIMEOUT", 2.5)
    try:
        response = httpx.get(f"{ollama_root(base_url)}/api/tags", timeout=timeout)
        if response.status_code != 200:
            return []
        data = response.json()
        models = [str(item.get("name", "")) for item in data.get("models", []) if item.get("name")]
        embed_hints = ("embed", "bge", "minilm", "nomic")
        chat_models = [name for name in models if not any(hint in name.lower() for hint in embed_hints)]
        models = sorted(chat_models or models)
        _ollama_cache["models"] = models
        _ollama_cache["at"] = now
        return models
    except Exception:
        return []


def _saved_value(db: Session, tenant_id: str) -> tuple[dict[str, Any], Any]:
    row = (
        db.query(TenantSetting)
        .filter(TenantSetting.tenant_id == tenant_id, TenantSetting.key == "ai_config")
        .first()
    )
    if not row or not isinstance(row.value, dict):
        return {}, None
    return dict(row.value), row.updated_at


def _decrypt_key(value: dict[str, Any]) -> str:
    cipher = value.get("apiKeyCipher")
    if not cipher:
        return ""
    try:
        return decrypt(str(cipher))
    except Exception:
        return ""


def _detect_auto_provider(api_key: str) -> tuple[str, str]:
    requested = _env("AI_PROVIDER", default="auto").lower()
    if requested in ("ollama", "deepseek", "openai"):
        return requested, "env"
    base = _env("AI_API_BASE", "OPENAI_BASE_URL")
    if api_key and (not base or "deepseek" in base.lower()):
        return "deepseek", "auto"
    if base and "11434" in base:
        return "ollama", "auto"
    if api_key:
        return "deepseek", "auto"
    return "ollama", "auto"


def resolve_config(db: Session, tenant_id: str) -> LLMConfig:
    saved, _ = _saved_value(db, tenant_id)
    saved_key = _decrypt_key(saved)
    env_key = _env_api_key()
    api_key = saved_key or env_key

    forced = _env("AI_PROVIDER", default="").lower()
    requested = str(saved.get("provider") or forced or "auto").lower()
    if forced == "disabled" and not saved.get("provider"):
        requested = "disabled"
    provider, _ = _detect_auto_provider(api_key) if requested == "auto" else (requested, "saved")
    if provider not in ("ollama", "deepseek", "openai", "disabled"):
        provider = "ollama"

    default_base, default_model = defaults_for(provider)
    base_url = str(saved.get("baseUrl") or "").strip()
    model = str(saved.get("model") or "").strip()

    if provider == "ollama" and (not base_url or "deepseek" in base_url):
        base_url = default_base
    if provider == "deepseek" and (not base_url or "11434" in base_url):
        base_url = default_base
    if not base_url:
        base_url = default_base
    if not model:
        model = default_model
    if provider == "ollama" and model.lower().startswith("deepseek"):
        model = default_model

    temperature = float(saved.get("temperature") or _env_float("AI_TEMPERATURE", 0.2))
    max_tokens = int(saved.get("maxTokens") or _env_int("AI_MAX_TOKENS", 1500))
    timeout = _env_float("AI_TIMEOUT_SECONDS", 180.0)

    return LLMConfig(
        provider=provider,
        base_url=base_url.rstrip("/"),
        model=model,
        api_key=api_key,
        temperature=max(0.0, min(1.5, temperature)),
        max_tokens=max(64, min(4096, max_tokens)),
        timeout=max(10.0, timeout),
        mode=requested,
    )


def _config_for(provider: str, api_key: str = "") -> LLMConfig:
    base, model = defaults_for(provider)
    return LLMConfig(
        provider=provider,
        base_url=base.rstrip("/"),
        model=model,
        api_key=api_key or _env_api_key(),
        temperature=_env_float("AI_TEMPERATURE", 0.2),
        max_tokens=_env_int("AI_MAX_TOKENS", 1500),
        timeout=_env_float("AI_TIMEOUT_SECONDS", 180.0),
        mode="auto",
    )


def config_with_overrides(
    db: Session,
    tenant_id: str,
    provider: str | None = None,
    base_url: str | None = None,
    model: str | None = None,
    api_key: str | None = None,
) -> LLMConfig:
    current = resolve_config(db, tenant_id)
    target = (provider or current.provider).lower()
    if target not in ("ollama", "deepseek", "openai"):
        target = current.provider
    key = (api_key or "").strip()
    if not key:
        key = current.api_key if target == current.provider else (_env_api_key() if target in ("deepseek", "openai") else "")
    default_base, default_model = defaults_for(target)
    base = (base_url or "").strip()
    if not base:
        base = current.base_url if target == current.provider else default_base
    if target == "ollama" and "deepseek" in base:
        base = default_base
    if target == "deepseek" and "11434" in base:
        base = default_base
    selected_model = (model or "").strip() or (current.model if target == current.provider else default_model)
    return LLMConfig(
        provider=target,
        base_url=base.rstrip("/"),
        model=selected_model,
        api_key=key,
        temperature=current.temperature,
        max_tokens=current.max_tokens,
        timeout=current.timeout,
        mode=current.mode,
    )


def public_config(db: Session, tenant_id: str) -> dict[str, Any]:
    saved, updated_at = _saved_value(db, tenant_id)
    cfg = resolve_config(db, tenant_id)
    return {
        "provider": cfg.provider,
        "providerLabel": cfg.label,
        "baseUrl": cfg.base_url,
        "model": cfg.model,
        "temperature": cfg.temperature,
        "maxTokens": cfg.max_tokens,
        "hasApiKey": bool(cfg.api_key),
        "apiKeyMasked": mask(cfg.api_key) if cfg.api_key else "",
        "mode": cfg.mode,
        "configured": cfg.configured,
        "updatedAt": updated_at,
    }


def save_config(db: Session, tenant_id: str, data: dict[str, Any]) -> dict[str, Any]:
    row = (
        db.query(TenantSetting)
        .filter(TenantSetting.tenant_id == tenant_id, TenantSetting.key == "ai_config")
        .first()
    )
    value = dict(row.value) if row and isinstance(row.value, dict) else {}

    provider = data.get("provider")
    if provider is not None:
        provider = str(provider).lower()
        if provider not in ("auto", "ollama", "deepseek", "openai"):
            raise ValueError("不支持的模型服务商")
        value["provider"] = provider
    for source, target in (("baseUrl", "baseUrl"), ("model", "model")):
        if data.get(source) is not None:
            value[target] = str(data[source]).strip()
    if data.get("temperature") is not None:
        value["temperature"] = max(0.0, min(1.5, float(data["temperature"])))
    if data.get("maxTokens") is not None:
        value["maxTokens"] = max(64, min(4096, int(data["maxTokens"])))
    if "apiKey" in data and data["apiKey"] is not None:
        key = str(data["apiKey"]).strip()
        if key:
            value["apiKeyCipher"] = encrypt(key)
        else:
            value.pop("apiKeyCipher", None)

    if not row:
        row = TenantSetting(tenant_id=tenant_id, key="ai_config", value=value)
        db.add(row)
    else:
        row.value = value
        from datetime import datetime, timezone

        row.updated_at = datetime.now(timezone.utc)
    db.flush()
    return public_config(db, tenant_id)


def provider_status(db: Session, tenant_id: str, probe: bool = False) -> dict[str, Any]:
    cfg = resolve_config(db, tenant_id)
    models = list_ollama_models()
    saved_key = bool(_decrypt_key(_saved_value(db, tenant_id)[0])) or bool(_env_api_key())
    reachable: bool | None = None
    error: str | None = None
    if probe and cfg.configured:
        result = test_connection(cfg)
        reachable = bool(result["ok"])
        error = result.get("error")
    elif cfg.provider == "ollama":
        reachable = bool(models)
        if not models:
            error = "本地 Ollama 未启动或端口 11434 不可访问"

    return {
        "provider": cfg.provider,
        "providerLabel": cfg.label,
        "model": cfg.model,
        "baseUrl": cfg.base_url,
        "mode": cfg.mode,
        "configured": cfg.configured,
        "reachable": reachable,
        "localAvailable": bool(models),
        "localModels": models,
        "hasApiKey": saved_key,
        "error": error,
    }


def _extract_text(data: dict[str, Any]) -> str:
    choices = data.get("choices") or []
    if not choices:
        raise LLMError("模型返回格式异常：缺少 choices")
    message = choices[0].get("message") or {}
    content = str(message.get("content") or "").strip()
    if content:
        return content
    reasoning = str(message.get("reasoning") or message.get("reasoning_content") or "").strip()
    if reasoning:
        return reasoning
    raise LLMError("模型未返回正文（可能触发了 max_tokens 限制）")


def chat_completion(config: LLMConfig, messages: list[dict[str, str]], max_tokens: int | None = None) -> tuple[str, dict[str, Any]]:
    if not config.configured:
        if config.provider == "deepseek" and not config.api_key:
            raise LLMError("DeepSeek 未配置 API Key")
        raise LLMError("模型服务未配置")
    url = f"{config.base_url}/chat/completions"
    headers = {"Content-Type": "application/json"}
    if config.api_key:
        headers["Authorization"] = f"Bearer {config.api_key}"
    payload = {
        "model": config.model,
        "messages": messages,
        "temperature": config.temperature,
        "max_tokens": max_tokens or config.max_tokens,
        "stream": False,
    }
    try:
        with httpx.Client(timeout=config.timeout) as client:
            response = client.post(url, headers=headers, json=payload)
    except httpx.TimeoutException as exc:
        raise LLMError(f"{config.label} 请求超时（{int(config.timeout)} 秒）") from exc
    except Exception as exc:
        raise LLMError(f"{config.label} 连接失败：{exc}") from exc

    if response.status_code != 200:
        snippet = response.text[:300].replace("\n", " ")
        raise LLMError(f"{config.label} 返回 {response.status_code}：{snippet}")
    try:
        data = response.json()
    except Exception as exc:
        raise LLMError(f"{config.label} 返回非 JSON 内容") from exc
    return _extract_text(data), data


def test_connection(config: LLMConfig, message: str = "请只回复四个字：连接正常") -> dict[str, Any]:
    started = time.perf_counter()
    try:
        text, _ = chat_completion(
            config,
            [
                {"role": "system", "content": "你是连接测试助手，只回复用户要求的内容。"},
                {"role": "user", "content": message},
            ],
            max_tokens=64,
        )
        return {
            "ok": True,
            "provider": config.provider,
            "providerLabel": config.label,
            "model": config.model,
            "latencyMs": int((time.perf_counter() - started) * 1000),
            "reply": text[:200],
            "error": None,
        }
    except LLMError as exc:
        return {
            "ok": False,
            "provider": config.provider,
            "providerLabel": config.label,
            "model": config.model,
            "latencyMs": int((time.perf_counter() - started) * 1000),
            "reply": "",
            "error": str(exc),
        }


def build_candidates(db: Session, tenant_id: str) -> tuple[LLMConfig, list[LLMConfig], list[str]]:
    primary = resolve_config(db, tenant_id)
    candidates = [primary]
    errors: list[str] = []
    allow_fallback = _env("AI_ALLOW_FALLBACK", default="1") != "0"
    if allow_fallback and primary.mode == "auto":
        if primary.provider != "deepseek" and _env_api_key():
            candidates.append(_config_for("deepseek", _env_api_key()))
        if primary.provider != "ollama" and list_ollama_models():
            candidates.append(_config_for("ollama"))
    return primary, candidates, errors


def generate_answer(db: Session, tenant_id: str, messages: list[dict[str, str]]) -> tuple[str | None, dict[str, Any]]:
    primary, candidates, _ = build_candidates(db, tenant_id)
    errors: list[str] = []
    seen: set[str] = set()
    for index, config in enumerate(candidates):
        key = config.public_id
        if key in seen:
            continue
        seen.add(key)
        try:
            text, _ = chat_completion(config, messages)
            return text, {
                "provider": config.provider,
                "providerLabel": config.label,
                "model": config.model,
                "mode": "model",
                "fallback": index > 0,
                "error": None,
            }
        except LLMError as exc:
            errors.append(str(exc))
    return None, {
        "provider": primary.provider,
        "providerLabel": primary.label,
        "model": primary.model,
        "mode": "offline",
        "fallback": False,
        "error": "；".join(errors) if errors else "没有可用的大模型",
    }


def _money(value: Any) -> str:
    try:
        return f"{float(Decimal(str(value))):,.2f}"
    except Exception:
        return "0.00"


def wants_business_context(question: str) -> bool:
    return any(keyword in question for keyword in _BUSINESS_KEYWORDS)


def business_snapshot(db: Session, tenant_id: str) -> str:
    tenant = db.get(Tenant, tenant_id)
    today = date.today()
    clients = db.query(Client).filter(Client.tenant_id == tenant_id, Client.deleted == False).all()  # noqa: E712
    contracts = db.query(Contract).filter(Contract.tenant_id == tenant_id).all()
    receivables = db.query(Receivable).filter(Receivable.tenant_id == tenant_id).all()
    invoices = db.query(Invoice).filter(Invoice.tenant_id == tenant_id).all()
    filings = db.query(FilingTask).filter(FilingTask.tenant_id == tenant_id).all()
    risks = db.query(RiskEvent).filter(RiskEvent.tenant_id == tenant_id).all()
    account_sets = db.query(AccountSet).filter(AccountSet.tenant_id == tenant_id).all()

    service_count = sum(1 for client in clients if client.status == "服务中")
    overdue = [
        item for item in receivables
        if float(item.received or 0) < float(item.amount or 0)
        and (item.status == "已逾期" or (item.due_date and item.due_date < today))
    ]
    outstanding = sum(max(0.0, float(item.amount or 0) - float(item.received or 0)) for item in receivables)
    sales_invoices = [item for item in invoices if item.direction == "销项"]
    invoice_total = sum(float(item.amount or 0) for item in sales_invoices)
    pending_invoices = [item for item in sales_invoices if item.status in ("待审批", "草稿")]
    abnormal_invoices = [item for item in sales_invoices if item.status == "异常"]
    pending_filings = [item for item in filings if item.status in ("未申报", "待申报", "申报中")]
    open_risks = [item for item in risks if item.status not in ("已关闭", "已处置", "已解除")]
    high_risks = [item for item in open_risks if item.level == "高"]
    open_sets = [item for item in account_sets if item.status != "已结账"]

    lines = [f"业务快照（租户：{tenant.name if tenant else tenant_id}；统计日期：{today.isoformat()}）："]
    lines.append(f"- 客户 {len(clients)} 户，其中服务中 {service_count} 户。")
    lines.append(
        f"- 合同 {len(contracts)} 份；应收合计 ¥{_money(sum(float(c.amount or 0) for c in contracts))}，"
        f"未收余额 ¥{_money(outstanding)}，逾期应收 {len(overdue)} 笔。"
    )
    lines.append(
        f"- 销项发票 {len(sales_invoices)} 张，金额合计 ¥{_money(invoice_total)}；"
        f"待审批/草稿 {len(pending_invoices)} 张；异常 {len(abnormal_invoices)} 张。"
    )
    lines.append(
        f"- 申报任务 {len(filings)} 个，未完成 {len(pending_filings)} 个；"
        f"账套 {len(account_sets)} 套，未结账 {len(open_sets)} 套。"
    )
    lines.append(f"- 风险事件 {len(open_risks)} 条待处理，其中高风险 {len(high_risks)} 条。")

    risk_clients = sorted({item.client_name for item in high_risks})[:5]
    if risk_clients:
        lines.append("- 高风险客户：" + "、".join(risk_clients))
    for item in open_risks[:5]:
        lines.append(
            f"- 风险明细：{item.client_name} / {item.type} / 等级{item.level} / 状态{item.status}"
            f" / {item.description[:60]}"
        )
    for item in overdue[:5]:
        lines.append(
            f"- 逾期应收：{item.client_name} / {item.period} / 未收 ¥{_money(float(item.amount or 0) - float(item.received or 0))}"
            f" / 到期 {item.due_date}"
        )
    for item in pending_invoices[:5]:
        lines.append(f"- 待处理发票：{item.client_name} / {item.type} / ¥{_money(item.amount)} / {item.status}")
    return "\n".join(lines)


def build_messages(
    question: str,
    docs: list[KnowledgeDoc],
    snapshot: str,
    history: list[dict[str, str]] | None = None,
) -> list[dict[str, str]]:
    context_parts: list[str] = []
    if snapshot:
        context_parts.append("【业务快照】\n" + snapshot)
    if docs:
        blocks = []
        for doc in docs:
            blocks.append(f"[{doc.title}]（来源：{doc.source}）\n{doc.content}")
        context_parts.append("【知识库片段】\n" + "\n\n".join(blocks))
    if not context_parts:
        context_parts.append("【上下文】未检索到知识库片段，也未获取到业务快照。请基于通用财税知识回答，并明确提示用户以主管税务机关口径为准。")

    messages: list[dict[str, str]] = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n" + "\n\n".join(context_parts)}
    ]
    for item in (history or [])[-6:]:
        role = item.get("role")
        content = str(item.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content[:2000]})
    messages.append({"role": "user", "content": question})
    return messages


def answer_question(
    db: Session,
    tenant_id: str,
    question: str,
    docs: list[KnowledgeDoc],
    history: list[dict[str, str]] | None = None,
) -> tuple[str | None, dict[str, Any]]:
    snapshot = business_snapshot(db, tenant_id) if wants_business_context(question) else ""
    messages = build_messages(question, docs, snapshot, history)
    return generate_answer(db, tenant_id, messages)
