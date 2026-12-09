import logging
import os
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..audit import audit
from ..database import get_db
from ..deps import get_current_user
from ..models import LoginAttempt, PasswordResetToken, Tenant, User, UserSession
from ..notifications import send_sms
from ..schemas import (
    LocalResetRequest,
    LoginRequest,
    LoginResponse,
    MessageResponse,
    PasswordChangeRequest,
    PasswordForgotRequest,
    PasswordForgotResponse,
    PasswordResetRequest,
    RefreshRequest,
    SessionOut,
    SetupRequest,
    SetupStatus,
    TenantOut,
    UserOut,
)
from ..security import (
    access_token_expires_in,
    create_access_token,
    decode_token,
    hash_password,
    hash_token,
    new_refresh_token,
    refresh_expiry,
    refresh_token_expires_in,
    validate_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger(__name__)

REFRESH_COOKIE = "fintax_refresh"
COOKIE_PATH = "/api/v1/auth"
MAX_FAILED_ATTEMPTS = int(os.getenv("MAX_FAILED_LOGIN_ATTEMPTS", "5"))
LOCKOUT_MINUTES = int(os.getenv("LOGIN_LOCKOUT_MINUTES", "15"))
RESET_TOKEN_MINUTES = int(os.getenv("PASSWORD_RESET_TOKEN_MINUTES", "30"))


def local_reset_allowed(request: Request) -> bool:
    if os.getenv("ALLOW_LOCAL_RESET", "0") == "1":
        return True
    host = request.client.host if request.client else ""
    return os.getenv("APP_ENV", "development") != "production" and host in ("127.0.0.1", "::1", "localhost")


def is_production() -> bool:
    return os.getenv("APP_ENV", "development") == "production"


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else ""


def user_agent(request: Request) -> str:
    return (request.headers.get("user-agent") or "")[:400]


def ensure_aware(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def set_refresh_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=raw_token,
        max_age=refresh_token_expires_in(),
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "1" if is_production() else "0") == "1",
        samesite="lax",
        path=COOKIE_PATH,
    )


def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=REFRESH_COOKIE, path=COOKIE_PATH)


def current_session_id(request: Request) -> str | None:
    authorization = request.headers.get("authorization", "")
    if not authorization.lower().startswith("bearer "):
        return None
    try:
        return decode_token(authorization.split(" ", 1)[1]).get("sid")
    except Exception:
        return None


def create_session(db: Session, user: User, request: Request, *, rotated_from: str | None = None) -> tuple[UserSession, str]:
    raw = new_refresh_token()
    now = datetime.now(timezone.utc)
    session = UserSession(
        user_id=user.id,
        tenant_id=user.tenant_id,
        refresh_token_hash=hash_token(raw),
        user_agent=user_agent(request),
        ip_address=client_ip(request),
        created_at=now,
        last_seen_at=now,
        expires_at=refresh_expiry(),
        rotated_from=rotated_from,
    )
    db.add(session)
    db.flush()
    return session, raw


def session_response(user: User, tenant: Tenant, session: UserSession) -> LoginResponse:
    return LoginResponse(
        access_token=create_access_token(
            user_id=user.id,
            tenant_id=user.tenant_id,
            role=user.role,
            session_id=session.id,
        ),
        expires_in=access_token_expires_in(),
        session_id=session.id,
        user=UserOut.model_validate(user),
        tenant=TenantOut.model_validate(tenant),
    )


def revoke_session(db: Session, session: UserSession, *, reason: str) -> None:
    if session.revoked_at is None:
        session.revoked_at = datetime.now(timezone.utc)
        session.last_seen_at = session.revoked_at
    audit(
        db,
        tenant_id=session.tenant_id,
        actor_id=session.user_id,
        action="auth.session_revoked",
        object_type="user_session",
        object_id=session.id,
        detail={"reason": reason, "ip": session.ip_address},
    )


def revoke_user_sessions(db: Session, user_id: str, *, except_id: str | None = None, reason: str = "security") -> None:
    query = db.query(UserSession).filter(UserSession.user_id == user_id, UserSession.revoked_at.is_(None))
    if except_id:
        query = query.filter(UserSession.id != except_id)
    for session in query.all():
        revoke_session(db, session, reason=reason)


