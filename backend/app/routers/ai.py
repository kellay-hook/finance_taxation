from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import AIAction, AIChatMessage, AIConversation, KnowledgeDoc, User
from ..schemas import (
    AIActionCreate,
    AIActionDecision,
    AIActionOut,
    AIChatMessageCreate,
    AIChatMessageOut,
    AIChatRequest,
    AIChatResponse,
    AICitation,
    AIConfigOut,
    AIConfigTest,
    AIConfigTestOut,
    AIConfigUpdate,
    AIConversationCreate,
    AIConversationOut,
    AIConversationReply,
    AIStatusOut,
    KnowledgeDocOut,
)
from ..ai_service import build_answer, intent_for, retrieve_docs
from ..llm import (
    answer_question,
    config_with_overrides,
    list_ollama_models,
    provider_status,
    public_config,
    resolve_config,
    save_config,
    test_connection,
)

router = APIRouter(prefix="/ai", tags=["ai"])

CONFIG_ROLES = ("tenant_admin", "manager", "platform_admin")


def ensure_config_role(user: User) -> None:
    if user.role not in CONFIG_ROLES:
        raise HTTPException(status_code=403, detail="仅管理员或负责人可以修改 AI 配置")


def create_ai_action(
    db: Session,
    tenant_id: str,
    user: User,
    intent: dict,
    message: str,
    conversation_id: str | None,
    citations: list[dict],
    source: str,
) -> AIAction:
    action = AIAction(
        tenant_id=tenant_id,
        conversation_id=conversation_id,
        tool_code=intent["tool_code"],
        input={"message": message},
        proposal={"title": intent["title"], "detail": intent["detail"]},
        risk_level=intent["risk_level"],
        status="待审批",
        audit_trace={
            "created_by": user.id,
            "created_by_name": user.name,
            "source": source,
            "citations": [citation["title"] for citation in citations],
        },
    )
    db.add(action)
    db.flush()
    audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="ai.chat.action",
        object_type="ai_action",
        object_id=action.id,
        detail={"tool": intent["tool_code"], "source": source},
    )
    return action


