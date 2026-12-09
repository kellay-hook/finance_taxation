# 财税云台 · 代理记账 SaaS

面向代理记账机构的多租户财税 SaaS 需求、架构与可点击原型。仓库以 43 张产品截图（`财务软件功能/`）为需求基线，覆盖客户 360、合同收费、发票、会计核算、税务申报、云档案、云风控、平台计费、移动端和 AI Agent。

> 本仓库当前交付的是**可开发级文档 + 可点击原型 + FastAPI 全栈 MVP**。AI 已接入本地 Ollama 与 DeepSeek；真实税局/开票/支付/短信/电子签章仍需外部账号，原生 App 安装包仍未包含。

## 快速开始

在仓库根目录直接运行：

```powershell
.\start.cmd
```

或：

```powershell
.\start.ps1
```

启动后打开 `http://localhost:5173/login`。首次使用在页面中完成「首次初始化」，已有账号直接使用手机号 + 密码登录；忘记密码可在页面内重置本地管理员，或点击「一键进入本地管理员」。不需要通过命令行创建账号。

脚本会自动检查后端、清理旧的 Vite 开发服务并启动前端，避免旧缓存导致登录页空白。

如果希望直接使用 `yarn` 命令，先执行 `corepack enable`，然后重新打开终端。

```bash
cd prototype
corepack yarn build       # TypeScript + Vite 生产构建
corepack yarn test:e2e    # Playwright 核心流程测试
```

> 本机 `npm` 与 Node 26 组合存在 npm 自身兼容问题，推荐使用 `corepack yarn`。生产架构仍以 Docker Compose + PostgreSQL 为准。

## 全栈开发（FastAPI + 前端）

一键启动后端和前端：

```powershell
cd D:\finance_taxation
.\dev.cmd
```

或分别启动：

```powershell
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

```powershell
cd prototype
corepack yarn dev
```

前端登录页只调用 FastAPI；后端未启动时显示登录失败，不回退本地数据。

## AI 大模型接入

AI 工作台支持两类真实模型服务，均可在页面「AI 工作台 → AI 设置」中切换、测试连接和保存：

- 本地 Ollama：默认地址 `http://127.0.0.1:11434/v1`，自动读取 `ollama list` 中的模型，默认 `qwen2:7b-instruct`。
- DeepSeek：地址 `https://api.deepseek.com/v1`，模型 `deepseek-chat`，需要 API Key。
- 自动模式：有 DeepSeek Key 时优先 DeepSeek，失败自动回落到本地 Ollama，并在回答下方标注「已自动切换备用模型」。

配置优先级：租户设置在页面保存后优先，其次读取 `backend/.env`，最后自动探测本机 Ollama。API Key 使用 `SECRET_KEY` 加密后存入 `tenant_settings`，接口只返回掩码，不回传明文。

```env
# backend/.env（已加入 .gitignore）
AI_PROVIDER=auto
AI_API_BASE=https://api.deepseek.com/v1
AI_MODEL=deepseek-chat
AI_API_KEY=sk-...
AI_OLLAMA_BASE=http://127.0.0.1:11434/v1
AI_OLLAMA_MODEL=qwen2:7b-instruct
AI_TIMEOUT_SECONDS=180
AI_ALLOW_FALLBACK=1
```

AI 回答会读取当前租户的业务快照（客户、合同、应收、发票、申报、风险、账套等），政策类问题同时检索知识库并返回引用。模型不可用时会明确标注「离线知识库回答」，不会伪装成模型结果。


认证已按真实环境实现：Access Token 15 分钟、Refresh Token 7 天轮换、HttpOnly Cookie、活跃会话查看/踢出、修改密码、一次性令牌重置密码、连续失败锁定与登录审计。开发环境可在登录页直接看到重置令牌；生产环境需接入短信服务商后发送。

本轮已补齐客户回收站/流失审核、客户批量导入、客户登录配置 CRUD、客户服务档案、客户工商/银行档案、合同/发票详情页、自定义角色、平台租户详情与集成配置、外勤与合同派工、理票登记、收费核销/退款、按规则阈值执行的风险扫描、档案到期提醒与预签名下载、OCR、企业汇算清缴/工商年报任务、旧账迁移、移动端开通、辅助核算、库存成本、银行流水导入匹配、AI 多轮对话，以及 React Native/Expo 移动端工程骨架。

首次启动（空库）无需命令行：打开 `http://localhost:5173/login`，页面会显示“首次初始化”，填写机构、管理员手机号和密码即可创建管理员并直接登录。

`create_admin.py` 仅作为自动化/运维脚本保留。

可选示例数据账号（设置 `SEED_DEMO_DATA=1` 后）：