def record_attempt(db: Session, *, phone: str, request: Request, success: bool, reason: str) -> None:
    db.add(LoginAttempt(phone=phone, ip_address=client_ip(request), success=success, reason=reason))


def clear_failures(db: Session, phone: str) -> None:
    db.query(LoginAttempt).filter(LoginAttempt.phone == phone, LoginAttempt.success.is_(False)).delete(synchronize_session=False)


def recent_failures(db: Session, phone: str) -> int:
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=LOCKOUT_MINUTES)
    return int(
        db.query(func.count(LoginAttempt.id))
        .filter(
            LoginAttempt.phone == phone,
            LoginAttempt.success.is_(False),
            LoginAttempt.created_at >= cutoff,
        )
        .scalar()
        or 0
    )


def password_error(password: str) -> None:
    try:
        validate_password(password)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/setup-status", response_model=SetupStatus)
def setup_status(request: Request, db: Session = Depends(get_db)):
    return SetupStatus(
        initialized=db.query(User).count() > 0,
        local_reset_enabled=local_reset_allowed(request),
    )


@router.post("/setup", response_model=LoginResponse, status_code=201)
def setup(payload: SetupRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    if db.query(User).count() > 0:
        raise HTTPException(status_code=409, detail="系统已初始化，请直接登录")
    if not payload.tenant_name.strip() or not payload.tenant_tax_no.strip() or not payload.admin_name.strip() or not payload.admin_phone.strip():
        raise HTTPException(status_code=422, detail="请填写完整信息")
    password_error(payload.admin_password)
    if db.query(Tenant).filter(Tenant.tax_no == payload.tenant_tax_no).first():
        raise HTTPException(status_code=409, detail="机构税号已存在")
    tenant = Tenant(name=payload.tenant_name.strip(), tax_no=payload.tenant_tax_no.strip(), plan="专业版", status="active")
    db.add(tenant)
    db.flush()
    user = User(
        tenant_id=tenant.id,
        name=payload.admin_name.strip(),
        phone=payload.admin_phone.strip(),
        password_hash=hash_password(payload.admin_password),
        role="tenant_admin",
        department="管理层",
        status="active",
    )
    db.add(user)
    db.flush()
    session, raw_refresh = create_session(db, user, request)
    audit(db, tenant_id=tenant.id, actor_id=user.id, action="auth.setup", object_type="tenant", object_id=tenant.id, detail={"tenant": tenant.name})
    db.commit()
    db.refresh(user)
    db.refresh(tenant)
    set_refresh_cookie(response, raw_refresh)
    return session_response(user, tenant, session)


@router.post("/local-reset", response_model=LoginResponse)
def local_reset(payload: LocalResetRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    if not local_reset_allowed(request):
        raise HTTPException(status_code=403, detail="本地重置未启用")
    password_error(payload.admin_password)
    tenant = db.query(Tenant).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="系统尚未初始化，请先创建管理员")
    existing_phone = db.query(User).filter(User.phone == payload.admin_phone).first()
    user = db.query(User).filter(User.tenant_id == tenant.id, User.role == "tenant_admin").first()
    if existing_phone and (not user or existing_phone.id != user.id):
        raise HTTPException(status_code=409, detail="手机号已被其他账号使用")
    if not user:
        user = User(tenant_id=tenant.id, name="管理员", phone=payload.admin_phone, password_hash=hash_password(payload.admin_password), role="tenant_admin", department="管理层", status="active")
        db.add(user)
    else:
        user.phone = payload.admin_phone
        user.password_hash = hash_password(payload.admin_password)
        user.status = "active"
    db.flush()
    clear_failures(db, user.phone)
    revoke_user_sessions(db, user.id, reason="local_reset")
    session, raw_refresh = create_session(db, user, request)
    audit(db, tenant_id=tenant.id, actor_id=user.id, action="auth.local_reset", object_type="user", object_id=user.id, detail={"phone": user.phone})
    db.commit()
    db.refresh(user)
    set_refresh_cookie(response, raw_refresh)
    return session_response(user, tenant, session)


@router.post("/local-admin-session", response_model=LoginResponse)
def local_admin_session(request: Request, response: Response, db: Session = Depends(get_db)):
    if not local_reset_allowed(request):
        raise HTTPException(status_code=403, detail="本地管理员快捷登录未启用")
    user = db.query(User).filter(User.role == "tenant_admin", User.status == "active").order_by(User.created_at.asc()).first()
    if not user:
        raise HTTPException(status_code=404, detail="系统尚未初始化，请先创建管理员")
    tenant = db.get(Tenant, user.tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="租户不存在")
    session, raw_refresh = create_session(db, user, request)
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.local_admin_session", object_type="user", object_id=user.id, detail={"phone": user.phone})
    db.commit()
    set_refresh_cookie(response, raw_refresh)
    return session_response(user, tenant, session)


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    phone = payload.phone.strip()
    if recent_failures(db, phone) >= MAX_FAILED_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"登录尝试次数过多，请 {LOCKOUT_MINUTES} 分钟后再试",
            headers={"Retry-After": str(LOCKOUT_MINUTES * 60)},
        )
    user = db.query(User).filter(User.phone == phone).first()
    if not user or user.status != "active" or not verify_password(payload.password, user.password_hash):
        record_attempt(db, phone=phone, request=request, success=False, reason="invalid_credentials")
        if user:
            audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.login_failed", object_type="user", object_id=user.id, detail={"phone": phone, "ip": client_ip(request)})
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="手机号或密码错误")
    tenant = db.get(Tenant, user.tenant_id)
    if not tenant:
        record_attempt(db, phone=phone, request=request, success=False, reason="tenant_missing")
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="租户不存在")
    if tenant.expires_at and tenant.expires_at < datetime.now(timezone.utc).date():
        record_attempt(db, phone=phone, request=request, success=False, reason="tenant_expired")
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="租户已到期，请联系平台续费")
    clear_failures(db, phone)
    record_attempt(db, phone=phone, request=request, success=True, reason="ok")
    session, raw_refresh = create_session(db, user, request)
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.login", object_type="user", object_id=user.id, detail={"phone": user.phone, "ip": client_ip(request)})
    db.commit()
    set_refresh_cookie(response, raw_refresh)
    return session_response(user, tenant, session)


