# 税务规则插件 SPI

## 1. 目标

把“省份差异、税种差异、申报表版本、税局适配器”从核心业务中隔离出来，支持多省滚动接入。

## 2. SPI 组成

| 接口 | 职责 |
|---|---|
| `TaxRulePack` | 税区、税种、税率、申报表 Schema、日历、校验规则、口径版本 |
| `TaxCalculator` | 从账务/发票/工资数据计算税额与申报表 |
| `TaxFormRenderer` | 申报表字段、校验、只读/可编辑规则 |
| `ETaxAdapter` | 登录、取数、提交、回执、失败原因、验证码 |
| `TaxCredentialProvider` | 凭证类型、登录方式、二次验证要求 |
| `TaxArchiveBuilder` | 申报表、回执、截图、完税凭证归档 |

## 3. 规则包结构

```json
{
  "code": "hebei-2026.12",
  "province": "130000",
  "effective_from": "2026-01-01",
  "tax_types": ["vat_general", "vat_small", "cit", "iit", "social", "stamp", "property", "land"],
  "forms": [{"code": "vat_general_2026", "schema_version": "2026.1"}],
  "calendar": [{"tax_type": "vat_general", "frequency": "monthly", "due_day": 15}],
  "validators": ["balance_check", "invoice_match", "tax_burden_range"],
  "adapter": "hebei-etax-v1"
}
```

完整 JSON Schema 见 `artifacts/tax-plugin.schema.json`。

## 4. 申报状态机

`未申报 → 待确认 → 申报中 → 已申报 → 已扣款`；失败为 `申报失败`，可重试。

- 取数：从账套、发票、工资、前期申报取数。
- 预检：表单校验、逻辑校验、税负率、发票匹配、凭证完整性。
- 人工确认：展示关键数字与差异；高风险需双人。
- 提交：调用 `ETaxAdapter`；保存请求/响应/截图/回执。
- 失败：分类（凭证过期、验证码、表单校验、网络、税局维护），进入重试或人工。
- 归档：回执与申报表进入云档案。

## 5. 多省策略

- 河北为参考实现，附通用省份模板。
- 规则包独立版本；租户/客户可绑定不同税区。
- 税区切换需迁移校验，不自动改历史申报。
- 新省份上线清单：法规核对 → 表单 Schema → 计算规则 → 适配器 → 沙箱 → 试点 → 灰度。

## 6. 凭证与安全

- 税局账号/密码使用租户级信封加密；短信验证码一次性。
- 适配器只能读取授权客户数据；禁止跨租户。
- 登录状态、凭证到期、验证码失败进入风控事件。
- 所有外部调用记录 `external_task`，支持重放与对账。

## 7. 失败模式

- 税局维护/网络超时：指数退避，最多 3 次，之后转人工。
- 回执丢失：按请求号查询；无法查询则标记“待人工核实”，不重复提交。
- 表单版本过期：拒绝提交，提示升级规则包。
- 多省口径冲突：以客户绑定税区为准，AI 回答必须引用规则包版本。
