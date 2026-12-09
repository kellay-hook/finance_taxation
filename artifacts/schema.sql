-- 财税云台核心 PostgreSQL DDL（节选，完整版以迁移文件为准）
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE tenant_status AS ENUM ('trial','active','suspended','churned');
CREATE TYPE client_status AS ENUM ('serving','churn_warning','lost');
CREATE TYPE taxpayer_type AS ENUM ('general','small');
CREATE TYPE contract_status AS ENUM ('draft','pending_review','rejected','active','expired','terminated');
CREATE TYPE receivable_status AS ENUM ('pending','partial','paid','overdue','written_off');
CREATE TYPE invoice_direction AS ENUM ('output','input');
CREATE TYPE invoice_status AS ENUM ('draft','pending_approval','issued','authenticated','selected','red_flushed','void','abnormal');
CREATE TYPE voucher_status AS ENUM ('draft','pending_review','reviewed','posted','red_flushed');
CREATE TYPE filing_status AS ENUM ('pending','confirming','filing','filed','failed','paid');
CREATE TYPE risk_level AS ENUM ('high','medium','low');
CREATE TYPE risk_status AS ENUM ('open','processing','closed','ignored');
CREATE TYPE subscription_status AS ENUM ('trialing','active','past_due','canceled','expired');
CREATE TYPE payment_status AS ENUM ('initiated','succeeded','failed','refunded');
CREATE TYPE ai_action_status AS ENUM ('pending','approved','rejected','executed','failed');

CREATE TABLE tenant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  tax_no varchar(32) NOT NULL UNIQUE,
  region_code varchar(12) NOT NULL,
  plan_id uuid,
  status tenant_status NOT NULL DEFAULT 'trial',
  trial_ends_at timestamptz,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE department (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  name varchar(80) NOT NULL,
  parent_id uuid REFERENCES department(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_user (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenant(id),
  department_id uuid REFERENCES department(id),
  name varchar(60) NOT NULL,
  phone varchar(20) NOT NULL,
  email varchar(120),
  status varchar(20) NOT NULL DEFAULT 'active',
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, phone)
);

CREATE TABLE role (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenant(id),
  code varchar(40) NOT NULL,
  name varchar(60) NOT NULL,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  data_scope varchar(20) NOT NULL DEFAULT 'assigned_clients',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE user_role (
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES role(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE client (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  name varchar(160) NOT NULL,
  tax_no varchar(32) NOT NULL,
  taxpayer_type taxpayer_type NOT NULL,
  industry varchar(60),
  region_code varchar(12) NOT NULL,
  advisor_id uuid REFERENCES app_user(id),
  level varchar(2) NOT NULL DEFAULT 'B',
  status client_status NOT NULL DEFAULT 'serving',
  contact_name varchar(60),
  contact_phone varchar(20),
  tags varchar[] NOT NULL DEFAULT '{}',
  completeness int NOT NULL DEFAULT 0 CHECK (completeness BETWEEN 0 AND 100),
  source varchar(40),
  deleted_at timestamptz,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_client_tax_no ON client(tenant_id, tax_no) WHERE deleted_at IS NULL;
CREATE INDEX ix_client_status_advisor ON client(tenant_id, status, advisor_id);

CREATE TABLE client_contact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id) ON DELETE CASCADE,
  name varchar(60) NOT NULL,
  phone varchar(20),
  title varchar(60),
  email varchar(120),
  is_default boolean NOT NULL DEFAULT false
);

CREATE TABLE shareholder (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  shareholder_type varchar(20) NOT NULL,
  id_type varchar(20),
  id_no_cipher bytea,
  contribution numeric(18,4) NOT NULL DEFAULT 0,
  share_ratio numeric(9,6) NOT NULL DEFAULT 0,
  is_beneficiary boolean NOT NULL DEFAULT false
);

CREATE TABLE credential (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id) ON DELETE CASCADE,
  biz_type varchar(30) NOT NULL,
  login_mode varchar(30) NOT NULL,
  identity varchar(40),
  account_cipher bytea NOT NULL,
  secret_cipher bytea NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'enabled',
  last_used_at timestamptz,
  rotation_due_at timestamptz
);

CREATE TABLE contract (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  no varchar(40) NOT NULL,
  client_id uuid NOT NULL REFERENCES client(id),
  service_scope text NOT NULL,
  amount numeric(18,4) NOT NULL CHECK (amount > 0),
  received_amount numeric(18,4) NOT NULL DEFAULT 0,
  status contract_status NOT NULL DEFAULT 'draft',
  start_date date NOT NULL,
  end_date date NOT NULL,
  owner_id uuid REFERENCES app_user(id),
  billing_cycle varchar(20) NOT NULL DEFAULT 'yearly',
  renewal_remind_days int NOT NULL DEFAULT 30,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, no),
  CHECK (end_date >= start_date)
);

CREATE TABLE receivable (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  contract_id uuid REFERENCES contract(id),
  period varchar(7) NOT NULL,
  item varchar(120) NOT NULL,
  amount numeric(18,4) NOT NULL CHECK (amount >= 0),
  received_amount numeric(18,4) NOT NULL DEFAULT 0,
  status receivable_status NOT NULL DEFAULT 'pending',
  due_date date NOT NULL,
  owner_id uuid REFERENCES app_user(id)
);
CREATE INDEX ix_receivable_status_due ON receivable(tenant_id, status, due_date);

CREATE TABLE receipt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  receivable_id uuid NOT NULL REFERENCES receivable(id),
  amount numeric(18,4) NOT NULL CHECK (amount > 0),
  channel varchar(20) NOT NULL,
  paid_at timestamptz NOT NULL,
  idempotency_key varchar(64),
  remark varchar(200),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE invoice (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  direction invoice_direction NOT NULL,
  type varchar(30) NOT NULL,
  no varchar(32),
  amount numeric(18,4) NOT NULL,
  tax_amount numeric(18,4) NOT NULL DEFAULT 0,
  status invoice_status NOT NULL DEFAULT 'draft',
  issued_at date,
  provider varchar(40),
  provider_ref varchar(80),
  ai_action_id uuid
);
CREATE UNIQUE INDEX uq_invoice_provider_ref ON invoice(provider_ref) WHERE provider_ref IS NOT NULL;
CREATE INDEX ix_invoice_lookup ON invoice(tenant_id, client_id, direction, status, issued_at);

CREATE TABLE invoice_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  invoice_id uuid NOT NULL REFERENCES invoice(id) ON DELETE CASCADE,
  name varchar(160) NOT NULL,
  amount numeric(18,4) NOT NULL,
  tax_rate numeric(9,6) NOT NULL,
  tax_amount numeric(18,4) NOT NULL DEFAULT 0
);

