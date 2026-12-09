# 数据模型

## 1. 总览 ERD

```mermaid
erDiagram
  TENANT ||--o{ USER : has
  TENANT ||--o{ CLIENT : owns
  CLIENT ||--o{ CONTACT : has
  CLIENT ||--o{ CREDENTIAL : stores
  CLIENT ||--o{ CONTRACT : signs
  CONTRACT ||--o{ RECEIVABLE : generates
  RECEIVABLE ||--o{ RECEIPT : receives
  CLIENT ||--o{ INVOICE : issues
  CLIENT ||--o{ ACCOUNT_SET : has
  ACCOUNT_SET ||--o{ ACCOUNT : contains
  ACCOUNT_SET ||--o{ VOUCHER : records
  VOUCHER ||--o{ VOUCHER_LINE : contains
  CLIENT ||--o{ FIXED_ASSET : owns
  CLIENT ||--o{ PAYROLL_RUN : runs
  CLIENT ||--o{ TAX_PROFILE : configures
  TAX_PROFILE ||--o{ FILING_TASK : files
  CLIENT ||--o{ ARCHIVE_DOCUMENT : archives
  CLIENT ||--o{ RISK_EVENT : triggers
  PLAN ||--o{ SUBSCRIPTION : sold_as
  SUBSCRIPTION ||--o{ BILL : bills
  BILL ||--o{ PAYMENT : paid_by
  CONVERSATION ||--o{ AI_ACTION : proposes
```

## 2. 表分组

- 平台：`tenant`、`user`、`role`、`permission`、`user_role`、`department`、`audit_log`。
- 客户：`client`、`client_contact`、`shareholder`、`client_tag`、`service_profile`、`credential`。
- 商务：`contract`、`contract_item`、`work_order`、`receivable`、`receipt`。
- 发票：`invoice`、`invoice_item`、`invoice_task`、`invoice_provider_config`。
- 会计：`account_set`、`account`、`period`、`opening_balance`、`voucher`、`voucher_line`、`fixed_asset`、`depreciation_entry`、`payroll_run`、`payroll_item`、`aux_dimension`。
- 税务：`tax_profile`、`tax_type`、`tax_calendar`、`filing_task`、`tax_form`、`filing_receipt`。
- 档案：`archive_document`、`archive_version`、`archive_permission`。
- 风控：`risk_rule`、`risk_event`、`risk_action`。
- 平台计费：`plan`、`plan_feature`、`subscription`、`bill`、`payment`、`invoice_request`、`usage_meter`。
- AI：`ai_conversation`、`ai_message`、`ai_action`、`ai_knowledge_doc`、`ai_eval_case`。
- 集成：`integration_config`、`external_task`、`outbox_event`。

## 3. 关键设计

- 主键 UUIDv7（时间有序）；外部单号单独字段。
- 所有租户表 `tenant_id` 非空；PostgreSQL RLS 策略以 `current_setting('app.tenant_id')` 过滤。
- 金额 `numeric(18,4)`；税率 `numeric(9,6)`；数量 `numeric(18,4)`。
- 软删除 `deleted_at`；唯一约束需包含 `tenant_id` 且排除已删除。
- 乐观锁 `version int`；更新 `where version = :version`。
- 审计表只追加，不允许更新/删除；可按月分区。
- 大表（凭证、审计、通知、外部任务）按 `tenant_id` + 时间分区或归档。
- 对象存储 key：`tenant/{tenant_id}/client/{client_id}/{category}/{uuid}`。

## 4. 索引

- `client(tenant_id, tax_no)` 唯一。
- `client(tenant_id, status, advisor_id)`。
- `contract(tenant_id, client_id, status)`。
- `receivable(tenant_id, status, due_date)`。
- `invoice(tenant_id, client_id, direction, status, issued_at)`。
- `voucher(tenant_id, account_set_id, period, status)`；`voucher_line(voucher_id, account_id)`。
- `filing_task(tenant_id, period, status, assignee_id)`。
- `risk_event(tenant_id, status, level, owner_id)`。
- `audit_log(tenant_id, created_at)`；`outbox_event(status, next_retry_at)`。

## 5. 认证会话表（本轮实现）

- `user_sessions`：用户、租户、刷新令牌哈希、设备 UA、IP、创建/最近活跃/到期/撤销时间、轮换来源。
- `login_attempts`：手机号、IP、成功/失败、原因、时间；用于 15 分钟窗口锁定。
- `password_reset_tokens`：用户、令牌哈希、请求 IP、过期与使用时间；一次性使用。
- 刷新令牌只保存 SHA-256 哈希；旧令牌复用会撤销该用户全部会话。

## 6. 运营工作流表（本轮实现）

- `work_orders`：外勤/合同派工，含合同、客户、项目、步骤、进度、负责人和状态。
- `doc_intake_batches`：理票交票批次，含方式、张数、交接人、收票日期和状态。
- `compliance_tasks`：企业汇算清缴/工商年报年度任务，唯一约束为租户+客户+类型+年度。
- `migration_batches`：旧账迁移批次、文件、行数、错误数、校验报告和导入时间。
- `mobile_activations`：客户移动端开通状态、开通时间、最近登录和操作人。

- `client_service_profiles`：客户服务档案 JSON（基础/财务/税务/票据字段）与完整度。
