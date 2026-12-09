import pytest
from fastapi.testclient import TestClient

def test_health(client: TestClient):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_login_rejects_bad_password(client: TestClient):
    response = client.post("/api/v1/auth/login", json={"phone": "13630806810", "password": "wrong"})
    assert response.status_code == 401

def test_login_and_me(client: TestClient):
    response = client.post("/api/v1/auth/login", json={"phone": "13630806810", "password": "demo123456"})
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["role"] == "tenant_admin"
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {body['accessToken']}"})
    assert me.status_code == 200

def test_cross_tenant_is_forbidden(client: TestClient, headers: dict):
    response = client.get("/api/v1/clients", headers={**headers, "X-Tenant-Id": "t2"})
    assert response.status_code == 403

def test_client_crud_and_360(client: TestClient, headers: dict):
    response = client.post("/api/v1/clients", headers=headers, json={
        "name": "邯郸云测试科技有限公司", "taxNo": "91130402TEST000001",
        "taxpayerType": "小规模纳税人", "industry": "信息技术", "region": "邯郸市·丛台区",
        "contact": "测试联系人", "phone": "13900000000",
    })
    assert response.status_code == 201, response.text
    client_id = response.json()["id"]
    detail = client.get(f"/api/v1/clients/{client_id}", headers=headers)
    assert detail.status_code == 200
    view = client.get(f"/api/v1/clients/{client_id}/360", headers=headers)
    assert view.status_code == 200
    assert view.json()["client"]["name"] == "邯郸云测试科技有限公司"

def test_contract_activation_creates_receivable(client: TestClient, headers: dict):
    created = client.post("/api/v1/contracts", headers=headers, json={
        "clientId": "c1", "service": "代理记账 + 汇算清缴", "amount": 36000,
        "startDate": "2027-01-01", "endDate": "2027-12-31", "owner": "张敏",
    })
    assert created.status_code == 201, created.text
    contract_id = created.json()["id"]
    activated = client.post(f"/api/v1/contracts/{contract_id}/activate", headers=headers)
    assert activated.status_code == 200
    assert activated.json()["status"] == "执行中"

def test_receipt_is_idempotent(client: TestClient, headers: dict):
    payload = {"amount": 100, "channel": "微信支付", "idempotencyKey": "test-receipt-001"}
    first = client.post("/api/v1/receivables/r2/receipts", headers=headers, json=payload)
    assert first.status_code == 201, first.text
    second = client.post("/api/v1/receivables/r2/receipts", headers=headers, json=payload)
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]

def test_invoice_flow(client: TestClient, headers: dict):
    created = client.post("/api/v1/invoices", headers=headers, json={
        "clientId": "c1", "direction": "销项", "type": "数电专票", "amount": 10000, "tax": 566.04,
    })
    assert created.status_code == 201, created.text
    invoice_id = created.json()["id"]
    submitted = client.post(f"/api/v1/invoices/{invoice_id}/submit", headers=headers)
    assert submitted.status_code == 200
    assert submitted.json()["status"] == "待审批"
    approved = client.post(f"/api/v1/invoices/{invoice_id}/approve", headers=headers)
    assert approved.status_code == 200
    assert approved.json()["status"] == "已开具"
    red = client.post(f"/api/v1/invoices/{invoice_id}/red-flush", headers=headers)
    assert red.status_code == 200
    assert red.json()["status"] == "已红冲"

def test_voucher_balance_and_posting(client: TestClient, headers: dict):
    bad = client.post("/api/v1/account-sets/as1/vouchers", headers=headers, json={
        "summary": "不平衡凭证",
        "lines": [{"account": "6602 管理费用", "debit": 100, "credit": 0}, {"account": "1002 银行存款", "debit": 0, "credit": 90}],
    })
    assert bad.status_code == 422
    created = client.post("/api/v1/account-sets/as1/vouchers", headers=headers, json={
        "summary": "测试平衡凭证",
        "lines": [{"account": "6602 管理费用", "summary": "测试", "debit": 100, "credit": 0}, {"account": "1002 银行存款", "summary": "测试", "debit": 0, "credit": 100}],
    })
    assert created.status_code == 201, created.text
    voucher_id = created.json()["id"]
    reviewed = client.post(f"/api/v1/vouchers/{voucher_id}/review", headers=headers)
    assert reviewed.status_code == 200, reviewed.text
    posted = client.post(f"/api/v1/vouchers/{voucher_id}/post", headers=headers)
    assert posted.status_code == 200
    assert posted.json()["status"] == "已过账"