CREATE TABLE account_set (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  standard varchar(30) NOT NULL DEFAULT 'small_enterprise',
  currency char(3) NOT NULL DEFAULT 'CNY',
  fiscal_year int NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, client_id, fiscal_year)
);

CREATE TABLE account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  account_set_id uuid NOT NULL REFERENCES account_set(id) ON DELETE CASCADE,
  code varchar(20) NOT NULL,
  name varchar(80) NOT NULL,
  category varchar(20) NOT NULL,
  parent_id uuid REFERENCES account(id),
  auxiliary_types varchar[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (account_set_id, code)
);

CREATE TABLE period (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  account_set_id uuid NOT NULL REFERENCES account_set(id) ON DELETE CASCADE,
  year_month varchar(7) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'open',
  closed_at timestamptz,
  UNIQUE (account_set_id, year_month)
);

CREATE TABLE voucher (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  account_set_id uuid NOT NULL REFERENCES account_set(id),
  period_id uuid NOT NULL REFERENCES period(id),
  no varchar(20) NOT NULL,
  date date NOT NULL,
  summary varchar(200) NOT NULL,
  status voucher_status NOT NULL DEFAULT 'draft',
  source_type varchar(20) NOT NULL DEFAULT 'manual',
  source_id uuid,
  created_by uuid REFERENCES app_user(id),
  reviewed_by uuid REFERENCES app_user(id),
  posted_at timestamptz,
  version int NOT NULL DEFAULT 1,
  UNIQUE (tenant_id, account_set_id, no)
);
CREATE INDEX ix_voucher_period ON voucher(account_set_id, date);

CREATE TABLE voucher_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  voucher_id uuid NOT NULL REFERENCES voucher(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES account(id),
  summary varchar(200),
  debit numeric(18,4) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit numeric(18,4) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  aux jsonb NOT NULL DEFAULT '{}'::jsonb,
  CHECK ((debit > 0) OR (credit > 0))
);

