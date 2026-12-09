from datetime import date as DateType, datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)

class MessageResponse(CamelModel):
    message: str

class SetupStatus(CamelModel):
    initialized: bool
    local_reset_enabled: bool = False

class LocalResetRequest(CamelModel):
    admin_phone: str
    admin_password: str

class SetupRequest(CamelModel):
    tenant_name: str
    tenant_tax_no: str
    admin_name: str
    admin_phone: str
    admin_password: str

class LoginRequest(CamelModel):
    phone: str
    password: str

class TenantOut(CamelModel):
    id: str
    name: str
    tax_no: str
    region: str
    status: str
    plan: str

class UserOut(CamelModel):
    id: str
    tenant_id: str
    name: str
    phone: str
    role: str
    status: str
    department: str

class LoginResponse(CamelModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = 900
    session_id: str | None = None
    user: UserOut
    tenant: TenantOut


class RefreshRequest(CamelModel):
    refresh_token: str | None = None


class PasswordChangeRequest(CamelModel):
    current_password: str
    new_password: str


class PasswordForgotRequest(CamelModel):
    phone: str


class PasswordForgotResponse(CamelModel):
    message: str
    dev_reset_token: str | None = None


class PasswordResetRequest(CamelModel):
    token: str
    new_password: str


class SessionOut(CamelModel):
    id: str
    ip_address: str
    user_agent: str
    created_at: datetime
    last_seen_at: datetime
    expires_at: datetime
    current: bool = False

class ClientCreate(CamelModel):
    name: str = Field(min_length=2, max_length=160)
    tax_no: str = ""
    taxpayer_type: str = "一般纳税人"
    industry: str = "批发零售"
    region: str = "邯郸市·丛台区"
    contact: str = ""
    phone: str = ""
    advisor: str = "张敏"

class ClientUpdate(CamelModel):
    name: str | None = None
    tax_no: str | None = None
    taxpayer_type: str | None = None
    industry: str | None = None
    region: str | None = None
    contact: str | None = None
    phone: str | None = None
    advisor: str | None = None
    level: str | None = None
    status: str | None = None

class ClientOut(CamelModel):
    id: str
    name: str
    tax_no: str
    taxpayer_type: str
    industry: str
    region: str
    advisor: str
    level: str
    status: str
    contact: str
    phone: str
    tags: list[str] = []
    completeness: int
    contract_count: int
    monthly_fee: float
    outstanding: float
    credential_count: int
    last_login: str
    created_at: DateType

class Client360(CamelModel):
    client: ClientOut
    contracts: list[dict] = []
    receivables: list[dict] = []
    risks: list[dict] = []
    completeness: int = 0

class ClientContactCreate(CamelModel):
    name: str
    phone: str = ""
    title: str = ""
    email: str = ""
    is_default: bool = False

class ClientContactUpdate(CamelModel):
    name: str | None = None
    phone: str | None = None
    title: str | None = None
    email: str | None = None
    is_default: bool | None = None

class ClientContactOut(CamelModel):
    id: str
    client_id: str
    name: str
    phone: str
    title: str
    email: str
    is_default: bool

class ShareholderCreate(CamelModel):
    name: str
    shareholder_type: str = "个人"
    id_type: str = "身份证"
    id_no: str = ""
    contribution: float = 0
    share_ratio: float = 0
    is_beneficiary: bool = False

class ShareholderUpdate(CamelModel):
    name: str | None = None
    shareholder_type: str | None = None
    id_type: str | None = None
    id_no: str | None = None
    contribution: float | None = None
    share_ratio: float | None = None
    is_beneficiary: bool | None = None

class ShareholderOut(CamelModel):
    id: str
    client_id: str
    name: str
    shareholder_type: str
    id_type: str
    id_no_masked: str
    contribution: float
    share_ratio: float
    is_beneficiary: bool

class ContractCreate(CamelModel):
    client_id: str
    service: str = "代理记账服务"
    amount: float = Field(gt=0)
    start_date: DateType
    end_date: DateType
    owner: str = "张敏"

class ContractRenew(CamelModel):
    start_date: DateType
    end_date: DateType
    amount: float | None = None
    service: str | None = None
    owner: str | None = None

class ContractOut(CamelModel):
    id: str
    no: str
    client_id: str
    client_name: str
    service: str
    amount: float
    received: float
    status: str
    start_date: DateType
    end_date: DateType
    owner: str
    renew_days: int

class ReceivableOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    period: str
    item: str
    amount: float
    received: float
    status: str
    due_date: DateType
    owner: str

class ReceiptCreate(CamelModel):
    amount: float = Field(gt=0)
    channel: str = "微信支付"
    paid_at: datetime | None = None
    remark: str = ""
    idempotency_key: str | None = None

class ReceiptOut(CamelModel):
    id: str
    receivable_id: str
    amount: float
    channel: str
    paid_at: datetime
    remark: str

class InvoiceCreate(CamelModel):
    client_id: str
    direction: str = "销项"
    type: str = "数电专票"
    amount: float = Field(gt=0)
    tax: float = 0
    date: DateType | None = None
    owner: str = "张敏"

class InvoiceBatchRequest(CamelModel):
    ids: list[str]

class InvoiceOut(CamelModel):
    id: str
    no: str
    client_id: str
    client_name: str
    direction: str
    type: str
    amount: float
    tax: float
    status: str
    date: DateType
    owner: str

class AccountSetOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    standard: str
    period: str
    status: str
    voucher_count: int
    accountant: str
    last_close: str

class AccountSetCreate(CamelModel):
    client_id: str
    standard: str = "小企业会计准则"
    period: str = "2026-11"
    accountant: str = "张敏"

class AccountSetBatchCloseRequest(CamelModel):
    ids: list[str]

class VoucherLineIn(CamelModel):
    account: str = Field(min_length=2)
    summary: str = ""
    debit: float = 0
    credit: float = 0
    aux_type: str = ""
    aux_name: str = ""

class VoucherCreate(CamelModel):
    date: DateType | None = None
    summary: str = "新增凭证"
    lines: list[VoucherLineIn] = Field(min_length=2)
    creator: str = "张敏"

class VoucherLineOut(CamelModel):
    account: str
    summary: str
    debit: float
    credit: float
    aux_type: str = ""
    aux_name: str = ""

class VoucherOut(CamelModel):
    id: str
    no: str
    date: DateType
    summary: str
    lines: list[VoucherLineOut]
    status: str
    amount: float
    creator: str
    reviewer: str

class FilingOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    period: str
    tax_types: list[str]
    status: str
    due_date: DateType
    assignee: str
    amount: float
    progress: int
    receipt_no: str | None = None

class PrecheckResponse(CamelModel):
    passed: bool
    issues: list[str]
    checks: list[str]

class RiskOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    type: str
    level: str
    status: str
    description: str
    created_at: datetime
    owner: str

class RiskHandle(CamelModel):
    status: str = Field(pattern="^(处理中|已关闭|已忽略)$")
    note: str = ""

class PlanOut(CamelModel):
    id: str
    name: str
    price: float
    annual_price: float
    client_quota: int
    staff_quota: int
    features: list[str]
    popular: bool

class SubscriptionCreate(CamelModel):
    plan_id: str
    cycle: str = Field(default="month", pattern="^(month|year)$")

class SubscriptionOut(CamelModel):
    id: str
    tenant_id: str
    plan_id: str
    status: str
    cycle: str
    started_at: datetime
    expires_at: datetime

class BillOut(CamelModel):
    id: str
    no: str
    period: str
    amount: float
    status: str
    channel: str
    due_date: DateType

class PaymentOut(CamelModel):
    id: str
    bill_id: str
    channel: str
    provider_ref: str
    amount: float
    status: str
    paid_at: datetime


class CredentialCreate(CamelModel):
    biz_type: str = "通用账户"
    login_mode: str = "企业登录"
    identity: str = "法定代表人"
    account: str = Field(min_length=1)
    password: str = Field(min_length=1)
    status: str = "启用"

class CredentialUpdate(CamelModel):
    biz_type: str | None = None
    login_mode: str | None = None
    identity: str | None = None
    account: str | None = None
    password: str | None = None
    status: str | None = None

class CredentialOut(CamelModel):
    id: str
    client_id: str
    biz_type: str
    login_mode: str
    identity: str
    account_masked: str
    status: str
    last_used_at: datetime | None = None

class CredentialReveal(CamelModel):
    account: str
    password: str

class ArchiveOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    category: str
    name: str
    size_bytes: int
    expiry: str
    uploader: str
    current_version: int
    created_at: datetime

class ArchiveVersionOut(CamelModel):
    id: str
    document_id: str
    version: int
    size_bytes: int
    uploader: str
    note: str
    created_at: datetime

class AIActionCreate(CamelModel):
    conversation_id: str = "demo"
    tool_code: str
    input: dict = {}
    proposal: dict = {}
    risk_level: str = Field(default="低", pattern="^(低|中|高)$")

class AIActionOut(CamelModel):
    id: str
    conversation_id: str
    tool_code: str
    input: dict
    proposal: dict
    risk_level: str
    status: str
    approved_by: str | None = None
    executed_at: datetime | None = None
    created_at: datetime
    audit_trace: dict

class KnowledgeDocOut(CamelModel):
    id: str
    title: str
    content: str
    source: str
    tags: list[str] = []
    version: str

class AIChatRequest(CamelModel):
    message: str
    conversation_id: str = "demo"

class AICitation(CamelModel):
    title: str
    source: str
    snippet: str

class AIChatMeta(CamelModel):
    provider: str
    provider_label: str = ""
    model: str = ""
    mode: str = "model"
    fallback: bool = False
    error: str | None = None


class AIChatResponse(CamelModel):
    answer: str
    citations: list[AICitation] = []
    action: AIActionOut | None = None
    meta: AIChatMeta | None = None


class AIStatusOut(CamelModel):
    provider: str
    provider_label: str = ""
    model: str = ""
    base_url: str = ""
    mode: str = "auto"
    configured: bool = False
    reachable: bool | None = None
    local_available: bool = False
    local_models: list[str] = []
    has_api_key: bool = False
    error: str | None = None


class AIConfigOut(CamelModel):
    provider: str
    provider_label: str = ""
    base_url: str
    model: str
    temperature: float = 0.2
    max_tokens: int = 1500
    has_api_key: bool = False
    api_key_masked: str = ""
    mode: str = "auto"
    configured: bool = False
    updated_at: datetime | None = None


class AIConfigUpdate(CamelModel):
    provider: str | None = None
    base_url: str | None = None
    model: str | None = None
    temperature: float | None = None
    max_tokens: int | None = None
    api_key: str | None = None


class AIConfigTest(CamelModel):
    provider: str | None = None
    base_url: str | None = None
    model: str | None = None
    api_key: str | None = None
    message: str = "请只回复四个字：连接正常"


class AIConfigTestOut(CamelModel):
    ok: bool
    provider: str
    provider_label: str = ""
    model: str
    latency_ms: int = 0
    reply: str = ""
    error: str | None = None

class AIActionDecision(CamelModel):
    decision: str = Field(pattern="^(approve|reject)$")
    note: str = ""

class FixedAssetOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    category: str
    name: str
    original_value: float
    salvage_rate: float
    useful_months: int
    start_date: DateType
    accumulated_dep: float
    status: str
    monthly_dep: float

class FixedAssetCreate(CamelModel):
    client_id: str
    category: str = "电子设备"
    name: str = Field(min_length=1, max_length=120)
    original_value: float = Field(gt=0)
    salvage_rate: float = Field(default=0.05, ge=0, le=1)
    useful_months: int = Field(default=36, gt=0)
    start_date: DateType

class FixedAssetDispose(CamelModel):
    disposal_date: DateType
    proceeds: float = Field(default=0, ge=0)
    reason: str = ""

class FixedAssetDisposeResult(CamelModel):
    asset_id: str
    disposal_voucher_id: str
    net_book_value: float
    gain_loss: float

class DepreciationRequest(CamelModel):
    client_id: str = "c1"
    period: str = "2026-11"
    account_set_id: str | None = None

class DepreciationResult(CamelModel):
    amount: float
    asset_count: int
    voucher_id: str

class PayrollItemIn(CamelModel):
    name: str
    department: str = ""
    gross: float = 0
    social: float = 0
    housing_fund: float = 0
    tax: float = 0

class PayrollCalculate(CamelModel):
    client_id: str = "c1"
    period: str = "2026-11"
    items: list[PayrollItemIn] = []

class PayrollItemOut(CamelModel):
    name: str
    department: str
    gross: float
    social: float
    housing_fund: float
    tax: float
    net: float

class PayrollRunOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    period: str
    status: str
    gross_total: float
    social_total: float
    tax_total: float
    net_total: float
    items: list[PayrollItemOut]

class TrialBalanceRow(CamelModel):
    account: str
    debit: float
    credit: float
    balance: float

class TrialBalanceReport(CamelModel):
    rows: list[TrialBalanceRow]
    debit_total: float
    credit_total: float
    balanced: bool

class IncomeStatementReport(CamelModel):
    revenue: float
    expense: float
    profit: float
    rows: list[dict]

class BalanceSheetReport(CamelModel):
    assets: float
    liabilities: float
    equity: float
    balanced: bool
    rows: list[dict]

class CashFlowReport(CamelModel):
    operating: float
    investing: float
    financing: float
    net: float
    rows: list[dict]

class PlatformTenantCreate(CamelModel):
    name: str
    tax_no: str
    plan: str = "专业版"
    owner_name: str
    owner_phone: str
    password: str = "demo123456"

class TenantStatusUpdate(CamelModel):
    status: str = Field(pattern="^(active|trial|suspended|churned)$")

class PlatformTenantOut(CamelModel):
    id: str
    name: str
    plan: str
    clients: int
    staff: int
    status: str
    mrr: float
    expires_at: DateType | None = None
    owner: str

class PlatformBillOut(CamelModel):
    id: str
    no: str
    tenant_id: str
    tenant_name: str
    period: str
    amount: float
    status: str
    channel: str
    due_date: DateType

class PlatformPaymentOut(CamelModel):
    id: str
    bill_id: str
    tenant_id: str
    tenant_name: str
    channel: str
    provider_ref: str
    amount: float
    status: str
    paid_at: datetime

class PlatformUsageOut(CamelModel):
    tenant_id: str
    tenant_name: str
    plan: str
    clients: int
    staff: int
    client_quota: int
    staff_quota: int

class MemberCreate(CamelModel):
    name: str
    phone: str
    password: str = "demo123456"
    department: str = "记账部"
    role: str = "accountant"

class MemberUpdate(CamelModel):
    name: str | None = None
    phone: str | None = None
    department: str | None = None
    role: str | None = None
    status: str | None = None

class MemberOut(CamelModel):
    id: str
    name: str
    phone: str
    department: str
    role: str
    status: str
    clients: int
    created_at: datetime

class DepartmentOut(CamelModel):
    name: str
    count: int

class RoleStatOut(CamelModel):
    role: str
    name: str
    count: int

class LeadCreate(CamelModel):
    name: str
    contact: str = ""
    phone: str = ""
    source: str = ""
    stage: str = "初步接触"
    expected_fee: float = 0
    owner: str = ""
    next_follow_up: DateType | None = None
    note: str = ""

class LeadUpdate(CamelModel):
    name: str | None = None
    contact: str | None = None
    phone: str | None = None
    source: str | None = None
    stage: str | None = None
    expected_fee: float | None = None
    owner: str | None = None
    next_follow_up: DateType | None = None
    note: str | None = None

class LeadOut(CamelModel):
    id: str
    name: str
    contact: str
    phone: str
    source: str
    stage: str
    expected_fee: float
    owner: str
    next_follow_up: DateType | None = None
    note: str
    created_at: datetime

class FollowUpCreate(CamelModel):
    lead_id: str | None = None
    target_name: str = ""
    method: str = "电话"
    content: str = ""
    owner: str = ""

class FollowUpOut(CamelModel):
    id: str
    lead_id: str | None = None
    target_name: str
    method: str
    content: str
    owner: str
    created_at: datetime

class DashboardSummary(CamelModel):
    service_clients: int
    monthly_fee: float
    pending_filings: int
    open_risks: int
    outstanding: float
    invoice_count: int
    receipt_total: float

class DashboardTrendPoint(CamelModel):
    month: str
    revenue: float
    collection: float

class SettingUpsert(CamelModel):
    value: dict = {}

class SettingOut(CamelModel):
    key: str
    value: dict
    updated_at: datetime | None = None


class SupportTicketCreate(CamelModel):
    subject: str = Field(min_length=2, max_length=160)
    content: str = Field(min_length=2)
    priority: str = Field(default="中", pattern="^(低|中|高)$")

class SupportTicketUpdate(CamelModel):
    status: str = Field(pattern="^(待处理|处理中|已解决|已关闭)$")

class SupportTicketOut(CamelModel):
    id: str
    subject: str
    content: str
    status: str
    priority: str
    created_by: str
    created_at: datetime
    updated_at: datetime


class AuditLogOut(CamelModel):
    id: str
    actor_name: str
    action: str
    object_type: str
    object_id: str
    detail: dict
    created_at: datetime


class WorkOrderCreate(CamelModel):
    client_id: str
    contract_id: str | None = None
    project: str
    type: str = "外勤"
    owner: str = "张敏"
    due_date: DateType | None = None
    note: str = ""


class WorkOrderUpdate(CamelModel):
    step: str | None = None
    progress: int | None = None
    status: str | None = None
    owner: str | None = None
    note: str | None = None


class WorkOrderOut(CamelModel):
    id: str
    contract_id: str | None
    client_id: str
    client_name: str
    no: str
    project: str
    step: str
    progress: int
    owner: str
    type: str
    status: str
    due_date: DateType | None
    note: str
    created_at: datetime


class DocIntakeCreate(CamelModel):
    client_id: str
    method: str = "快递"
    count: int = 0
    handler: str = "张敏"
    received_at: DateType | None = None
    note: str = ""


class DocIntakeUpdate(CamelModel):
    status: str | None = None
    count: int | None = None
    note: str | None = None


class DocIntakeOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    batch_no: str
    method: str
    count: int
    handler: str
    status: str
    received_at: DateType
    note: str
    created_at: datetime


class ComplianceTaskCreate(CamelModel):
    client_id: str
    type: str
    year: int
    assignee: str = "张敏"
    deadline: DateType | None = None
    note: str = ""


class ComplianceTaskUpdate(CamelModel):
    status: str | None = None
    assignee: str | None = None
    receipt_no: str | None = None
    note: str | None = None


class ComplianceTaskOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    type: str
    year: int
    status: str
    assignee: str
    deadline: DateType | None
    receipt_no: str | None
    note: str
    created_at: datetime
    updated_at: datetime


class ReceivableWriteOff(CamelModel):
    note: str = ""


class ReceivableRefund(CamelModel):
    amount: float
    note: str = ""


class MigrationBatchCreate(CamelModel):
    client_id: str
    type: str = "期初余额"
    filename: str = ""
    row_count: int = 0
    error_count: int = 0


class MigrationBatchOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    batch_no: str
    type: str
    filename: str
    status: str
    row_count: int
    error_count: int
    report: list
    created_at: datetime
    committed_at: datetime | None


class MobileActivationOut(CamelModel):
    client_id: str
    client_name: str
    contact: str
    status: str
    activated_at: datetime | None
    last_login_at: datetime | None
    activated_by: str


class MobileBatchRequest(CamelModel):
    client_ids: list[str]


class ContractReject(CamelModel):
    reason: str = ""


class ServiceProfileUpdate(CamelModel):
    data: dict


class ServiceProfileOut(CamelModel):
    client_id: str
    data: dict
    completeness: int
    updated_at: datetime | None = None


class BusinessProfileUpdate(CamelModel):
    data: dict


class BusinessProfileOut(CamelModel):
    client_id: str
    data: dict
    updated_at: datetime | None = None


class CustomRoleCreate(CamelModel):
    name: str
    description: str = ""
    permissions: list[str] = []
    status: str = "启用"


class CustomRoleUpdate(CamelModel):
    name: str | None = None
    description: str | None = None
    permissions: list[str] | None = None
    status: str | None = None


class CustomRoleOut(CamelModel):
    id: str
    name: str
    description: str
    permissions: list[str]
    status: str
    created_at: datetime
    updated_at: datetime


class AIConversationCreate(CamelModel):
    title: str = "新对话"


class AIConversationOut(CamelModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class AIChatMessageCreate(CamelModel):
    content: str


class AIChatMessageOut(CamelModel):
    id: str
    conversation_id: str
    role: str
    content: str
    citations: list[dict] = []
    action_id: str | None = None
    created_at: datetime


class AIConversationReply(CamelModel):
    conversation_id: str
    message_id: str
    answer: str
    citations: list[AICitation]
    action: AIActionOut | None = None
    meta: AIChatMeta | None = None


class InventoryItemCreate(CamelModel):
    client_id: str
    sku: str = ""
    name: str
    unit: str = "个"
    quantity: float = 0
    unit_cost: float = 0


class InventoryItemOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    sku: str
    name: str
    unit: str
    method: str
    quantity: float
    unit_cost: float
    amount: float
    updated_at: datetime


class InventoryMovementCreate(CamelModel):
    direction: str
    quantity: float
    unit_cost: float = 0
    date: DateType | None = None
    note: str = ""


class InventoryMovementOut(CamelModel):
    id: str
    item_id: str
    direction: str
    quantity: float
    unit_cost: float
    amount: float
    date: DateType
    note: str
    created_at: datetime


class BankStatementCreate(CamelModel):
    client_id: str
    account_name: str = ""
    account_no: str = ""
    period: str = ""
    filename: str = ""
    rows: list[dict] = []


class BankStatementOut(CamelModel):
    id: str
    client_id: str
    client_name: str
    account_name: str
    account_no: str
    period: str
    filename: str
    rows: list[dict]
    matched_count: int
    status: str
    created_at: datetime