def test_account_set_lifecycle_and_voucher_reversal(client: TestClient, headers: dict):
    created = client.post('/api/v1/account-sets', headers=headers, json={'clientId': 'c5', 'period': '2026-12', 'standard': '小企业会计准则', 'accountant': '张敏'})
    assert created.status_code == 201, created.text
    account_set = created.json()
    assert account_set['clientId'] == 'c5'
    assert account_set['status'] == '进行中'

    voucher = client.post(f"/api/v1/account-sets/{account_set['id']}/vouchers", headers=headers, json={
        'summary': '测试结账前凭证', 'lines': [
            {'account': '6602 管理费用', 'summary': '测试', 'debit': 100, 'credit': 0},
            {'account': '1002 银行存款', 'summary': '测试', 'debit': 0, 'credit': 100},
        ]
    })
    assert voucher.status_code == 201, voucher.text
    vid = voucher.json()['id']
    blocked = client.post(f"/api/v1/account-sets/{account_set['id']}/close", headers=headers)
    assert blocked.status_code == 409

    assert client.post(f'/api/v1/vouchers/{vid}/review', headers=headers).status_code == 200
    assert client.post(f'/api/v1/vouchers/{vid}/post', headers=headers).status_code == 200
    closed = client.post(f"/api/v1/account-sets/{account_set['id']}/close", headers=headers)
    assert closed.status_code == 200, closed.text
    assert closed.json()['status'] == '已结账'

    blocked_voucher = client.post(f"/api/v1/account-sets/{account_set['id']}/vouchers", headers=headers, json={
        'summary': '结账后新增', 'lines': [
            {'account': '6602 管理费用', 'summary': '测试', 'debit': 1, 'credit': 0},
            {'account': '1002 银行存款', 'summary': '测试', 'debit': 0, 'credit': 1},
        ]
    })
    assert blocked_voucher.status_code == 409

    reversed_voucher = client.post('/api/v1/vouchers/v1/reverse', headers=headers)
    assert reversed_voucher.status_code == 201, reversed_voucher.text
    reversed_body = reversed_voucher.json()
    assert reversed_body['status'] == '已过账'
    assert '红冲' in reversed_body['summary']
    vouchers = client.get('/api/v1/vouchers', headers=headers)
    assert any(item['id'] == 'v1' and item['status'] == '已红冲' for item in vouchers.json())


def test_tax_precheck_and_submit(client: TestClient, headers: dict):
    precheck = client.post("/api/v1/tax/filings/f1/precheck", headers=headers)
    assert precheck.status_code == 200
    assert precheck.json()["passed"] is True
    submitted = client.post("/api/v1/tax/filings/f1/submit", headers=headers)
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["status"] == "已申报"
    assert submitted.json()["receiptNo"]

def test_risk_handling(client: TestClient, headers: dict):
    response = client.post("/api/v1/risks/rk1/handle", headers=headers, json={"status": "已关闭", "note": "已核查"})
    assert response.status_code == 200
    assert response.json()["status"] == "已关闭"

def test_platform_subscription_and_payment(client: TestClient, headers: dict):
    plans = client.get("/api/v1/platform/plans", headers=headers)
    assert plans.status_code == 200
    assert len(plans.json()) >= 4
    subscription = client.post("/api/v1/platform/subscriptions", headers=headers, json={"planId": "p3", "cycle": "month"})
    assert subscription.status_code == 201, subscription.text
    bills = client.get("/api/v1/platform/bills", headers=headers)
    assert bills.status_code == 200
    pending = [bill for bill in bills.json() if bill["status"] == "待支付"]
    assert pending
    paid = client.post(f"/api/v1/platform/bills/{pending[0]['id']}/pay?channel=支付宝", headers=headers)
    assert paid.status_code == 201, paid.text
    assert paid.json()["status"] == "成功"


def test_credentials_masked_and_reveal_permissions(client: TestClient, headers: dict):
    listed = client.get("/api/v1/clients/c1/credentials", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) >= 3
    assert "****" in listed.json()[0]["accountMasked"]
    revealed = client.post("/api/v1/credentials/cr1/reveal", headers=headers)
    assert revealed.status_code == 200
    assert revealed.json()["password"]

    accountant = client.post("/api/v1/auth/login", json={"phone": "19333267718", "password": "demo123456"})
    assert accountant.status_code == 200
    accountant_headers = {"Authorization": f"Bearer {accountant.json()['accessToken']}", "X-Tenant-Id": "t1"}
    denied = client.post("/api/v1/credentials/cr1/reveal", headers=accountant_headers)
    assert denied.status_code == 403

