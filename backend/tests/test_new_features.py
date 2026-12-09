def test_business_profile_and_detail_pages(client, headers):
    clients = client.get("/api/v1/clients", headers=headers).json()
    client_id = clients[0]["id"]
    saved = client.put(f"/api/v1/clients/{client_id}/business-profile", headers=headers, json={"data": {
        "registeredCapital": "500万元", "bankName": "测试银行", "bankAccount": "6222000011112222"
    }})
    assert saved.status_code == 200, saved.text
    loaded = client.get(f"/api/v1/clients/{client_id}/business-profile", headers=headers)
    assert loaded.json()["data"]["bankName"] == "测试银行"

    contracts = client.get("/api/v1/contracts", headers=headers).json()
    assert contracts
    assert client.get(f"/api/v1/contracts/{contracts[0]['id']}", headers=headers).status_code == 200
    invoices = client.get("/api/v1/invoices", headers=headers).json()
    assert invoices
    assert client.get(f"/api/v1/invoices/{invoices[0]['id']}", headers=headers).status_code == 200


def test_custom_role_crud(client, headers):
    created = client.post("/api/v1/org/custom-roles", headers=headers, json={
        "name": "测试外勤角色", "description": "测试", "permissions": ["客户查看/编辑", "云档案"]
    })
    assert created.status_code == 201, created.text
    role_id = created.json()["id"]
    updated = client.patch(f"/api/v1/org/custom-roles/{role_id}", headers=headers, json={"status": "停用"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "停用"
    roles = client.get("/api/v1/org/custom-roles", headers=headers)
    assert any(row["id"] == role_id for row in roles.json())
    deleted = client.delete(f"/api/v1/org/custom-roles/{role_id}", headers=headers)
    assert deleted.status_code == 200


def test_ai_multi_turn_conversation(client, headers):
    conversation = client.post("/api/v1/ai/conversations", headers=headers, json={"title": "测试对话"})
    assert conversation.status_code == 201, conversation.text
    cid = conversation.json()["id"]
    first = client.post(f"/api/v1/ai/conversations/{cid}/messages", headers=headers, json={"content": "根据合同生成开票草稿"})
    assert first.status_code == 200, first.text
    assert first.json()["action"] is not None
    second = client.post(f"/api/v1/ai/conversations/{cid}/messages", headers=headers, json={"content": "那申报需要预检什么？"})
    assert second.status_code == 200, second.text
    messages = client.get(f"/api/v1/ai/conversations/{cid}/messages", headers=headers)
    assert messages.status_code == 200
    assert len(messages.json()) >= 4


def test_inventory_weighted_average(client, headers):
    item = client.post("/api/v1/inventory/items", headers=headers, json={
        "clientId": "c1", "name": "测试原材料", "unit": "kg", "quantity": 10, "unitCost": 5
    })
    assert item.status_code == 201, item.text
    item_id = item.json()["id"]
    inbound = client.post(f"/api/v1/inventory/items/{item_id}/movements", headers=headers, json={
        "direction": "in", "quantity": 10, "unitCost": 7, "date": "2026-12-07"
    })
    assert inbound.status_code == 201, inbound.text
    outbound = client.post(f"/api/v1/inventory/items/{item_id}/movements", headers=headers, json={
        "direction": "out", "quantity": 5, "date": "2026-12-07"
    })
    assert outbound.status_code == 201, outbound.text
    items = client.get("/api/v1/inventory/items", headers=headers).json()
    saved = next(row for row in items if row["id"] == item_id)
    assert saved["quantity"] == 15
    assert saved["amount"] > 0


def test_bank_statement_auto_match(client, headers):
    receivables = client.get("/api/v1/receivables", headers=headers).json()
    target = next(row for row in receivables if row["status"] != "已收款" and float(row["amount"]) - float(row["received"]) > 0)
    remaining = round(float(target["amount"]) - float(target["received"]), 2)
    statement = client.post("/api/v1/bank-statements", headers=headers, json={
        "clientId": target["clientId"], "accountName": "测试账户", "accountNo": "6222000011112222",
        "period": "2026-12", "filename": "bank.csv",
        "rows": [{"date": "2026-12-07", "amount": remaining, "direction": "收入", "counterparty": target["clientName"], "summary": "服务费回款", "matched": False}],
    })
    assert statement.status_code == 201, statement.text
    matched = client.post(f"/api/v1/bank-statements/{statement.json()['id']}/match", headers=headers)
    assert matched.status_code == 200, matched.text
    assert matched.json()["matchedCount"] >= 1


def test_archive_presign_and_ocr(client, headers):
    upload = client.post("/api/v1/archives/upload", headers=headers, data={"client_id": "c1", "category": "其他"}, files={"file": ("presign.txt", b"hello presign", "text/plain")})
    assert upload.status_code == 201, upload.text
    presign = client.post(f"/api/v1/archives/{upload.json()['id']}/presign", headers=headers)
    assert presign.status_code == 200, presign.text
    public = client.get(presign.json()["url"])
    assert public.status_code == 200
    ocr = client.post("/api/v1/ocr/extract", headers=headers, files={"file": ("ocr.txt", "测试 OCR 文本".encode("utf-8"), "text/plain")})
    assert ocr.status_code == 200, ocr.text
    assert "测试 OCR" in ocr.json()["text"]