@router.post("/refresh", response_model=LoginResponse)
def refresh(payload: RefreshRequest | None, request: Request, response: Response, db: Session = Depends(get_db)):
    raw = (payload.refresh_token if payload else None) or request.cookies.get(REFRESH_COOKIE)
    if not raw:
        raise HTTPException(status_code=401, detail="缺少刷新令牌")
    session = db.query(UserSession).filter(UserSession.refresh_token_hash == hash_token(raw)).first()
    if not session:
        raise HTTPException(status_code=401, detail="刷新令牌无效")
    now = datetime.now(timezone.utc)
    if session.revoked_at is not None:
        revoke_user_sessions(db, session.user_id, reason="refresh_token_reuse")
        db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="刷新令牌已失效")
    expires_at = ensure_aware(session.expires_at)
    if expires_at is None or expires_at < now:
        revoke_session(db, session, reason="expired")
        db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="登录已过期，请重新登录")
    user = db.get(User, session.user_id)
    tenant = db.get(Tenant, session.tenant_id)
    if not user or user.status != "active" or not tenant:
        revoke_session(db, session, reason="user_or_tenant_inactive")
        db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="账号状态异常")
    session.revoked_at = now
    session.last_seen_at = now
    new_session, raw_refresh = create_session(db, user, request, rotated_from=session.id)
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.refresh", object_type="user_session", object_id=new_session.id, detail={"ip": client_ip(request)})
    db.commit()
    set_refresh_cookie(response, raw_refresh)
    return session_response(user, tenant, new_session)


@router.post("/logout", response_model=MessageResponse)
def logout(payload: RefreshRequest | None, request: Request, response: Response, db: Session = Depends(get_db)):
    raw = (payload.refresh_token if payload else None) or request.cookies.get(REFRESH_COOKIE)
    session = db.query(UserSession).filter(UserSession.refresh_token_hash == hash_token(raw)).first() if raw else None
    if session is None:
        sid = current_session_id(request)
        session = db.get(UserSession, sid) if sid else None
    if session:
        revoke_session(db, session, reason="logout")
        db.commit()
    clear_refresh_cookie(response)
    return MessageResponse(message="已退出登录")