def test_archive_upload_download_and_delete(client: TestClient, headers: dict):
    listed = client.get("/api/v1/archives", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) >= 3
    uploaded = client.post(
        "/api/v1/archives/upload",
        headers=headers,
        files={"file": ("demo-archive.txt", b"hello archive", "text/plain")},
        data={"client_id": "c1", "category": "税务", "expiry": "2027-12-31"},
    )
    assert uploaded.status_code == 201, uploaded.text
    document = uploaded.json()
    assert document["name"] == "demo-archive.txt"
    downloaded = client.get(f"/api/v1/archives/{document['id']}/download", headers=headers)
    assert downloaded.status_code == 200
    assert downloaded.content == b"hello archive"
    deleted = client.delete(f"/api/v1/archives/{document['id']}", headers=headers)
    assert deleted.status_code == 200

def test_ai_action_create_and_decide(client: TestClient, headers: dict):
    created = client.post("/api/v1/ai/actions", headers=headers, json={
        "toolCode": "invoice.draft",
        "riskLevel": "中",
        "input": {"clientId": "c1"},
        "proposal": {"title": "创建开票草稿", "detail": "代理记账服务 6%"},
    })
    assert created.status_code == 201, created.text
    action_id = created.json()["id"]
    listed = client.get("/api/v1/ai/actions", headers=headers)
    assert listed.status_code == 200
    assert any(item["id"] == action_id for item in listed.json())
    decided = client.post(f"/api/v1/ai/actions/{action_id}/decide", headers=headers, json={"decision": "approve", "note": "演示审批"})
    assert decided.status_code == 200
    assert decided.json()["status"] == "已批准"
    assert decided.json()["approvedBy"]


def test_fixed_assets_and_depreciation(client: TestClient, headers: dict):
    listed = client.get("/api/v1/fixed-assets?client_id=c1", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) >= 4
    result = client.post("/api/v1/fixed-assets/depreciate", headers=headers, json={"clientId": "c1", "period": "2026-11"})
    assert result.status_code == 201, result.text
    body = result.json()
    assert body["amount"] > 0
    assert body["assetCount"] >= 4
    assert body["voucherId"]

def test_dashboard_summary_and_trend(client: TestClient, headers: dict):
    summary = client.get('/api/v1/dashboard/summary', headers=headers)
    assert summary.status_code == 200
    body = summary.json()
    assert body['serviceClients'] >= 8
    assert body['pendingFilings'] >= 1
    assert body['outstanding'] >= 0
    trend = client.get('/api/v1/dashboard/trend', headers=headers)
    assert trend.status_code == 200
    points = trend.json()
    assert len(points) == 12
    assert all({'month', 'revenue', 'collection'} <= set(point) for point in points)


def test_fixed_asset_create_and_dispose(client: TestClient, headers: dict):
    created = client.post('/api/v1/fixed-assets', headers=headers, json={
        'clientId': 'c1', 'category': '电子设备', 'name': '测试资产',
        'originalValue': 12000, 'salvageRate': 0.05, 'usefulMonths': 24, 'startDate': '2026-12-01',
    })
    assert created.status_code == 201, created.text
    asset = created.json()
    assert asset['monthlyDep'] > 0
    assert asset['status'] == '使用中'
    disposed = client.post(f"/api/v1/fixed-assets/{asset['id']}/dispose", headers=headers, json={
        'disposalDate': '2026-12-05', 'proceeds': 9000, 'reason': '测试处置',
    })
    assert disposed.status_code == 201, disposed.text
    result = disposed.json()
    assert result['disposalVoucherId']
    assert result['netBookValue'] == 12000
    assert result['gainLoss'] == -3000
    listed = client.get('/api/v1/fixed-assets?client_id=c1', headers=headers)
    assert any(item['id'] == asset['id'] and item['status'] == '已处置' for item in listed.json())


