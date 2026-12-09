import { expect, test } from '@playwright/test'
import fs from 'node:fs'

const base = 'http://127.0.0.1:4173'

const rolePhones: Record<string, string> = {
  '租户管理员': '13630806810',
  '记账会计': '19333267718',
  '报税会计': '17731023188',
  '平台运营': '13900000001',
  '企业主': '13800000000',
}

async function login(page: import('@playwright/test').Page, role = '租户管理员') {
  await page.goto(`${base}/login`)
  await page.evaluate(() => localStorage.clear())
  await page.goto(`${base}/login`)
  await page.getByPlaceholder('请输入手机号').fill(rolePhones[role] || rolePhones['租户管理员'])
  await page.getByPlaceholder('请输入密码').fill('demo123456')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/(dashboard|platform|mobile)/)
  await page.waitForFunction(() => {
    const raw = localStorage.getItem('fintax-session')
    if (!raw) return false
    try { return JSON.parse(raw)?.state?.loggedIn === true } catch { return false }
  })
}

test('登录并进入工作台', async ({ page }) => {
  await login(page)
  await expect(page.getByText('早上好，白俊海')).toBeVisible()
  await expect(page.getByText('收入与客户增长')).toBeVisible()
})

test('新增客户并进入客户 360', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients`)
  await page.getByRole('button', { name: '新增客户' }).click()
  await page.getByPlaceholder('请输入企业名称').fill('邯郸云测试科技有限公司')
  await page.getByPlaceholder('请输入税号').fill(`91130402TEST${Date.now().toString().slice(-8)}`)
  await page.getByRole('button', { name: '保存并继续' }).click()
  await expect(page.getByText('客户已创建')).toBeVisible()
  await page.goto(`${base}/app/clients/c1`)
  await expect(page.getByText('河北恒锦科技有限公司').first()).toBeVisible()
  await page.getByRole('button', { name: '密码管理' }).click()
  await expect(page.getByText('截图里的敏感字段')).toHaveCount(0)
  await expect(page.getByText('敏感字段使用租户级加密保险库')).toBeVisible()
})

test('合同创建 -> 收费登记 -> 发票 AI 草稿', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/contracts`)
  await page.getByRole('button', { name: '新增合同' }).click()
  await page.getByRole('button', { name: '提交审核' }).click()
  await expect(page.getByText('合同草稿已创建')).toBeVisible()

  await page.goto(`${base}/app/fees`)
  await page.getByRole('button', { name: '登记收款' }).first().click()
  await expect(page.getByText('收款已登记')).toBeVisible()

  await page.goto(`${base}/app/invoices/issue`)
  await page.getByRole('button', { name: /AI 生成草稿/ }).click()
  await expect(page.getByText('AI 草稿已生成')).toBeVisible()
  await page.getByRole('button', { name: /提交开票审批/ }).click()
  await expect(page.getByText('开票草稿已提交审批')).toBeVisible()
})

test('凭证录入、借贷平衡与过账', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/bookkeeping/vouchers`)
  await page.getByRole('button', { name: '新增凭证' }).click()
  const dialog = page.getByRole('dialog')
  await expect(page.getByRole('heading', { name: '新增凭证' })).toBeVisible()
  await page.getByPlaceholder('摘要').first().fill('测试分录')
  await page.getByPlaceholder('会计科目，如 6602 管理费用-工资').first().fill('6602 管理费用')
  await page.getByPlaceholder('借方').first().fill('1000')
  await page.getByPlaceholder('摘要').nth(1).fill('测试分录')
  await page.getByPlaceholder('会计科目，如 6602 管理费用-工资').nth(1).fill('1002 银行存款')
  await page.getByPlaceholder('贷方').nth(1).fill('1000')
  await expect(page.getByText('借贷平衡').last()).toBeVisible()
  await page.getByRole('button', { name: '保存并提交审核' }).click()
  await expect(page.getByText('凭证已保存并提交审核')).toBeVisible()
})

test('智能申报：AI 预检 -> 人工确认 -> 回执', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/tax/overview`)
  await page.getByRole('button', { name: '智能申报' }).first().click()
  await expect(page.getByText('申报数据概览')).toBeVisible()
  await page.getByRole('button', { name: '运行 AI 预检' }).click()
  await expect(page.getByText('AI 预检通过')).toBeVisible()
  await page.getByRole('button', { name: '进入人工确认' }).click()
  await page.getByRole('button', { name: '确认申报' }).click()
  await expect(page.getByText('申报成功')).toBeVisible()
  await expect(page.getByText(/申报已提交/)).toBeVisible()
})

