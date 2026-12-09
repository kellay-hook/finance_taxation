from datetime import date


def test_client_recycle_churn_flow(client, headers):
    tax_no = f"91130402FLOW{date.today().strftime('%m%d%H%M%S')}"
    created = client.post("/api/v1/clients", headers=headers, json={"name": "流程测试客户", "taxNo": tax_no})
    assert created.status_code == 201, created.text
    client_id = created.json()["id"]

    deleted = client.delete(f"/api/v1/clients/{client_id}", headers=headers)
    assert deleted.status_code == 200, deleted.text
    recycle = client.get("/api/v1/clients/recycle", headers=headers)
    assert recycle.status_code == 200
    assert any(row["id"] == client_id for row in recycle.json())

    restored = client.post(f"/api/v1/clients/{client_id}/restore", headers=headers)
    assert restored.status_code == 200, restored.text
    assert restored.json()["status"] == "服务中"

    pending = client.post(f"/api/v1/clients/{client_id}/churn-request", headers=headers)
    assert pending.status_code == 200
    assert pending.json()["status"] == "流失预警"
    churned = client.post(f"/api/v1/clients/{client_id}/churn", headers=headers)
    assert churned.status_code == 200
    assert churned.json()["status"] == "已流失"
    active = client.post(f"/api/v1/clients/{client_id}/restore-service", headers=headers)
    assert active.status_code == 200
    assert active.json()["status"] == "服务中"


def test_work_orders_and_doc_intake(client, headers):
    clients = client.get("/api/v1/clients", headers=headers).json()
    client_id = clients[0]["id"]

    order = client.post("/api/v1/work-orders", headers=headers, json={
        "clientId": client_id, "project": "测试外勤派工", "type": "外勤", "owner": "张敏"
    })
    assert order.status_code == 201, order.text
    order_id = order.json()["id"]
    advanced = client.patch(f"/api/v1/work-orders/{order_id}", headers=headers, json={"progress": 100, "step": "已完成"})
    assert advanced.status_code == 200, advanced.text
    assert advanced.json()["status"] == "已完成"

    batch = client.post("/api/v1/doc-intake", headers=headers, json={
        "clientId": client_id, "method": "快递", "count": 12, "handler": "张敏"
    })
    assert batch.status_code == 201, batch.text
    batch_id = batch.json()["id"]
    done = client.patch(f"/api/v1/doc-intake/{batch_id}", headers=headers, json={"status": "已理票"})
    assert done.status_code == 200, done.text
    assert done.json()["status"] == "已理票"


def test_compliance_generate_and_submit(client, headers):
    generated = client.post("/api/v1/compliance-tasks/generate", headers=headers, params={"type": "企业汇算清缴", "year": 2026})
    assert generated.status_code == 200, generated.text
    tasks = client.get("/api/v1/compliance-tasks", headers=headers, params={"type": "企业汇算清缴", "year": 2026})
    assert tasks.status_code == 200, tasks.text
    assert len(tasks.json()) > 0
    task = tasks.json()[0]
    submitted = client.patch(f"/api/v1/compliance-tasks/{task['id']}", headers=headers, json={"status": "已提交"})
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["receiptNo"]


def test_receivable_write_off_and_risk_scan(client, headers):
    rows = client.get("/api/v1/receivables", headers=headers).json()
    target = next((row for row in rows if row["status"] != "已收款"), None)
    assert target is not None
    written = client.post(f"/api/v1/receivables/{target['id']}/write-off", headers=headers, json={"note": "流程测试核销"})
    assert written.status_code == 200, written.text
    assert written.json()["status"] == "已核销"

    scan = client.post("/api/v1/risks/scan", headers=headers)
    assert scan.status_code == 200, scan.text
    assert "created" in scan.json()


def test_migration_batch_validate_and_commit(client, headers):
    clients = client.get("/api/v1/clients", headers=headers).json()
    client_id = clients[0]["id"]
    created = client.post("/api/v1/migrations", headers=headers, json={
        "clientId": client_id, "type": "期初余额", "filename": "migration-test.xlsx", "rowCount": 120, "errorCount": 0,
    })
    assert created.status_code == 201, created.text
    assert created.json()["status"] == "校验通过"
    batch_id = created.json()["id"]
    committed = client.post(f"/api/v1/migrations/{batch_id}/commit", headers=headers)
    assert committed.status_code == 200, committed.text
    assert committed.json()["status"] == "已导入"
    assert committed.json()["committedAt"]


def test_mobile_activation_flow(client, headers):
    rows = client.get("/api/v1/mobile-activations", headers=headers)
    assert rows.status_code == 200, rows.text
    target = rows.json()[0]
    activated = client.post(f"/api/v1/mobile-activations/{target['clientId']}/activate", headers=headers)
    assert activated.status_code == 200, activated.text
    assert activated.json()["status"] == "已开通"
    batch = client.post("/api/v1/mobile-activations/batch-activate", headers=headers, json={"clientIds": [target["clientId"]]})
    assert batch.status_code == 200, batch.text
    assert batch.json()["activated"] >= 1
    deactivated = client.post(f"/api/v1/mobile-activations/{target['clientId']}/deactivate", headers=headers)
    assert deactivated.status_code == 200, deactivated.text
    assert deactivated.json()["status"] == "未开通"


def test_contract_reject_and_invoice_void(client, headers):
    clients = client.get("/api/v1/clients", headers=headers).json()
    client_id = clients[0]["id"]
    contract = client.post("/api/v1/contracts", headers=headers, json={
        "clientId": client_id, "service": "驳回测试合同", "amount": 12000,
        "startDate": "2027-01-01", "endDate": "2027-12-31", "owner": "张敏",
    })
    assert contract.status_code == 201, contract.text
    rejected = client.post(f"/api/v1/contracts/{contract.json()['id']}/reject", headers=headers, json={"reason": "测试驳回"})
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["status"] == "审核不通过"

    invoices = client.get("/api/v1/invoices", headers=headers).json()
    target = next((row for row in invoices if row["status"] in ("待审批", "已开具", "异常")), None)
    assert target is not None
    voided = client.post(f"/api/v1/invoices/{target['id']}/void", headers=headers)
    assert voided.status_code == 200, voided.text
    assert voided.json()["status"] == "已作废"


def test_client_service_profile(client, headers):
    clients = client.get("/api/v1/clients", headers=headers).json()
    client_id = clients[0]["id"]
    saved = client.put(f"/api/v1/clients/{client_id}/service-profile", headers=headers, json={"data": {
        "industry": "智能制造", "actualAddress": "邯郸市丛台区", "bankCheck": "每月核对",
        "differentialTax": "否", "invoiceTypes": "数电专票/普票",
    }})
    assert saved.status_code == 200, saved.text
    assert saved.json()["completeness"] > 0
    loaded = client.get(f"/api/v1/clients/{client_id}/service-profile", headers=headers)
    assert loaded.status_code == 200
    assert loaded.json()["data"]["industry"] == "智能制造"
