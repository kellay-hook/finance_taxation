# 领域模型与边界

## 1. 限界上下文

| 上下文 | 职责 | 核心聚合 |
|---|---|---|
| Identity & Tenant | 租户、用户、角色、数据范围、邀请、安全 | Tenant、User、Role、Department |
| Customer | 客户 360、联系人、股东、附件、服务档案、CRM | Client、Contact、Shareholder、ServiceProfile |
| Contract & Billing | 合同、派工、续签、应收、收款、催收 | Contract、Receivable、Receipt |
| Invoice | 开票、进项、勾选、认证、红冲、异常 | Invoice、InvoiceItem、InvoiceTask |
| Accounting | 账套、科目、期初、凭证、结账、报表、固定资产、工资 | AccountSet、Voucher、Period、FixedAsset、PayrollRun |
| Tax | 税种、税区、申报、回执、漏报、工商年报 | TaxProfile、FilingTask、TaxForm、Receipt |
| Archive | 档案、版本、权限、到期 | ArchiveDocument |
| Risk | 规则、事件、处置、通知 | RiskRule、RiskEvent |
| Platform | 套餐、订阅、账单、支付、对账、用量 | Plan、Subscription、Bill、Payment |
| AI | 会话、知识库、工具、动作、审批、评测 | Conversation、AIAction、KnowledgeDoc |
| Notification | 站内信、短信、微信、邮件、推送 | Notification、Template |
| Integration | 外部适配器、凭证、回调、健康检查 | IntegrationConfig、ExternalTask |

## 2. 依赖方向

- Customer ← Contract、Invoice、Accounting、Tax、Archive、Risk。
- Contract → Billing（应收计划）；Billing → Notification。
- Invoice → Accounting（凭证草稿）、Tax（销项/进项）、Risk（异常）。
- Accounting → Tax（报表/申报取数）。
- Tax → Archive（回执）、Risk（失败/漏报）。
- Platform 独立于租户业务数据，只读用量/账单。
- AI 依赖只读查询工具与受控写工具；不得反向依赖 UI。

## 3. 领域事件

`ClientCreated`、`ContractActivated`、`ReceivableDue`、`ReceiptRecorded`、`InvoiceIssued`、`VoucherPosted`、`PeriodClosed`、`FilingSubmitted`、`FilingFailed`、`RiskOpened`、`RiskClosed`、`SubscriptionRenewed`、`PaymentSucceeded`、`AIActionApproved`。

事件通过 outbox 表可靠投递，消费者幂等处理。