test('风险处置与关闭', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/risk`)
  await page.getByRole('button', { name: '处置' }).first().click()
  await expect(page.getByText('AI 处置建议')).toBeVisible()
  await page.getByRole('button', { name: '关闭风险' }).click()
  await expect(page.getByText('风险已关闭')).toBeVisible()
})

test('平台套餐订阅与支付', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/platform/plans`)
  await page.getByRole('button', { name: '立即升级' }).nth(1).click()
  await expect(page.getByText('确认订阅')).toBeVisible()
  await page.getByRole('button', { name: '确认支付' }).click()
  await expect(page.getByRole('dialog').getByText('订阅已开通')).toBeVisible()
  await page.getByRole('button', { name: '查看账单' }).click()
  await expect(page).toHaveURL(/platform\/billing/)
})

test('移动端企业主与员工视图切换', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/mobile`)
  await expect(page.getByText('你好，连保国')).toBeVisible()
  await page.getByRole('button', { name: '员工端' }).click()
  await expect(page.getByText('今天有 4 项待办')).toBeVisible()
  await page.getByRole('button', { name: '客户' }).click()
  await expect(page.getByText('邯郸松旗科技有限公司').first()).toBeVisible()
})

test('AI 助手问答与动作审批', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/ai`)
  await page.getByRole('button', { name: /打开悬浮助手/ }).click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('button', { name: '根据合同生成一张开票草稿' }).click()
  await expect(drawer.getByText('创建开票草稿').first()).toBeVisible()
  await drawer.getByRole('button', { name: '批准', exact: true }).first().click()
  await expect(page.getByText('动作已批准')).toBeVisible()
})

test('AI 模型设置可打开并展示本地与 DeepSeek', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/ai`)
  await expect(page.getByText('当前模型', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'AI 设置' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'AI 模型设置' })).toBeVisible()
  await expect(dialog.getByText('本地 Ollama').first()).toBeVisible()
  await expect(dialog.getByText('DeepSeek').first()).toBeVisible()
  await expect(dialog.locator('input[type=password]')).toBeVisible()
  await dialog.getByRole('button', { name: '使用本地 Ollama' }).click()
  await expect(dialog.locator('input').first()).toHaveValue('qwen2:7b-instruct')
  await dialog.getByRole('button', { name: '关闭' }).click()
})

test('凭证保险库、档案上传、合同审核走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients/c1`)
  await page.getByRole('button', { name: '密码管理' }).click()
  await page.getByRole('button', { name: '查看' }).first().click()
  await expect(page.getByText(/敏感字段查看已记录/)).toBeVisible()

  await page.goto(`${base}/app/archive`)
  await expect(page.getByText('营业执照（副本）.txt')).toBeVisible()
  await page.getByRole('button', { name: '上传资料' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'e2e-archive.txt', mimeType: 'text/plain', buffer: Buffer.from('hello archive') })
  await page.getByRole('button', { name: '开始上传' }).click()
  await expect(page.getByText(/档案已上传/)).toBeVisible()

  await page.goto(`${base}/app/contracts`)
  await page.getByRole('button', { name: '新增合同' }).click()
  await page.getByRole('button', { name: '提交审核' }).click()
  await expect(page.getByText(/合同草稿已创建/)).toBeVisible()
  await page.getByRole('button', { name: '审核通过' }).first().click()
  await expect(page.getByText(/合同已审核通过/)).toBeVisible()
})

test('固定资产折旧与工资凭证走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/bookkeeping/assets`)
  await expect(page.getByText('研发用服务器')).toBeVisible()
  await page.getByRole('button', { name: '计提本月折旧' }).click()
  await expect(page.getByText(/折旧凭证已生成/)).toBeVisible()

  await page.goto(`${base}/app/bookkeeping/payroll`)
  await expect(page.getByText('连保国')).toBeVisible()
  await page.getByRole('button', { name: '生成工资凭证' }).first().click()
  await expect(page.getByText(/工资凭证已生成/).first()).toBeVisible()

  await page.goto(`${base}/app/bookkeeping/reports`)
  await expect(page.getByText('借贷平衡')).toBeVisible()
  await page.getByRole('button', { name: '利润表' }).click()
  await expect(page.getByText(/数据来源：已过账凭证/)).toBeVisible()
})