def test_payroll_calculate_and_post(client: TestClient, headers: dict):
    listed = client.get("/api/v1/payroll-runs", headers=headers)
    assert listed.status_code == 200
    assert any(run["id"] == "pay1" for run in listed.json())
    posted = client.post("/api/v1/payroll-runs/pay1/post", headers=headers)
    assert posted.status_code == 200, posted.text
    assert posted.json()["status"] == "已生成凭证"
    calculated = client.post("/api/v1/payroll-runs/calculate", headers=headers, json={"clientId": "c1", "period": "2026-12"})
    assert calculated.status_code == 201, calculated.text
    body = calculated.json()
    assert body["grossTotal"] > 0
    assert len(body["items"]) == 4
    assert body["netTotal"] == body["grossTotal"] - body["socialTotal"] - body["taxTotal"]

def test_reports_from_posted_vouchers(client: TestClient, headers: dict):
    trial = client.get("/api/v1/account-sets/as1/reports/trial-balance", headers=headers)
    assert trial.status_code == 200
    body = trial.json()
    assert body["rows"]
    assert body["balanced"] is True
    income = client.get("/api/v1/account-sets/as1/reports/income-statement", headers=headers)
    assert income.status_code == 200
    statement = income.json()
    assert statement["revenue"] >= 0
    assert statement["profit"] == statement["revenue"] - statement["expense"]


    balance = client.get('/api/v1/account-sets/as1/reports/balance-sheet', headers=headers)
    assert balance.status_code == 200
    balance_body = balance.json()
    assert balance_body['assets'] >= 0
    assert balance_body['rows']
    cash = client.get('/api/v1/account-sets/as1/reports/cash-flow', headers=headers)
    assert cash.status_code == 200
    assert cash.json()['net'] == pytest.approx(cash.json()['operating'] + cash.json()['investing'] + cash.json()['financing'])


def test_platform_tenants_and_usage(client: TestClient):
    platform = client.post("/api/v1/auth/login", json={"phone": "13900000001", "password": "demo123456"})
    assert platform.status_code == 200
    headers = {"Authorization": f"Bearer {platform.json()['accessToken']}"}
    tenants = client.get("/api/v1/platform/tenants", headers=headers)
    assert tenants.status_code == 200, tenants.text
    assert len(tenants.json()) >= 4
    usage = client.get("/api/v1/platform/usage", headers=headers)
    assert usage.status_code == 200
    assert usage.json()
    created = client.post("/api/v1/platform/tenants", headers=headers, json={
        "name": "测试新机构", "taxNo": "91130402PLATFORM001", "plan": "基础版",
        "ownerName": "测试管理员", "ownerPhone": "13900000099", "password": "demo123456",
    })
    assert created.status_code == 201, created.text
    tenant_id = created.json()["id"]
    suspended = client.post(f"/api/v1/platform/tenants/{tenant_id}/status", headers=headers, json={"status": "suspended"})
    assert suspended.status_code == 200
    assert suspended.json()["status"] == "suspended"

def test_tenant_admin_cannot_access_platform_admin(client: TestClient, headers: dict):
    response = client.get("/api/v1/platform/tenants", headers=headers)
    assert response.status_code == 403


def test_contacts_crud(client: TestClient, headers: dict):
    listed = client.get("/api/v1/clients/c1/contacts", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) >= 2
    created = client.post("/api/v1/clients/c1/contacts", headers=headers, json={
        "name": "测试联系人", "phone": "13900001111", "title": "财务", "email": "test@example.com", "isDefault": False,
    })
    assert created.status_code == 201, created.text
    contact_id = created.json()["id"]
    updated = client.patch(f"/api/v1/client-contacts/{contact_id}", headers=headers, json={"title": "财务负责人"})
    assert updated.status_code == 200
    assert updated.json()["title"] == "财务负责人"
    deleted = client.delete(f"/api/v1/client-contacts/{contact_id}", headers=headers)
    assert deleted.status_code == 200

def test_shareholders_crud(client: TestClient, headers: dict):
    listed = client.get("/api/v1/clients/c1/shareholders", headers=headers)
    assert listed.status_code == 200
    assert listed.json()
    assert "****" in listed.json()[0]["idNoMasked"]
    created = client.post("/api/v1/clients/c1/shareholders", headers=headers, json={
        "name": "测试股东", "shareholderType": "个人", "idType": "身份证", "idNo": "130434199001011234",
        "contribution": 1000000, "shareRatio": 20, "isBeneficiary": False,
    })
    assert created.status_code == 201, created.text
    shareholder_id = created.json()["id"]
    updated = client.patch(f"/api/v1/shareholders/{shareholder_id}", headers=headers, json={"shareRatio": 25})
    assert updated.status_code == 200
    assert updated.json()["shareRatio"] == 25
    deleted = client.delete(f"/api/v1/shareholders/{shareholder_id}", headers=headers)
    assert deleted.status_code == 200


