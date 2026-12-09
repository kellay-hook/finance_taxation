# 文档总览

本目录按“产品 → 架构 → 交付 → 原型”组织，目标是把 43 张截图转成可开发、可验收、可迭代的工程输入。

## 阅读顺序

1. 产品与范围：`product/00-overview.md`
2. 角色与权限：`product/01-personas-roles.md`、`product/06-permission-matrix.md`
3. 页面与模块：`product/02-information-architecture.md`、`product/03-module-specs.md`
4. 字段、状态与追溯：`product/04-field-dictionary.md`、`product/05-state-machines.md`、`product/07-screenshot-traceability.md`
5. 架构与接口：`architecture/` 下各分册
6. 交付与验收：`delivery/`；已实现状态见 `delivery/03-implementation-status.md`
7. 原型：`prototype/`

## 文档约定

- 产品与业务描述使用中文；代码标识、表名、API 字段使用英文。
- 金额使用 `decimal(18,4)`，展示保留 2 位小数；税率使用小数或基点，禁止浮点累计。
- 时间统一存 UTC，展示 Asia/Shanghai；业务日期使用 `date`。
- 所有业务表包含 `tenant_id`；所有写操作包含 `created_by`、`updated_by`、`created_at`、`updated_at`。
- 外部系统统一通过 Adapter/SPI 接入；禁止在业务代码中硬编码省份税局逻辑。
- 所有 AI 写操作必须生成 `AIAction`，进入审批与审计链。

## 当前状态

- 43 张截图全部登记在追溯矩阵中。
- 原型覆盖全部模块入口，核心流程可点击。
- 文档中标注为“待确认”的事项不阻塞一期开发，见 `product/08-open-questions.md`。