test('平台运营：租户与用量走 API', async ({ page }) => {
  await login(page, '平台运营')
  await expect(page.getByRole('heading', { name: '租户管理' })).toBeVisible()
  await expect(page.getByText('邯郸市资峰企业管理')).toBeVisible()
  await page.goto(`${base}/app/platform/usage`)
  await expect(page.getByText('租户用量')).toBeVisible()
  await expect(page.getByText('云帆财税服务有限公司').first()).toBeVisible()
})

test('客户联系人与股东信息走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients/c1`)
  await page.getByRole('button', { name: '联系人' }).click()
  await expect(page.getByText('连保国').first()).toBeVisible()
  await page.getByRole('button', { name: '新增联系人' }).click()
  const contactDialog = page.getByRole('dialog')
  await contactDialog.locator('input').first().fill('测试联系人')
  await contactDialog.getByRole('button', { name: '保存' }).click()
  await expect(page.getByText('联系人已新增')).toBeVisible()

  await page.getByRole('button', { name: '股东信息' }).click()
  await expect(page.getByText('连保国').first()).toBeVisible()
  await page.getByRole('button', { name: '新增股东' }).click()
  const shareholderDialog = page.getByRole('dialog')
  await shareholderDialog.locator('input').first().fill('测试股东')
  await shareholderDialog.getByRole('button', { name: '保存' }).click()
  await expect(page.getByText('股东已新增')).toBeVisible()
})

test('组织成员与 CRM 线索/跟进走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/org/members`)
  await expect(page.getByText('白俊海').first()).toBeVisible()
  await page.getByRole('button', { name: '邀请新成员' }).click()
  const memberDialog = page.getByRole('dialog')
  await memberDialog.locator('input').nth(0).fill('测试成员')
  await memberDialog.locator('input').nth(1).fill('13900005555')
  await memberDialog.getByRole('button', { name: '创建成员' }).click()
  await expect(page.getByText('成员已创建').first()).toBeVisible()

  await page.goto(`${base}/app/crm/leads`)
  await expect(page.getByText('邯郸新锐机械有限公司').first()).toBeVisible()
  await page.getByRole('button', { name: '新增线索' }).click()
  const leadDialog = page.getByRole('dialog')
  await leadDialog.locator('input').first().fill('测试新线索')
  await leadDialog.getByRole('button', { name: '保存' }).click()
  await expect(page.getByText('线索已创建').first()).toBeVisible()

  await page.goto(`${base}/app/crm/follow-ups`)
  await page.locator('select').first().selectOption({ index: 1 })
  await page.getByPlaceholder('记录沟通要点、客户诉求和下一步动作…').fill('测试跟进记录')
  await page.getByRole('button', { name: '保存跟进' }).click()
  await expect(page.getByText('跟进记录已保存').first()).toBeVisible()
})

test('进项批量勾选与合同续签走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/invoices/input`)
  await page.locator('tbody input[type=checkbox]').first().check()
  await page.getByRole('button', { name: /批量勾选/ }).click()
  await expect(page.getByText('批量勾选成功')).toBeVisible()

  await page.goto(`${base}/app/contracts/renewals`)
  await page.getByRole('button', { name: '发起续签' }).first().click()
  await expect(page.getByRole('heading', { name: '发起续签' })).toBeVisible()
  await page.getByRole('button', { name: '创建续签合同' }).click()
  await expect(page.getByText('续签合同已创建')).toBeVisible()
})

test('档案版本上传与列表走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/archive`)
  await page.getByRole('button', { name: '版本' }).first().click()
  await expect(page.getByText(/版本/).first()).toBeVisible()
  await page.locator('#archive-version-file').setInputFiles({ name: 'archive-v2.txt', mimeType: 'text/plain', buffer: Buffer.from('version two') })
  await page.getByRole('button', { name: '上传新版本' }).click()
  await expect(page.getByText('新版本已上传')).toBeVisible()
  await expect(page.getByText(/v2 ·/).first()).toBeVisible()
})