def test_org_members_departments_roles(client: TestClient, headers: dict):
    members = client.get("/api/v1/org/members", headers=headers)
    assert members.status_code == 200
    assert len(members.json()) >= 4
    created = client.post("/api/v1/org/members", headers=headers, json={
        "name": "测试会计", "phone": "13900003333", "password": "demo123456", "department": "记账部", "role": "accountant",
    })
    assert created.status_code == 201, created.text
    member_id = created.json()["id"]
    updated = client.patch(f"/api/v1/org/members/{member_id}", headers=headers, json={"role": "manager"})
    assert updated.status_code == 200
    assert updated.json()["role"] == "manager"
    departments = client.get("/api/v1/org/departments", headers=headers)
    assert departments.status_code == 200
    assert any(item["name"] == "记账部" for item in departments.json())
    roles = client.get("/api/v1/org/roles", headers=headers)
    assert roles.status_code == 200
    assert any(item["role"] == "manager" for item in roles.json())

def test_audit_logs_are_tenant_scoped(client: TestClient, headers: dict):
    response = client.get('/api/v1/org/audit-logs?limit=20', headers=headers)
    assert response.status_code == 200
    rows = response.json()
    assert rows
    assert any(row['action'] for row in rows)
    assert all('actorName' in row and 'createdAt' in row for row in rows)


def test_crm_leads_and_followups(client: TestClient, headers: dict):
    leads = client.get("/api/v1/crm/leads", headers=headers)
    assert leads.status_code == 200
    assert len(leads.json()) >= 3
    created = client.post("/api/v1/crm/leads", headers=headers, json={
        "name": "测试线索公司", "contact": "测试联系人", "phone": "13900004444", "source": "测试",
        "stage": "初步接触", "expectedFee": 1000, "owner": "周航",
    })
    assert created.status_code == 201, created.text
    lead_id = created.json()["id"]
    updated = client.patch(f"/api/v1/crm/leads/{lead_id}", headers=headers, json={"stage": "方案报价"})
    assert updated.status_code == 200
    assert updated.json()["stage"] == "方案报价"
    follow = client.post("/api/v1/crm/follow-ups", headers=headers, json={"leadId": lead_id, "method": "电话", "content": "测试跟进", "owner": "周航"})
    assert follow.status_code == 201, follow.text
    assert follow.json()["targetName"] == "测试线索公司"
    listed = client.get("/api/v1/crm/follow-ups", headers=headers)
    assert listed.status_code == 200
    assert listed.json()


def test_invoice_select_and_batch(client: TestClient, headers: dict):
    selected = client.post("/api/v1/invoices/i4/select", headers=headers)
    assert selected.status_code == 200, selected.text
    assert selected.json()["status"] == "已勾选"
    authenticated = client.post("/api/v1/invoices/i4/authenticate", headers=headers)
    assert authenticated.status_code == 200
    assert authenticated.json()["status"] == "已认证"
    batch = client.post("/api/v1/invoices/batch-select", headers=headers, json={"ids": ["i4", "i8"]})
    assert batch.status_code == 200, batch.text
    assert all(item["status"] == "已勾选" for item in batch.json())

def test_contract_renewal(client: TestClient, headers: dict):
    renewed = client.post("/api/v1/contracts/ct1/renew", headers=headers, json={
        "startDate": "2027-01-01", "endDate": "2027-12-31", "amount": 38000,
    })
    assert renewed.status_code == 201, renewed.text
    body = renewed.json()
    assert body["status"] == "审核中"
    assert body["clientId"] == "c1"
    assert body["amount"] == 38000


def test_ai_knowledge_and_chat(client: TestClient, headers: dict):
    docs = client.get("/api/v1/ai/knowledge", headers=headers)
    assert docs.status_code == 200
    assert len(docs.json()) >= 5
    answer = client.post("/api/v1/ai/chat", headers=headers, json={"message": "小规模纳税人增值税优惠是什么", "conversationId": "test"})
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert body["citations"]
    assert "知识库" in body["answer"]
    assert body["action"] is None
    action = client.post("/api/v1/ai/chat", headers=headers, json={"message": "帮我生成一张开票草稿", "conversationId": "test"})
    assert action.status_code == 200
    assert action.json()["action"]
    assert action.json()["action"]["status"] == "待审批"


