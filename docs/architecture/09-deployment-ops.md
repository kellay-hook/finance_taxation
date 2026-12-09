# 部署与运维

## 1. 目标环境

- 开发：SQLite/本地 PostgreSQL + Vite + FastAPI reload。
- 预发：Docker Compose，接近生产。
- 生产：单机 Docker Compose（首期），可平滑拆分为托管 PostgreSQL/Redis/对象存储。

## 2. 服务

| 服务 | 说明 |
|---|---|
| nginx | TLS、静态资源、反向代理、限流 |
| api | FastAPI + Uvicorn/Gunicorn |
| worker | Celery 默认队列（开票/申报/提醒/对账） |
| beat | Celery 定时任务 |
| postgres | PostgreSQL 16 |
| redis | 缓存、队列、锁、限流 |
| minio | 对象存储（或云 OSS） |
| prometheus/grafana/loki | 指标、日志、告警 |
| sentry | 异常追踪 |

## 3. 配置

- `.env` 管理密钥；禁止提交仓库。
- `DATABASE_URL`、`REDIS_URL`、`S3_*`、`JWT_SECRET`、`KEK`、`AI_*`、`SMS_*`、`PAY_*`。
- 多租户 RLS 需要数据库连接设置 `app.tenant_id`。
- 生产强制 HTTPS、Secure Cookie、CSP、HSTS。

## 4. CI/CD

- GitHub Actions：lint → unit → integration → build → e2e → 镜像扫描 → 部署。
- 数据库迁移 Alembic；向前兼容，禁止破坏性变更直接上线。
- 蓝绿/滚动；失败自动回滚。
- 前端原型单独构建，生产 Web 由 Nginx 托管。

## 5. 监控

- 指标：请求量、P95/P99、错误率、队列积压、外部适配器成功率、申报失败率、支付成功率、AI 工具成功率。
- 日志：结构化 JSON，含 `request_id`、`tenant_id`、`actor_id`。
- 告警：5xx、队列积压、回调失败、备份失败、证书到期、磁盘/存储。
- 业务看板：征期申报进度、开票失败、欠费、风险 SLA。

## 6. 备份与恢复

- 每日全备 + WAL 归档；保留 30 天（待确认）。
- 对象存储版本化 + 生命周期。
- 恢复演练每季度；记录 RPO/RTO 实测。
- 灾难恢复手册与联系人。

## 7. 发布检查

- 数据库迁移可回滚。
- 外部适配器沙箱通过。
- 权限矩阵回归。
- 关键流程 e2e 通过。
- 监控/告警已配置。