test('平台账单支付与支付对账走 API', async ({ page }) => {
  await login(page, '平台运营')
  await page.goto(`${base}/app/platform/billing`)
  await expect(page.getByRole('heading', { name: '订阅账单' })).toBeVisible()
  await page.getByRole('button', { name: '去支付' }).first().click()
  await expect(page.getByText('账单已支付').first()).toBeVisible()
  await page.goto(`${base}/app/platform/payments`)
  await expect(page.getByRole('heading', { name: '支付对账' })).toBeVisible()
  await expect(page.getByText(/PAY-/).first()).toBeVisible()
})

test('全部导航路由可达且无 404 / 前端运行错误', async ({ page }) => {
  await login(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror @ ${page.url()}: ${error.message}`))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`console @ ${page.url()}: ${message.text()}`) })
  const source = fs.readFileSync(new URL('../src/navigation.ts', import.meta.url), 'utf8')
  const routes = [...new Set([...source.matchAll(/path:\s*'([^']+)'/g)].map((match) => match[1]).filter((path) => path.startsWith('/app')))]
  expect(routes.length).toBeGreaterThan(50)
  for (const route of routes) {
    await page.goto(`${base}${route}`)
    await expect(page.getByText('页面不存在')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('忘记密码：页面内重置本地管理员', async ({ page }) => {
  await page.goto(`${base}/login`)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  const resetEntry = page.getByRole('button', { name: '无法登录？重置本地管理员' })
  if (await resetEntry.count()) await resetEntry.click()
  await page.getByPlaceholder('管理员手机号').fill('13630806810')
  await page.getByPlaceholder('新密码（至少6位）').fill('demo123456')
  await page.getByRole('button', { name: '重置并登录' }).click()
  await expect(page).toHaveURL(/\/app\/dashboard/)
  await expect(page.getByText('早上好，白俊海')).toBeVisible()
})

test('本地管理员一键进入', async ({ page }) => {
  await page.goto(`${base}/login`)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: '一键进入本地管理员' }).click()
  await expect(page).toHaveURL(/\/app\/dashboard/)
  await expect(page.getByText('早上好，白俊海')).toBeVisible()
})

test('记账：批量建账与批量结账', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/bookkeeping`)
  await page.getByRole('button', { name: '批量建账' }).click()
  await expect(page.getByText(/批量建账完成/)).toBeVisible()
  await page.getByRole('button', { name: '批量结账' }).click()
  await expect(page.getByText(/批量结账完成/)).toBeVisible()
})

test('设置保存持久化', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/settings`)
  await page.getByRole('button', { name: '保存设置' }).click()
  await expect(page.getByText('设置已保存')).toBeVisible()
})


test('安全设置显示真实登录会话', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/org/security`)
  await expect(page.getByRole('heading', { name: '安全设置' })).toBeVisible()
  await expect(page.getByText('登录设备与会话')).toBeVisible()
  await expect(page.getByText('当前设备', { exact: true })).toBeVisible()
  await expect(page.getByText('修改登录密码')).toBeVisible()
})


test('客户流失审核、外勤派工与理票登记走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients/churn-review`)
  await expect(page.getByRole('heading', { name: '流失审核' })).toBeVisible()
  await page.getByRole('button', { name: /服务中/ }).first().click()
  await page.getByRole('button', { name: '发起流失审核' }).first().click()
  await expect(page.getByText('已发起流失审核')).toBeVisible()
  await page.getByRole('button', { name: /待审核/ }).first().click()
  await page.getByRole('button', { name: '恢复服务' }).first().click()
  await expect(page.getByText('已恢复服务')).toBeVisible()

  await page.goto(`${base}/app/crm/field-work`)
  await page.getByRole('button', { name: '新增派工' }).click()
  await page.getByPlaceholder('如：工程发票资料交接').fill('测试外勤资料交接')
  await page.getByRole('button', { name: '创建派工' }).click()
  await expect(page.getByText('外勤派工已创建')).toBeVisible()
  await page.getByRole('button', { name: '推进 20%' }).first().click()
  await expect(page.getByText(/进度已推进|派工已完成/)).toBeVisible()

  await page.goto(`${base}/app/crm/doc-intake`)
  await page.getByRole('button', { name: '新增交票' }).click()
  const intakeDialog = page.getByRole('dialog')
  await intakeDialog.locator('input[type=number]').fill('36')
  await intakeDialog.getByRole('button', { name: '登记批次' }).click()
  await expect(page.getByText('交票批次已登记')).toBeVisible()
  await page.getByRole('button', { name: '完成理票' }).first().click()
  await expect(page.getByText('已完成理票')).toBeVisible()
})

