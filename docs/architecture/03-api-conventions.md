# API 规范

## 1. 基础

- Base URL：`/api/v1`
- 协议：HTTPS + JSON；文件上传使用 `multipart/form-data` 或预签名 URL。
- 契约：OpenAPI 3.1，见 `artifacts/openapi.yaml`。
- 版本：URL 主版本；字段向后兼容新增，破坏性变更升版本。

## 2. 认证与租户

- `POST /auth/login` 返回 access token（15 min），并通过 HttpOnly Cookie 下发 refresh token（7 天，轮换）。
- `POST /auth/refresh` 轮换刷新令牌，旧令牌立即失效；检测到复用会撤销全部会话。
- `POST /auth/logout` 撤销当前会话；`GET /auth/sessions` 查看设备；`DELETE /auth/sessions/{id}` 踢出指定设备。
- `POST /auth/password/change` 修改密码并撤销其他设备；`POST /auth/password/forgot` + `/auth/password/reset` 使用一次性令牌重置。
- 连续登录失败触发 429 临时锁定；失败审计包含手机号、IP、时间。
- `Authorization: Bearer <token>`；`X-Tenant-Id` 为当前租户，服务端校验用户属于该租户。
- 平台运营使用 `X-Platform-Admin: true` + 独立权限，不默认读取客户业务数据。

## 3. 幂等与重试

- 写操作支持 `Idempotency-Key`，服务端保存 24 小时结果。
- 外部任务（开票、申报、支付）以 `provider_ref` 去重。
- 重试策略：指数退避 + 抖动；仅对幂等操作自动重试。
- 支付/申报回调必须验签、幂等、可重放。

## 4. 分页与过滤

- 游标分页：`?cursor=...&limit=20`；响应 `next_cursor`。
- 列表过滤：`status`、`client_id`、`period`、`q`、`sort`。
- 默认 `limit=20`，最大 100。
- 导出异步任务，返回 `task_id`，轮询 `/tasks/{id}`。

## 5. 错误

```json
{
  "error": {
    "code": "VOUCHER_UNBALANCED",
    "message": "借贷不平衡",
    "details": {"debit": "1000.00", "credit": "900.00"},
    "request_id": "req_01J..."
  }
}
```

- 400 参数错误；401 未认证；403 越权；404 不存在；409 状态冲突；422 业务校验；429 限流；500 内部错误。
- 所有响应带 `X-Request-Id`。

## 6. 资源示例

| 资源 | 端点 |
|---|---|
| 客户 | `GET/POST /clients`、`GET/PATCH/DELETE /clients/{id}` |
| 客户 360 | `GET /clients/{id}/360` |
| 凭证 | `GET/POST /account-sets/{id}/vouchers`、`POST /vouchers/{id}/review`、`POST /vouchers/{id}/post` |
| 报表 | `GET /account-sets/{id}/reports/balance-sheet`、`.../income-statement` |
| 发票 | `POST /invoices/draft`、`POST /invoices/{id}/submit`、`POST /invoices/{id}/red-flush` |
| 申报 | `POST /tax/filings/{id}/precheck`、`POST /tax/filings/{id}/submit` |
| 档案 | `POST /archives/presign`、`POST /archives` |
| 风控 | `GET /risks`、`POST /risks/{id}/handle` |
| 订阅 | `POST /platform/subscriptions`、`POST /platform/bills/{id}/pay` |
| AI | `POST /ai/conversations`、`POST /ai/conversations/{id}/messages`、`POST /ai/actions/{id}/approve` |

## 7. 审计与 tracing

- 每个写请求记录 `actor_id`、`tenant_id`、`ip`、`user_agent`、`before/after`（敏感字段脱敏）。
- 响应头 `X-Request-Id` 贯穿日志、任务、外部调用。
- 文件下载使用短时签名 URL，记录访问审计。