CREATE TABLE fixed_asset (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  name varchar(120) NOT NULL,
  category varchar(40) NOT NULL,
  original_value numeric(18,4) NOT NULL,
  salvage_rate numeric(9,6) NOT NULL DEFAULT 0.05,
  useful_months int NOT NULL,
  start_date date NOT NULL,
  accumulated_dep numeric(18,4) NOT NULL DEFAULT 0,
  status varchar(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE payroll_run (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  period varchar(7) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'draft',
  gross_total numeric(18,4) NOT NULL DEFAULT 0,
  tax_total numeric(18,4) NOT NULL DEFAULT 0,
  social_total numeric(18,4) NOT NULL DEFAULT 0,
  UNIQUE (tenant_id, client_id, period)
);

CREATE TABLE tax_profile (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  province_code varchar(12) NOT NULL,
  tax_types varchar[] NOT NULL DEFAULT '{}',
  frequency jsonb NOT NULL DEFAULT '{}'::jsonb,
  rule_pack_version varchar(20) NOT NULL,
  UNIQUE (tenant_id, client_id)
);

CREATE TABLE filing_task (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  period varchar(7) NOT NULL,
  tax_type varchar(40) NOT NULL,
  status filing_status NOT NULL DEFAULT 'pending',
  adapter_ref varchar(80),
  receipt_no varchar(80),
  amount numeric(18,4) NOT NULL DEFAULT 0,
  due_date date NOT NULL,
  assignee_id uuid REFERENCES app_user(id),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  response jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX ix_filing_task ON filing_task(tenant_id, period, status, assignee_id);

CREATE TABLE archive_document (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  category varchar(20) NOT NULL,
  name varchar(200) NOT NULL,
  object_key varchar(300) NOT NULL,
  version int NOT NULL DEFAULT 1,
  size_bytes bigint NOT NULL DEFAULT 0,
  expires_at date,
  uploaded_by uuid REFERENCES app_user(id)
);

CREATE TABLE risk_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenant(id),
  code varchar(20) NOT NULL,
  name varchar(120) NOT NULL,
  level risk_level NOT NULL,
  threshold jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true
);

CREATE TABLE risk_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  rule_code varchar(20) NOT NULL,
  level risk_level NOT NULL,
  status risk_status NOT NULL DEFAULT 'open',
  description text NOT NULL,
  owner_id uuid REFERENCES app_user(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);

CREATE TABLE plan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(40) NOT NULL,
  price_month numeric(18,4) NOT NULL,
  price_year numeric(18,4) NOT NULL,
  client_quota int NOT NULL,
  staff_quota int NOT NULL,
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE subscription (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  plan_id uuid NOT NULL REFERENCES plan(id),
  status subscription_status NOT NULL DEFAULT 'trialing',
  current_period_start timestamptz NOT NULL,
  current_period_end timestamptz NOT NULL,
  trial_ends_at timestamptz
);

CREATE TABLE bill (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  no varchar(40) NOT NULL UNIQUE,
  period varchar(7) NOT NULL,
  amount numeric(18,4) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'pending',
  due_date date NOT NULL
);

CREATE TABLE payment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  bill_id uuid NOT NULL REFERENCES bill(id),
  channel varchar(20) NOT NULL,
  provider_ref varchar(80),
  amount numeric(18,4) NOT NULL,
  status payment_status NOT NULL DEFAULT 'initiated',
  paid_at timestamptz,
  UNIQUE (provider_ref)
);

CREATE TABLE ai_action (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  conversation_id uuid NOT NULL,
  tool_code varchar(40) NOT NULL,
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  proposal jsonb NOT NULL DEFAULT '{}'::jsonb,
  risk_level risk_level NOT NULL,
  status ai_action_status NOT NULL DEFAULT 'pending',
  approved_by uuid REFERENCES app_user(id),
  executed_at timestamptz,
  audit_trace jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  actor_id uuid,
  action varchar(80) NOT NULL,
  object_type varchar(40),
  object_id uuid,
  before jsonb,
  after jsonb,
  ip varchar(64),
  request_id varchar(64),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_log_tenant_time ON audit_log(tenant_id, created_at);

CREATE TABLE outbox_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  event_type varchar(80) NOT NULL,
  payload jsonb NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'pending',
  next_retry_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_user(id),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  refresh_token_hash varchar(128) NOT NULL UNIQUE,
  user_agent varchar(400) NOT NULL DEFAULT '',
  ip_address varchar(80) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  rotated_from uuid
);
CREATE INDEX ix_user_session_user ON user_session(user_id);
CREATE INDEX ix_user_session_tenant ON user_session(tenant_id);

CREATE TABLE login_attempt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone varchar(20) NOT NULL,
  ip_address varchar(80) NOT NULL DEFAULT '',
  success boolean NOT NULL DEFAULT false,
  reason varchar(80) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_login_attempt_phone_time ON login_attempt(phone, created_at);

CREATE TABLE password_reset_token (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_user(id),
  token_hash varchar(128) NOT NULL UNIQUE,
  requested_ip varchar(80) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX ix_password_reset_user ON password_reset_token(user_id);

CREATE TABLE work_order (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  contract_id uuid REFERENCES contract(id),
  client_id uuid NOT NULL REFERENCES client(id),
  client_name varchar(160) NOT NULL,
  no varchar(40) NOT NULL,
  project varchar(160) NOT NULL,
  step varchar(80) NOT NULL DEFAULT '待开始',
  progress int NOT NULL DEFAULT 0,
  owner varchar(40) NOT NULL DEFAULT '张敏',
  type varchar(20) NOT NULL DEFAULT '外勤',
  status varchar(20) NOT NULL DEFAULT '待处理',
  due_date date,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_work_order_tenant ON work_order(tenant_id);
CREATE INDEX ix_work_order_client ON work_order(client_id);

CREATE TABLE doc_intake_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  client_name varchar(160) NOT NULL,
  batch_no varchar(40) NOT NULL,
  method varchar(20) NOT NULL DEFAULT '快递',
  count int NOT NULL DEFAULT 0,
  handler varchar(40) NOT NULL DEFAULT '张敏',
  status varchar(20) NOT NULL DEFAULT '待理票',
  received_at date NOT NULL DEFAULT current_date,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_doc_intake_tenant ON doc_intake_batch(tenant_id);
CREATE INDEX ix_doc_intake_client ON doc_intake_batch(client_id);

CREATE TABLE compliance_task (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  client_name varchar(160) NOT NULL,
  type varchar(30) NOT NULL,
  year int NOT NULL,
  status varchar(20) NOT NULL DEFAULT '未办理',
  assignee varchar(40) NOT NULL DEFAULT '张敏',
  deadline date,
  receipt_no varchar(80),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, client_id, type, year)
);
CREATE INDEX ix_compliance_task_tenant ON compliance_task(tenant_id);
CREATE INDEX ix_compliance_task_client ON compliance_task(client_id);

CREATE TABLE migration_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  client_name varchar(160) NOT NULL,
  batch_no varchar(40) NOT NULL,
  type varchar(30) NOT NULL,
  filename varchar(200) NOT NULL DEFAULT '',
  status varchar(20) NOT NULL DEFAULT '待校验',
  row_count int NOT NULL DEFAULT 0,
  error_count int NOT NULL DEFAULT 0,
  report jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  committed_at timestamptz
);
CREATE INDEX ix_migration_batch_tenant ON migration_batch(tenant_id);
CREATE INDEX ix_migration_batch_client ON migration_batch(client_id);

CREATE TABLE mobile_activation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL REFERENCES client(id),
  client_name varchar(160) NOT NULL,
  status varchar(20) NOT NULL DEFAULT '未开通',
  activated_at timestamptz,
  last_login_at timestamptz,
  activated_by varchar(60) NOT NULL DEFAULT '',
  UNIQUE (tenant_id, client_id)
);
CREATE INDEX ix_mobile_activation_tenant ON mobile_activation(tenant_id);
CREATE INDEX ix_mobile_activation_client ON mobile_activation(client_id);

CREATE TABLE client_service_profile (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  client_id uuid NOT NULL UNIQUE REFERENCES client(id),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  completeness int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_client_service_profile_tenant ON client_service_profile(tenant_id);

-- 多租户 RLS 示例：应用连接需 SET LOCAL app.tenant_id = '<uuid>'
ALTER TABLE client ENABLE ROW LEVEL SECURITY;
CREATE POLICY client_tenant_isolation ON client
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);

ALTER TABLE voucher ENABLE ROW LEVEL SECURITY;
CREATE POLICY voucher_tenant_isolation ON voucher
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
