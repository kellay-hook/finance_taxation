# 字段字典（核心实体）

> 约定：所有业务表含 `id`、`tenant_id`、`created_at`、`updated_at`、`created_by`、`updated_by`、`deleted_at`、`version`。金额 `numeric(18,4)`，税率 `numeric(9,6)`。

## Tenant
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| name | varchar(120) | 是 | 机构名称 |
| tax_no | varchar(32) | 是 | 机构统一社会信用代码，租户内唯一 |
| region_code | varchar(12) | 是 | 行政区划 |
| plan_id | uuid | 是 | 当前套餐 |
| status | enum | 是 | trial/active/suspended/churned |
| trial_ends_at | timestamptz | 否 | 试用截止 |
| settings | jsonb | 否 | 编号规则、默认参数 |

## User
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| tenant_id | uuid | 是 | 所属租户；平台运营可为空 |
| name | varchar(60) | 是 | 姓名 |
| phone | varchar(20) | 是 | 登录手机号，租户内唯一 |
| email | varchar(120) | 否 | 邮箱 |
| status | enum | 是 | active/invited/disabled/left |
| department_id | uuid | 否 | 部门 |
| role_ids | uuid[] | 是 | 角色 |
| last_login_at | timestamptz | 否 | 最近登录 |

## Client
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| name | varchar(160) | 是 | 企业名称 |
| tax_no | varchar(32) | 是 | 税号，租户内唯一 |
| taxpayer_type | enum | 是 | general/small |
| industry | varchar(60) | 否 | 行业 |
| region_code | varchar(12) | 是 | 地区 |
| advisor_id | uuid | 否 | 服务顾问 |
| level | enum | 是 | A/B/C/D |
| status | enum | 是 | serving/churn_warning/lost |
| contact_name | varchar(60) | 否 | 默认联系人 |
| contact_phone | varchar(20) | 否 | 联系电话 |
| tags | varchar[] | 否 | 标签 |
| completeness | int | 是 | 0-100，服务档案完整度 |
| source | varchar(40) | 否 | 客户来源 |

## Credential
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| client_id | uuid | 是 | 客户 |
| biz_type | enum | 是 | general/filing/bookkeeping/iit/business_report |
| login_mode | enum | 是 | enterprise/agent/password/normal |
| identity | varchar(40) | 否 | 法定代表人/办税员/代理机构 |
| account | varchar(120) | 是 | 登录账号（加密存储） |
| secret_cipher | bytea | 是 | 信封加密后的密码 |
| status | enum | 是 | enabled/disabled |
| last_used_at | timestamptz | 否 | 最近使用 |
| rotation_due_at | timestamptz | 否 | 建议更新日期 |

## Contract
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| no | varchar(40) | 是 | 合同编号，租户内唯一 |
| client_id | uuid | 是 | 客户 |
| service_scope | text | 是 | 服务范围 |
| amount | numeric(18,4) | 是 | 合同金额 |
| received_amount | numeric(18,4) | 是 | 已收 |
| status | enum | 是 | draft/pending_review/rejected/active/expired/terminated |
| start_date | date | 是 | 开始 |
| end_date | date | 是 | 结束 |
| owner_id | uuid | 是 | 合同负责人 |
| billing_cycle | enum | 是 | monthly/quarterly/yearly |
| renewal_remind_days | int | 是 | 默认 30 |

## Receivable / Receipt
| 实体 | 字段 | 类型 | 说明 |
|---|---|---|---|
| Receivable | client_id | uuid | 客户 |
| Receivable | period | varchar(7) | 所属期 YYYY-MM |
| Receivable | item | varchar(120) | 收费项目 |
| Receivable | amount | numeric(18,4) | 应收 |
| Receivable | received_amount | numeric(18,4) | 已收 |
| Receivable | status | enum | pending/partial/paid/overdue/written_off |
| Receipt | receivable_id | uuid | 关联应收 |
| Receipt | amount | numeric(18,4) | 收款金额 |
| Receipt | channel | enum | wechat/alipay/bank/cash |
| Receipt | paid_at | timestamptz | 收款时间 |
| Receipt | idempotency_key | varchar(64) | 幂等键 |

## Invoice
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| client_id | uuid | 是 | 客户 |
| direction | enum | 是 | output/input |
| type | enum | 是 | digital_special/digital_normal/vat_special/vat_normal |
| no | varchar(32) | 否 | 发票号码 |
| amount | numeric(18,4) | 是 | 含税金额 |
| tax_amount | numeric(18,4) | 是 | 税额 |
| status | enum | 是 | draft/pending_approval/issued/authenticated/selected/red_flushed/void/abnormal |
| issued_at | date | 否 | 开票日期 |
| provider | varchar(40) | 否 | 51/诺诺/数电直连 |
| provider_ref | varchar(80) | 否 | 外部流水号 |
| ai_action_id | uuid | 否 | AI 草稿来源 |

## AccountSet / Account / Period
| 实体 | 字段 | 类型 | 说明 |
|---|---|---|---|
| AccountSet | client_id | uuid | 客户 |
| AccountSet | standard | enum | small_enterprise（首期） |
| AccountSet | currency | char(3) | CNY |
| AccountSet | fiscal_year | int | 日历年 |
| Account | code | varchar(20) | 科目编码 |
| Account | name | varchar(80) | 科目名称 |
| Account | category | enum | asset/liability/equity/cost/profit_loss |
| Account | parent_id | uuid | 上级科目 |
| Account | auxiliary_types | varchar[] | customer/supplier/employee/project/department |
| Period | year_month | varchar(7) | 会计期间 |
| Period | status | enum | open/closing/closed |

