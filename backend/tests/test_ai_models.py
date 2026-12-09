from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.models import TenantSetting


def clear_ai_config() -> None:
    db = SessionLocal()
    try:
        db.query(TenantSetting).filter(TenantSetting.key == "ai_config").delete()
        db.commit()
    finally:
        db.close()


def test_ai_status_reports_provider_and_local_models(client: TestClient, headers: dict):
    response = client.get("/api/v1/ai/status", headers=headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["provider"] in ("disabled", "ollama", "deepseek")
    assert "localModels" in body
    assert body["configured"] is False


def test_ai_config_save_masks_api_key(client: TestClient, headers: dict):
    try:
        saved = client.put(
            "/api/v1/ai/config",
            headers=headers,
            json={
                "provider": "ollama",
                "baseUrl": "http://127.0.0.1:9/v1",
                "model": "qwen2:7b-instruct",
                "temperature": 0.3,
                "maxTokens": 800,
            },
        )
        assert saved.status_code == 200, saved.text
        body = saved.json()
        assert body["provider"] == "ollama"
        assert body["maxTokens"] == 800
        assert "apiKeyMasked" in body

        with_key = client.put(
            "/api/v1/ai/config",
            headers=headers,
            json={"provider": "deepseek", "baseUrl": "https://api.deepseek.com/v1", "model": "deepseek-chat", "apiKey": "sk-test-secret-123456"},
        )
        assert with_key.status_code == 200, with_key.text
        payload = with_key.json()
        assert payload["provider"] == "deepseek"
        assert payload["hasApiKey"] is True
        assert payload["apiKeyMasked"] != "sk-test-secret-123456"
        assert "sk-test-secret-123456" not in with_key.text

        fetched = client.get("/api/v1/ai/config", headers=headers)
        assert fetched.status_code == 200
        assert fetched.json()["apiKeyMasked"] == payload["apiKeyMasked"]
    finally:
        clear_ai_config()


def test_ai_config_requires_admin_role(client: TestClient):
    login = client.post("/api/v1/auth/login", json={"phone": "19333267718", "password": "demo123456"})
    assert login.status_code == 200, login.text
    token = login.json()["accessToken"]
    response = client.put(
        "/api/v1/ai/config",
        headers={"Authorization": f"Bearer {token}"},
        json={"provider": "ollama", "model": "qwen2:7b-instruct"},
    )
    assert response.status_code == 403


def test_ai_chat_returns_offline_meta_when_model_disabled(client: TestClient, headers: dict):
    response = client.post(
        "/api/v1/ai/chat",
        headers=headers,
        json={"message": "小规模纳税人增值税优惠是什么", "conversationId": "test-meta"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["citations"]
    assert body["meta"]["mode"] == "offline"
    assert body["meta"]["error"]

def test_ai_auto_falls_back_to_local_model(client: TestClient, headers: dict, monkeypatch):
    from app import llm

    try:
        saved = client.put(
            "/api/v1/ai/config",
            headers=headers,
            json={
                "provider": "auto",
                "baseUrl": "https://api.deepseek.com/v1",
                "model": "deepseek-chat",
                "apiKey": "sk-test-fallback-123456",
            },
        )
        assert saved.status_code == 200, saved.text

        seen: list[str] = []

        def fake_chat(config, messages, max_tokens=None):
            seen.append(config.provider)
            if config.provider == "deepseek":
                raise llm.LLMError("deepseek down")
            return "本地模型兜底回答", {}

        monkeypatch.setattr(llm, "chat_completion", fake_chat)
        monkeypatch.setattr(llm, "list_ollama_models", lambda *args, **kwargs: ["qwen2:7b-instruct"])
        monkeypatch.setenv("AI_ALLOW_FALLBACK", "1")

        response = client.post(
            "/api/v1/ai/chat",
            headers=headers,
            json={"message": "本月申报进度怎么样", "conversationId": "fallback-test"},
        )
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["answer"] == "本地模型兜底回答"
        assert body["meta"]["provider"] == "ollama"
        assert body["meta"]["fallback"] is True
        assert seen == ["deepseek", "ollama"]
    finally:
        clear_ai_config()