test('合同派工、收费核销与风险扫描走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/contracts/dispatch`)
  await page.getByRole('button', { name: '新增工单' }).click()
  await page.getByPlaceholder('如：年度汇算资料收集').fill('测试合同工单')
  await page.getByRole('button', { name: '创建工单' }).click()
  await expect(page.getByText('合同工单已创建')).toBeVisible()

  await page.goto(`${base}/app/fees/review`)
  await page.getByRole('button', { name: '核销', exact: true }).first().click()
  await expect(page.getByText('应收已核销')).toBeVisible()

  await page.goto(`${base}/app/risk`)
  await page.getByRole('button', { name: '运行全量扫描' }).click()
  await expect(page.getByText('风险扫描完成')).toBeVisible()
})

test('汇算清缴/工商年报任务生成与提交', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/tax/annual`)
  await expect(page.getByRole('heading', { name: '企业汇算清缴' })).toBeVisible()
  await page.getByRole('button', { name: '生成年度任务' }).click()
  await expect(page.getByText('年度任务已生成')).toBeVisible()
  await page.getByRole('button', { name: '提交', exact: true }).first().click()
  await expect(page.getByText('已提交', { exact: true })).toBeVisible()

  await page.goto(`${base}/app/tax/business-report`)
  await expect(page.getByRole('heading', { name: '工商年报' })).toBeVisible()
  await page.getByRole('button', { name: '生成年度任务' }).click()
  await expect(page.getByText('年度任务已生成')).toBeVisible()
})

test('档案到期提醒与风险规则保存', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/archive/expiring`)
  await expect(page.getByRole('heading', { name: '到期提醒' })).toBeVisible()
  await page.goto(`${base}/app/risk/rules`)
  await expect(page.getByRole('heading', { name: '规则配置' })).toBeVisible()
  await page.getByRole('button', { name: '保存规则' }).click()
  await expect(page.getByText('风险规则已保存')).toBeVisible()
})


test('旧账迁移、开票设置与记账设置走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/bookkeeping/migration`)
  await page.getByRole('button', { name: '新建迁移任务' }).click()
  const migrationDialog = page.getByRole('dialog')
  await migrationDialog.getByPlaceholder('如：恒锦_期初余额_2026.xlsx').fill('e2e-migration.xlsx')
  await migrationDialog.getByRole('button', { name: '上传并校验' }).click()
  await expect(page.getByText('迁移校验通过')).toBeVisible()
  await page.getByRole('button', { name: '正式导入' }).first().click()
  await expect(page.getByText('迁移已正式导入')).toBeVisible()

  await page.goto(`${base}/app/invoices/settings`)
  await page.getByRole('button', { name: '保存设置' }).click()
  await expect(page.getByText('设置已保存')).toBeVisible()

  await page.goto(`${base}/app/bookkeeping/settings`)
  await page.getByRole('button', { name: '保存设置' }).click()
  await expect(page.getByText('设置已保存')).toBeVisible()
})


test('移动端开通与经营分析走 API', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/org/mobile`)
  await expect(page.getByRole('heading', { name: '移动端开通' })).toBeVisible()
  await page.getByRole('button', { name: '开通', exact: true }).first().click()
  await expect(page.getByText('已开通移动端')).toBeVisible()

  await page.goto(`${base}/app/dashboard/analytics`)
  await expect(page.getByRole('heading', { name: '经营分析' })).toBeVisible()
  await expect(page.getByText('年度含税收入')).toBeVisible()
  await expect(page.getByRole('heading', { name: '团队绩效' })).toBeVisible()
})


test('客户批量导入与更多操作可用', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients`)
  await page.getByRole('button', { name: '批量导入' }).click()
  await page.locator('input[type=file][accept=".csv,text/csv"]').setInputFiles({
    name: 'clients.csv', mimeType: 'text/csv',
    buffer: Buffer.from('企业名称,税号,纳税人类型,行业,地区,联系人,电话\nE2E导入客户有限公司,91130402E2EIMPORT01,小规模纳税人,批发零售,邯郸市·丛台区,测试联系人,13800001111'),
  })
  await expect(page.getByText('批量导入完成')).toBeVisible()
  await page.getByRole('button', { name: '更多操作' }).first().click()
  await expect(page.getByRole('heading', { name: '客户操作' })).toBeVisible()
  await page.getByRole('button', { name: '关闭' }).click()
})