def test_archive_versioning(client: TestClient, headers: dict):
    uploaded = client.post(
        "/api/v1/archives/upload", headers=headers,
        files={"file": ("version-test.txt", b"version one", "text/plain")},
        data={"client_id": "c1", "category": "税务", "expiry": ""},
    )
    assert uploaded.status_code == 201, uploaded.text
    document_id = uploaded.json()["id"]
    assert uploaded.json()["currentVersion"] == 1
    new_version = client.post(
        f"/api/v1/archives/{document_id}/versions", headers=headers,
        files={"file": ("version-test-v2.txt", b"version two", "text/plain")},
        data={"note": "第二版"},
    )
    assert new_version.status_code == 201, new_version.text
    assert new_version.json()["version"] == 2
    versions = client.get(f"/api/v1/archives/{document_id}/versions", headers=headers)
    assert versions.status_code == 200
    assert len(versions.json()) == 2
    v1 = client.get(f"/api/v1/archives/{document_id}/versions/1/download", headers=headers)
    assert v1.content == b"version one"
    v2 = client.get(f"/api/v1/archives/{document_id}/versions/2/download", headers=headers)
    assert v2.content == b"version two"
    deleted = client.delete(f"/api/v1/archives/{document_id}", headers=headers)
    assert deleted.status_code == 200


def test_platform_admin_billing(client: TestClient):
    platform = client.post("/api/v1/auth/login", json={"phone": "13900000001", "password": "demo123456"})
    assert platform.status_code == 200
    headers = {"Authorization": f"Bearer {platform.json()['accessToken']}"}
    bills = client.get("/api/v1/platform/admin/bills", headers=headers)
    assert bills.status_code == 200, bills.text
    assert len(bills.json()) >= 3
    pending = [bill for bill in bills.json() if bill["status"] == "待支付"]
    assert pending
    paid = client.post(f"/api/v1/platform/admin/bills/{pending[0]['id']}/pay?channel=支付宝", headers=headers)
    assert paid.status_code == 201, paid.text
    assert paid.json()["status"] == "成功"
    payments = client.get("/api/v1/platform/admin/payments", headers=headers)
    assert payments.status_code == 200
    assert any(item["id"] == paid.json()["id"] for item in payments.json())


def test_tenant_settings_persistence(client: TestClient, headers: dict):
    initial = client.get('/api/v1/settings/ui:test', headers=headers)
    assert initial.status_code == 200
    assert initial.json()['value'] == {}
    saved = client.put('/api/v1/settings/ui:test', headers=headers, json={'value': {'toggles': [True, False], 'items': [['a', 'b']]}})
    assert saved.status_code == 200, saved.text
    assert saved.json()['value']['toggles'] == [True, False]
    loaded = client.get('/api/v1/settings/ui:test', headers=headers)
    assert loaded.status_code == 200
    assert loaded.json()['value']['items'] == [['a', 'b']]


def test_support_ticket_flow(client: TestClient, headers: dict):
    created = client.post('/api/v1/support/tickets', headers=headers, json={'subject': '测试工单', 'content': '无法生成报表', 'priority': '高'})
    assert created.status_code == 201, created.text
    ticket = created.json()
    assert ticket['status'] == '待处理'
    listed = client.get('/api/v1/support/tickets', headers=headers)
    assert listed.status_code == 200
    assert any(item['id'] == ticket['id'] for item in listed.json())
    updated = client.patch(f"/api/v1/support/tickets/{ticket['id']}", headers=headers, json={'status': '处理中'})
    assert updated.status_code == 200
    assert updated.json()['status'] == '处理中'


def test_setup_status_and_guard(client: TestClient):
    status = client.get("/api/v1/auth/setup-status")
    assert status.status_code == 200
    assert status.json()["initialized"] is True
    setup = client.post("/api/v1/auth/setup", json={
        "tenantName": "重复初始化", "tenantTaxNo": "91130402DUP00001",
        "adminName": "重复管理员", "adminPhone": "13900007777", "adminPassword": "ChangeMe123!",
    })
    assert setup.status_code == 409