@router.get("/status", response_model=AIStatusOut)
def ai_status(
    probe: bool = False,
    tenant_id: str = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return AIStatusOut(**provider_status(db, tenant_id, probe=probe))


@router.get("/config", response_model=AIConfigOut)
def get_ai_config(tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return AIConfigOut(**public_config(db, tenant_id))


@router.put("/config", response_model=AIConfigOut)
def put_ai_config(
    payload: AIConfigUpdate,
    tenant_id: str = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_config_role(user)
    data = payload.model_dump(exclude_unset=True, by_alias=True)
    try:
        result = save_config(db, tenant_id, data)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="ai.config.update",
        object_type="setting",
        object_id="ai_config",
        detail={"provider": data.get("provider"), "model": data.get("model"), "apiKeyChanged": "apiKey" in data},
    )
    db.commit()
    return AIConfigOut(**result)


@router.post("/config/test", response_model=AIConfigTestOut)
def test_ai_config(
    payload: AIConfigTest,
    tenant_id: str = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_config_role(user)
    config = config_with_overrides(
        db,
        tenant_id,
        provider=payload.provider,
        base_url=payload.base_url,
        model=payload.model,
        api_key=payload.api_key,
    )
    result = test_connection(config, payload.message)
    return AIConfigTestOut(**result)


@router.get("/models")
def ai_models(provider: str = "ollama", base_url: str = ""):
    if provider != "ollama":
        return {"provider": provider, "models": []}
    models = list_ollama_models(base_url, force=True)
    return {"provider": "ollama", "models": models}


@router.get("/actions", response_model=list[AIActionOut])
def list_actions(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(AIAction).filter(AIAction.tenant_id == tenant_id).order_by(AIAction.created_at.desc()).all()
    return [AIActionOut.model_validate(row) for row in rows]


@router.post("/actions", response_model=AIActionOut, status_code=201)
def create_action(payload: AIActionCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    action = AIAction(
        tenant_id=tenant_id,
        conversation_id=payload.conversation_id,
        tool_code=payload.tool_code,
        input=payload.input,
        proposal=payload.proposal,
        risk_level=payload.risk_level,
        status="待审批",
        audit_trace={"created_by": user.id, "created_by_name": user.name, "source": "ai_assistant"},
    )
    db.add(action)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="ai.action.create", object_type="ai_action", object_id=action.id, detail={"tool": payload.tool_code, "risk": payload.risk_level})
    db.commit()
    db.refresh(action)
    return AIActionOut.model_validate(action)


@router.post("/actions/{action_id}/decide", response_model=AIActionOut)
def decide_action(action_id: str, payload: AIActionDecision, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    action = db.query(AIAction).filter(AIAction.id == action_id, AIAction.tenant_id == tenant_id).first()
    if not action:
        raise HTTPException(status_code=404, detail="AI 动作不存在")
    if action.status != "待审批":
        raise HTTPException(status_code=409, detail="该动作已处理")
    if user.role not in ("tenant_admin", "manager") and action.risk_level != "低":
        raise HTTPException(status_code=403, detail="当前角色无权审批该风险等级的动作")
    action.status = "已批准" if payload.decision == "approve" else "已拒绝"
    action.approved_by = user.id
    action.executed_at = datetime.now(timezone.utc) if payload.decision == "approve" else None
    action.audit_trace = {**action.audit_trace, "decision": payload.decision, "note": payload.note, "decided_by": user.name, "decided_at": datetime.now(timezone.utc).isoformat()}
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="ai.action.decide", object_type="ai_action", object_id=action.id, detail={"decision": payload.decision, "risk": action.risk_level})
    db.commit()
    db.refresh(action)
    return AIActionOut.model_validate(action)


@router.get("/knowledge", response_model=list[KnowledgeDocOut])
def list_knowledge(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(KnowledgeDoc).filter((KnowledgeDoc.tenant_id == None) | (KnowledgeDoc.tenant_id == tenant_id)).all()  # noqa: E711
    return [KnowledgeDocOut.model_validate(row) for row in rows]


@router.post("/chat", response_model=AIChatResponse)
def chat(payload: AIChatRequest, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    docs = retrieve_docs(db, tenant_id, payload.message)
    citations = [{"title": doc.title, "source": doc.source, "snippet": doc.content[:180]} for doc in docs]
    generated, meta = answer_question(db, tenant_id, payload.message, docs)
    if generated:
        answer = generated
    else:
        answer, citations = build_answer(payload.message, docs)
        answer = "（当前未连接到可用的大模型，以下为知识库检索结果）\n" + answer if docs else answer

    intent = intent_for(payload.message)
    action = None
    if intent:
        action = create_ai_action(db, tenant_id, user, intent, payload.message, payload.conversation_id, citations, "ai_chat")
    db.commit()
    if action:
        db.refresh(action)
    return AIChatResponse(
        answer=answer,
        citations=[AICitation(**citation) for citation in citations],
        action=AIActionOut.model_validate(action) if action else None,
        meta=meta,
    )


@router.get("/conversations", response_model=list[AIConversationOut])
def list_conversations(tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(AIConversation).filter(AIConversation.tenant_id == tenant_id, AIConversation.user_id == user.id).order_by(AIConversation.updated_at.desc()).all()
    return [AIConversationOut.model_validate(row) for row in rows]


@router.post("/conversations", response_model=AIConversationOut, status_code=201)
def create_conversation(payload: AIConversationCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = AIConversation(tenant_id=tenant_id, user_id=user.id, title=payload.title or "新对话")
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return AIConversationOut.model_validate(conversation)


@router.get("/conversations/{conversation_id}/messages", response_model=list[AIChatMessageOut])
def list_messages(conversation_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = db.query(AIConversation).filter(AIConversation.id == conversation_id, AIConversation.tenant_id == tenant_id, AIConversation.user_id == user.id).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="对话不存在")
    rows = db.query(AIChatMessage).filter(AIChatMessage.conversation_id == conversation.id).order_by(AIChatMessage.created_at.asc()).all()
    return [AIChatMessageOut.model_validate(row) for row in rows]


@router.post("/conversations/{conversation_id}/messages", response_model=AIConversationReply)
def send_message(conversation_id: str, payload: AIChatMessageCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = db.query(AIConversation).filter(AIConversation.id == conversation_id, AIConversation.tenant_id == tenant_id, AIConversation.user_id == user.id).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="对话不存在")
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="消息不能为空")

    previous = db.query(AIChatMessage).filter(AIChatMessage.conversation_id == conversation.id).order_by(AIChatMessage.created_at.desc()).limit(8).all()
    previous.reverse()
    history = [{"role": item.role, "content": item.content} for item in previous]

    user_message = AIChatMessage(tenant_id=tenant_id, conversation_id=conversation.id, role="user", content=content)
    db.add(user_message)
    db.flush()

    context_query = "\n".join([item["content"] for item in history] + [content])
    docs = retrieve_docs(db, tenant_id, context_query)
    citations = [{"title": doc.title, "source": doc.source, "snippet": doc.content[:180]} for doc in docs]
    generated, meta = answer_question(db, tenant_id, content, docs, history)
    if generated:
        answer = generated
    else:
        answer, citations = build_answer(content, docs)
        answer = "（当前未连接到可用的大模型，以下为知识库检索结果）\n" + answer if docs else answer

    intent = intent_for(content)
    action = None
    if intent:
        action = create_ai_action(db, tenant_id, user, intent, content, conversation.id, citations, "ai_conversation")

    assistant = AIChatMessage(
        tenant_id=tenant_id,
        conversation_id=conversation.id,
        role="assistant",
        content=answer,
        citations=citations,
        action_id=action.id if action else None,
    )
    db.add(assistant)
    if conversation.title in ("新对话", ""):
        conversation.title = content[:40]
    conversation.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(assistant)
    if action:
        db.refresh(action)
    return AIConversationReply(
        conversation_id=conversation.id,
        message_id=assistant.id,
        answer=answer,
        citations=[AICitation(**citation) for citation in citations],
        action=AIActionOut.model_validate(action) if action else None,
        meta=meta,
    )