- 租户管理员：`13630806810` / `demo123456`
- 记账会计：`19333267718` / `demo123456`
- 报税会计：`17731023188` / `demo123456`
- 平台运营：`13900000001` / `demo123456`

后端 API 文档：http://127.0.0.1:8000/docs

运行测试：

```powershell
cd backend
python -m pytest -q
```

```powershell
cd prototype
corepack yarn build
corepack yarn test:e2e
```

> Playwright 使用独立的 `backend/e2e.db` 和 `127.0.0.1:8001` 后端，每次运行前自动重建测试库，不会写入日常开发数据库。

## Docker Compose 与数据库迁移

生产形态提供单机 Docker Compose 编排：

```powershell
docker compose up --build
```

- Web：http://localhost:8080
- API：http://localhost:8000/docs
- MinIO Console：http://localhost:9001

服务包含 PostgreSQL 16、Redis 7、MinIO、FastAPI、Nginx Web。后端启动时先执行 `alembic upgrade head`，Docker 环境默认不写入示例数据。首次打开 `http://localhost:8080/login`，页面会显示“首次初始化”，填写机构和管理员信息即可创建账号并登录。`create_admin.py` 仅保留用于自动化运维。

如需本地示例数据，可在 `backend/.env` 设置 `SEED_DEMO_DATA=1`。

手动执行迁移：

```powershell
cd backend
alembic upgrade head
```

> 本机未安装 Docker，Compose 文件已完成并通过 YAML/迁移校验，但未在本机实际启动。生产部署前请替换 `SECRET_KEY`、数据库密码和 MinIO 密钥。


## 移动端

React Native / Expo 工程在 `mobile/`，包含真实登录、首页、待办申报、客户列表、审批提示和我的。运行方式见 `mobile/README.md`。

## 文档索引

- [文档总览](docs/README.md)
- [产品需求与范围](docs/product/00-overview.md)
- [角色与权限](docs/product/01-personas-roles.md)
- [信息架构](docs/product/02-information-architecture.md)
- [模块规格](docs/product/03-module-specs.md)
- [字段字典](docs/product/04-field-dictionary.md)
- [状态机](docs/product/05-state-machines.md)
- [权限矩阵](docs/product/06-permission-matrix.md)
- [43 张截图追溯矩阵](docs/product/07-screenshot-traceability.md)
- [待确认清单](docs/product/08-open-questions.md)
- [系统上下文](docs/architecture/00-system-context.md)
- [领域模型](docs/architecture/01-domain-model.md)
- [数据模型](docs/architecture/02-data-model.md)
- [API 规范](docs/architecture/03-api-conventions.md)
- [会计核算引擎](docs/architecture/04-accounting-engine.md)
- [税务插件 SPI](docs/architecture/05-tax-plugin.md)
- [AI Agent](docs/architecture/06-ai-agent.md)
- [移动端](docs/architecture/07-mobile.md)
- [安全合规](docs/architecture/08-security-compliance.md)
- [部署与运维](docs/architecture/09-deployment-ops.md)
- [数据迁移](docs/architecture/10-data-migration.md)
- [三期路线图](docs/delivery/00-roadmap.md)
- [测试与验收](docs/delivery/01-test-acceptance.md)
- [风险登记](docs/delivery/02-risk-register.md)
- [已实现状态](docs/delivery/03-implementation-status.md)
- [原型操作指南](docs/prototype/00-demo-guide.md)
- [原型页面地图](docs/prototype/01-screen-map.md)

## 接口与数据契约

- [OpenAPI 3.1](artifacts/openapi.yaml)
- [DBML](artifacts/schema.dbml)
- [PostgreSQL DDL](artifacts/schema.sql)
- [权限矩阵 CSV](artifacts/permission-matrix.csv)
- [截图清单 CSV](artifacts/screenshot-inventory.csv)
- [税务插件 JSON Schema](artifacts/tax-plugin.schema.json)
- [AI 工具契约](artifacts/ai-tools.yaml)

## 原型截图

`artifacts/` 下包含登录、工作台、客户、发票、报税、凭证、移动端和 AI 工作台的截图，均由 Playwright 从可运行原型生成。

## 重要边界

- 外部税局、开票、支付、短信仍通过适配器隔离；AI 已真实接入 Ollama / DeepSeek。本地运行不会发起真实开票、申报或支付交易。界面不提供演示数据回退。
- 税局凭证采用租户级加密保险库；默认掩码、字段级权限和审计提示已落地。
- AI 只生成建议与草稿，开票/记账/申报/付款必须人工审批，高风险动作双人复核。
- 默认人民币、日历年、小企业会计准则优先；多币种、合并报表、完整库存成本、银行直连、电子签章不在首期。