@router.get("/me", response_model=LoginResponse)
def me(request: Request, response: Response, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tenant = db.get(Tenant, user.tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="租户不存在")
    sid = current_session_id(request)
    session = db.get(UserSession, sid) if sid else None
    if session is None:
        session, raw_refresh = create_session(db, user, request)
        audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.session_created", object_type="user_session", object_id=session.id, detail={"reason": "me"})
        db.commit()
        set_refresh_cookie(response, raw_refresh)
    return session_response(user, tenant, session)


@router.get("/sessions", response_model=list[SessionOut])
def list_sessions(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sid = current_session_id(request)
    now = datetime.now(timezone.utc)
    sessions = (
        db.query(UserSession)
        .filter(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        .order_by(UserSession.last_seen_at.desc())
        .all()
    )
    result = []
    for session in sessions:
        expires_at = ensure_aware(session.expires_at)
        if expires_at is not None and expires_at < now:
            continue
        result.append(SessionOut(
            id=session.id,
            ip_address=session.ip_address,
            user_agent=session.user_agent,
            created_at=session.created_at,
            last_seen_at=session.last_seen_at,
            expires_at=session.expires_at,
            current=session.id == sid,
        ))
    return result


@router.delete("/sessions/{session_id}", response_model=MessageResponse)
def revoke_one_session(session_id: str, request: Request, response: Response, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    session = db.get(UserSession, session_id)
    if not session or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="会话不存在")
    revoke_session(db, session, reason="user_revoked")
    db.commit()
    if session.id == current_session_id(request):
        clear_refresh_cookie(response)
    return MessageResponse(message="会话已退出")


@router.post("/password/change", response_model=MessageResponse)
def change_password(payload: PasswordChangeRequest, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="当前密码不正确")
    password_error(payload.new_password)
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="新密码不能与当前密码相同")
    user.password_hash = hash_password(payload.new_password)
    revoke_user_sessions(db, user.id, except_id=current_session_id(request), reason="password_changed")
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.password_changed", object_type="user", object_id=user.id, detail={"phone": user.phone})
    db.commit()
    return MessageResponse(message="密码已修改，其他设备已退出登录")


@router.post("/password/forgot", response_model=PasswordForgotResponse)
def forgot_password(payload: PasswordForgotRequest, request: Request, db: Session = Depends(get_db)):
    phone = payload.phone.strip()
    generic = "如果该手机号已注册，重置令牌已生成"
    user = db.query(User).filter(User.phone == phone, User.status == "active").first()
    raw = None
    if user:
        raw = secrets.token_urlsafe(32)
        now = datetime.now(timezone.utc)
        db.query(PasswordResetToken).filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        ).update({PasswordResetToken.used_at: now})
        db.add(PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(raw),
            requested_ip=client_ip(request),
            created_at=now,
            expires_at=now + timedelta(minutes=RESET_TOKEN_MINUTES),
        ))
        audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.password_reset_requested", object_type="user", object_id=user.id, detail={"phone": phone, "ip": client_ip(request)})
        db.commit()
        try:
            send_sms(phone, "password_reset", {"code": raw, "minutes": RESET_TOKEN_MINUTES})
        except Exception:
            logger.exception("password reset SMS delivery failed")
    dev_mode = os.getenv("AUTH_DEV_MODE", "0" if is_production() else "1") == "1"
    dev_token = raw if raw and dev_mode else None
    return PasswordForgotResponse(message=generic, dev_reset_token=dev_token)


@router.post("/password/reset", response_model=MessageResponse)
def reset_password(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    reset = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == hash_token(payload.token)).first()
    now = datetime.now(timezone.utc)
    if not reset or reset.used_at is not None:
        raise HTTPException(status_code=400, detail="重置令牌无效或已使用")
    expires_at = ensure_aware(reset.expires_at)
    if expires_at is None or expires_at < now:
        raise HTTPException(status_code=400, detail="重置令牌已过期")
    password_error(payload.new_password)
    user = db.get(User, reset.user_id)
    if not user or user.status != "active":
        raise HTTPException(status_code=400, detail="账号不可用")
    user.password_hash = hash_password(payload.new_password)
    reset.used_at = now
    revoke_user_sessions(db, user.id, reason="password_reset")
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="auth.password_reset", object_type="user", object_id=user.id, detail={"phone": user.phone, "ip": reset.requested_ip})
    db.commit()
    return MessageResponse(message="密码已重置，请使用新密码登录")