## Voucher / VoucherLine
| 实体 | 字段 | 类型 | 说明 |
|---|---|---|---|
| Voucher | no | varchar(20) | 凭证字号 |
| Voucher | date | date | 凭证日期 |
| Voucher | summary | varchar(200) | 摘要 |
| Voucher | status | enum | draft/pending_review/reviewed/posted/red_flushed |
| Voucher | source_type | enum | manual/import/invoice/payroll/asset/ai |
| Voucher | source_id | uuid | 来源单据 |
| VoucherLine | account_id | uuid | 科目 |
| VoucherLine | summary | varchar(200) | 摘要 |
| VoucherLine | debit | numeric(18,4) | 借方 |
| VoucherLine | credit | numeric(18,4) | 贷方 |
| VoucherLine | aux | jsonb | 辅助核算 |

## FixedAsset / PayrollRun
| 实体 | 字段 | 类型 | 说明 |
|---|---|---|---|
| FixedAsset | name | varchar(120) | 资产名称 |
| FixedAsset | category | varchar(40) | 类别 |
| FixedAsset | original_value | numeric(18,4) | 原值 |
| FixedAsset | salvage_rate | numeric(9,6) | 残值率 |
| FixedAsset | useful_months | int | 使用月数 |
| FixedAsset | start_date | date | 启用日期 |
| FixedAsset | accumulated_dep | numeric(18,4) | 累计折旧 |
| PayrollRun | period | varchar(7) | 工资期间 |
| PayrollRun | status | enum | draft/calculated/pending_review/posted |
| PayrollRun | gross_total | numeric(18,4) | 应发合计 |
| PayrollRun | tax_total | numeric(18,4) | 个税合计 |
| PayrollRun | social_total | numeric(18,4) | 社保公积金合计 |

## TaxProfile / FilingTask
| 实体 | 字段 | 类型 | 说明 |
|---|---|---|---|
| TaxProfile | client_id | uuid | 客户 |
| TaxProfile | province_code | varchar(12) | 税区 |
| TaxProfile | tax_types | varchar[] | 税种 |
| TaxProfile | frequency | jsonb | 申报频率 |
| TaxProfile | rule_pack_version | varchar(20) | 规则包版本 |
| FilingTask | client_id | uuid | 客户 |
| FilingTask | period | varchar(7) | 所属期 |
| FilingTask | tax_type | varchar(40) | 税种 |
| FilingTask | status | enum | pending/confirming/filing/filed/failed/paid |
| FilingTask | adapter_ref | varchar(80) | 外部任务号 |
| FilingTask | receipt_no | varchar(80) | 回执号 |
| FilingTask | amount | numeric(18,4) | 税额 |

## ArchiveDocument / RiskEvent
| 实体 | 字段 | 类型 | 说明 |
|---|---|---|---|
| ArchiveDocument | client_id | uuid | 客户 |
| ArchiveDocument | category | enum | license/accounting/tax/invoice/contract/hr/bank |
| ArchiveDocument | name | varchar(200) | 文件名 |
| ArchiveDocument | object_key | varchar(300) | 对象存储键 |
| ArchiveDocument | version | int | 版本 |
| ArchiveDocument | expires_at | date | 到期日 |
| RiskRule | code | varchar(20) | 规则编码 |
| RiskRule | level | enum | high/medium/low |
| RiskRule | threshold | jsonb | 阈值 |
| RiskEvent | client_id | uuid | 客户 |
| RiskEvent | rule_code | varchar(20) | 规则 |
| RiskEvent | status | enum | open/processing/closed/ignored |
| RiskEvent | owner_id | uuid | 负责人 |

## Plan / Subscription / Bill / Payment
| 实体 | 字段 | 类型 | 说明 |
|---|---|---|---|
| Plan | name | varchar(40) | 套餐名 |
| Plan | price_month | numeric(18,4) | 月价 |
| Plan | price_year | numeric(18,4) | 年价 |
| Plan | client_quota | int | 客户额度 |
| Plan | staff_quota | int | 成员额度 |
| Plan | features | jsonb | 功能/额度 |
| Subscription | tenant_id | uuid | 租户 |
| Subscription | plan_id | uuid | 套餐 |
| Subscription | status | enum | trialing/active/past_due/canceled/expired |
| Subscription | current_period_end | timestamptz | 当前周期结束 |
| Bill | no | varchar(40) | 账单号 |
| Bill | amount | numeric(18,4) | 金额 |
| Bill | status | enum | pending/paid/refunded/overdue |
| Payment | bill_id | uuid | 账单 |
| Payment | channel | enum | wechat/alipay/bank |
| Payment | provider_ref | varchar(80) | 支付流水号 |
| Payment | status | enum | initiated/succeeded/failed/refunded |

## AIAction
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| conversation_id | uuid | 是 | 会话 |
| tool_code | varchar(40) | 是 | 工具 |
| input | jsonb | 是 | 输入 |
| proposal | jsonb | 是 | 草稿/动作 |
| risk_level | enum | 是 | low/medium/high |
| status | enum | 是 | pending/approved/rejected/executed/failed |
| approved_by | uuid | 否 | 审批人 |
| executed_at | timestamptz | 否 | 执行时间 |
| audit_trace | jsonb | 是 | 引用、模型、提示词版本、结果 |
