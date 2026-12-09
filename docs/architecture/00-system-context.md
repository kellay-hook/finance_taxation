# 系统上下文与总体架构

## 1. 上下文

```mermaid
flowchart LR
  Staff[代账机构员工] --> Web[Web 工作台]
  Owner[企业主/财务] --> App[React Native App]
  Platform[平台运营] --> Admin[平台运营后台]
  Web --> API[FastAPI 模块化单体]
  App --> API
  Admin --> API
  API --> PG[(PostgreSQL)]
  API --> Redis[(Redis)]
  API --> MinIO[(MinIO/S3)]
  API --> Workers[Celery Workers]
  Workers --> ETax[电子税务局适配器]
  Workers --> Invoice[开票服务适配器]
  Workers --> Pay[微信/支付宝适配器]
  Workers --> AI[模型网关 + RAG]
  API --> OSS[对象存储]
```

## 2. 架构选择

- **模块化单体**优先：FastAPI 按领域拆分包，独立部署单个 API；通过领域事件/outbox 解耦，避免过早微服务化。
- **API-first**：Web、移动端、平台后台共用 `/api/v1`；OpenAPI 3.1 为契约源。
- **异步任务**：开票、申报、批量、提醒、对账、AI 索引、报表生成走 Celery。
- **多租户**：共享库 + `tenant_id` + PostgreSQL RLS；大客户可独立库。
- **插件化**：税务规则、开票、支付、通知、AI 工具均为 SPI/Adapter。

## 3. 逻辑分层

1. Interface：REST、Webhook、定时任务。
2. Application：用例编排、权限、事务、审批。
3. Domain：客户、合同、发票、会计、税务、风控等领域模型与不变量。
4. Infrastructure：PostgreSQL、Redis、MinIO、外部适配器、AI 网关。
5. Observability：结构化日志、指标、追踪、审计。

## 4. 关键约束

- 业务代码不得直接访问外部税局/支付；必须通过 Adapter。
- 所有写操作必须带 `tenant_id`、`actor_id`、`request_id`、`idempotency_key`（适用时）。
- 金额禁止浮点；会计凭证必须借贷平衡。
- AI 不得直接写业务表；只能生成 `AIAction`，经审批后由应用服务执行。
- 敏感字段加密与掩码是默认行为，明文访问需显式权限和审计。
