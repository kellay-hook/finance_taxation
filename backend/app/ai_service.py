import os
import re
from typing import Any
import httpx
from sqlalchemy.orm import Session
from .models import KnowledgeDoc

def retrieve_docs(db: Session, tenant_id: str, query: str, limit: int = 3) -> list[KnowledgeDoc]:
    docs = db.query(KnowledgeDoc).filter((KnowledgeDoc.tenant_id == None) | (KnowledgeDoc.tenant_id == tenant_id)).all()  # noqa: E711
    raw_terms = re.findall(r"[\u4e00-\u9fa5]{2,}|[A-Za-z]{2,}", query)
    terms: list[str] = []
    for term in raw_terms:
        if all("\u4e00" <= char <= "\u9fff" for char in term) and len(term) > 2:
            terms.extend(term[index:index + 2] for index in range(len(term) - 1))
        else:
            terms.append(term)
    terms = [term.lower() for term in terms] or [query.lower()]
    scored = []
    for doc in docs:
        text = f"{doc.title} {doc.content} {' '.join(doc.tags or [])}".lower()
        score = sum(text.count(term) for term in terms)
        score += sum(2 for term in terms if term in doc.title.lower())
        if score > 0:
            scored.append((score, doc))
    scored.sort(key=lambda item: item[0], reverse=True)
    return [doc for _, doc in scored[:limit]]

def intent_for(query: str) -> dict[str, Any] | None:
    create_words = ("草稿", "生成", "创建", "起草", "帮我", "开一张", "拟定")
    if "开票" in query and any(word in query for word in create_words):
        return {"tool_code": "invoice.draft", "title": "创建开票草稿", "detail": "根据客户、合同和税率生成开票草稿，提交后进入审批。", "risk_level": "中"}
    if "申报" in query and any(word in query for word in ("预检", "帮我", "生成", "创建", "准备", "提交", "检查")):
        return {"tool_code": "tax.precheck", "title": "创建申报预检任务", "detail": "读取申报数据并运行规则预检，结果需人工确认。", "risk_level": "中"}
    if ("风险" in query or "税负" in query) and any(word in query for word in ("核查", "处置", "清单", "帮我", "排查")):
        return {"tool_code": "risk.explain", "title": "创建风险核查任务", "detail": "对风险事件生成核查清单并分派给负责人。", "risk_level": "低"}
    if ("催收" in query or "欠费" in query) and any(word in query for word in ("催收", "生成", "起草", "帮我", "拟定")):
        return {"tool_code": "collection.reminder", "title": "创建催收任务", "detail": "根据欠费账龄生成催收消息草稿，发送前需人工确认。", "risk_level": "低"}
    return None

def build_answer(query: str, docs: list[KnowledgeDoc]) -> tuple[str, list[dict[str, str]]]:
    if not docs:
        return (
            "当前没有连接到可用的大模型，知识库也没有检索到直接依据。\n"
            "请到「AI 工作台 → AI 设置」连接本地 Ollama，或填写 DeepSeek API Key 后重试；\n"
            "也可以补充客户名称、税种或所属期后再提问，系统会结合真实业务数据回答。"
        ), []
    citations = [{"title": doc.title, "source": doc.source, "snippet": doc.content[:180]} for doc in docs]
    lines = ["根据知识库检索结果："]
    for doc in docs:
        lines.append(f"• {doc.title}：{doc.content[:180]}")
    lines.append("以上内容仅供参考，具体执行以主管税务机关口径和人工复核为准。")
    return "\n".join(lines), citations

def model_answer(query: str, docs: list[KnowledgeDoc]) -> str | None:
    base = os.getenv("AI_API_BASE", "").rstrip("/")
    key = os.getenv("AI_API_KEY", "")
    model = os.getenv("AI_MODEL", "gpt-4o-mini")
    if not base or not key:
        return None
    context = "\n\n".join(f"[{doc.title}] {doc.content}" for doc in docs)
    system = "你是财税云台的受控助手。只依据提供的知识库片段回答，必须说明引用来源；不确定时明确说未找到依据。不要执行任何写操作。"
    user = f"问题：{query}\n\n知识库：\n{context}"
    try:
        response = httpx.post(
            f"{base}/chat/completions",
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            json={"model": model, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}], "temperature": 0.2},
            timeout=20,
        )
        if response.status_code == 200:
            data = response.json()
            return data["choices"][0]["message"]["content"]
    except Exception:
        return None
    return None
