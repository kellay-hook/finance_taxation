# 财税云台原型

可点击的代理记账 SaaS 原型，使用 React + TypeScript + Vite + Tailwind。所有数据为 mock，不连接真实税局、开票、支付或 AI 模型。

## 运行

```bash
corepack yarn install
corepack yarn dev
# http://localhost:5173/login
```

> 本机 `npm` 与 Node 26 组合存在 npm 自身兼容问题，推荐使用 `corepack yarn`。

## 连接后端 API

默认地址：`http://127.0.0.1:8000/api/v1`。可在 `.env` 中覆盖：

```bash
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

登录页只调用 FastAPI；客户、合同、收费、发票、账套、凭证、申报、风险均从后端拉取。后端未启动时登录失败，不回退本地数据。

## 构建与测试

```bash
corepack yarn build
corepack yarn test:e2e
```

Playwright 配置会启动 `vite preview --port 4173`。如果 4173 已被占用，会复用现有服务。

## 本地示例账号

- 租户管理员：全量权限，可查看敏感字段。
- 主管/记账会计/报税会计：数据范围与字段级权限。
- 企业主：移动端视图。
- 平台运营：租户、套餐、账单。

## 核心流程

登录 → 工作台 → 客户 360 → 合同 → 收费 → 开票（AI 草稿/审批）→ 凭证（借贷平衡/过账）→ 报税（AI 预检/提交/回执）→ 风控 → 平台订阅 → 移动端 → AI 审批。

## 目录

```
src/
  components/    # AppShell、UI primitives、AI 助手、Toast
  data/mock.ts   # 种子数据
  pages/         # 全部页面
  navigation.ts  # 顶部/侧边导航
  store.ts       # 会话、数据、AI 消息、Toast
tests/           # Playwright e2e
```

## 边界

- 外部系统 mock；不发起真实交易。
- 统计数字部分为固定展示值，与 mock 明细可能不完全一致。
- 移动端为响应式 Web 预览；生产为 React Native/Expo。
- AI 回答为预设示例；生产接模型网关与 RAG。