test('客户登录配置新增与删除', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients/c1`)
  await page.getByRole('button', { name: '密码管理' }).click()
  await page.getByRole('button', { name: '新增登录配置' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('请输入登录账号').fill('e2e-credential-account')
  await dialog.getByPlaceholder('请输入登录密码').fill('e2e-credential-password')
  await dialog.getByRole('button', { name: '保存' }).click()
  await expect(page.getByText('登录配置已新增')).toBeVisible()
  await page.getByRole('button', { name: '删除' }).last().click()
  await expect(page.getByText('登录配置已删除')).toBeVisible()
})


test('客户服务档案可编辑并计算完整度', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients/c1`)
  await page.getByRole('button', { name: '服务档案', exact: true }).click()
  await expect(page.getByRole('heading', { name: '服务档案完整度' })).toBeVisible()
  const firstInput = page.locator('input[placeholder="请输入"]').first()
  await firstInput.fill('E2E 测试行业')
  await page.getByRole('button', { name: '保存服务档案' }).click()
  await expect(page.getByText('服务档案已保存')).toBeVisible()
})


test('合同详情与发票详情完整页面', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/contracts`)
  await page.getByRole('button', { name: '详情' }).first().click()
  await expect(page.getByText('合同信息')).toBeVisible()
  await expect(page.getByRole('button', { name: '审核通过并生成应收' })).toBeVisible()
  await page.goto(`${base}/app/invoices/manage`)
  await page.getByRole('button', { name: '详情' }).first().click()
  await expect(page.getByText('发票信息')).toBeVisible()
  await expect(page.getByRole('button', { name: '批准并开具' })).toBeVisible()
})

test('客户工商银行信息可编辑保存', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/clients/c1`)
  await page.getByRole('button', { name: '基本信息', exact: true }).click()
  await page.getByRole('button', { name: '保存工商/银行信息' }).click()
  await expect(page.getByText('工商/银行信息已保存')).toBeVisible()
})

test('自定义角色创建与删除', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/org/roles`)
  await page.getByRole('button', { name: '新建自定义角色' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('如：外勤会计').fill('E2E 外勤角色')
  await dialog.getByText('客户查看/编辑').click()
  await dialog.getByRole('button', { name: '保存' }).click()
  await expect(page.getByText('自定义角色已创建')).toBeVisible()
  await page.getByRole('button', { name: '删除' }).last().click()
  await expect(page.getByText('角色已删除')).toBeVisible()
})

test('库存成本与银行流水可用', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/bookkeeping/inventory`)
  await page.getByRole('button', { name: '新增存货' }).click()
  const itemDialog = page.getByRole('dialog')
  await itemDialog.locator('input').first().fill('E2E 测试存货')
  await itemDialog.getByRole('button', { name: '保存' }).click()
  await expect(page.getByText('存货档案已创建')).toBeVisible()
  await page.getByRole('button', { name: '入库' }).first().click()
  await page.getByRole('button', { name: '登记' }).click()
  await expect(page.getByText('入库已登记')).toBeVisible()

  await page.goto(`${base}/app/bookkeeping/bank`)
  await page.getByRole('button', { name: '导入流水' }).click()
  await page.getByRole('button', { name: '导入并保存' }).click()
  await expect(page.getByText('银行流水已导入')).toBeVisible()
  await page.getByRole('button', { name: '自动匹配' }).first().click()
  await expect(page.getByText('银行流水已匹配')).toBeVisible()
})

test('档案 OCR 识别', async ({ page }) => {
  await login(page)
  await page.goto(`${base}/app/archive`)
  await page.getByRole('button', { name: 'OCR 识别' }).click()
  await page.locator('input[type=file][accept=".pdf,.png,.jpg,.jpeg,.txt"]').setInputFiles({ name: 'ocr.txt', mimeType: 'text/plain', buffer: Buffer.from('E2E OCR 文本') })
  await expect(page.getByText('OCR 识别完成')).toBeVisible()
  await expect(page.getByText('E2E OCR 文本')).toBeVisible()
})
