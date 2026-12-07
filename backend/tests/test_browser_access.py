import pytest


def test_health_requires_a_loopback_hostname(client):
    assert client.get("http://localhost:8091/api/health").status_code == 200
    assert client.get("http://unlisted.example/api/health").status_code == 400


def test_browser_can_save_on_the_same_custom_loopback_origin(client):
    origin = "http://127.0.0.1:5149"
    response = client.post(
        f"{origin}/api/organizations",
        headers={"Origin": origin, "Sec-Fetch-Site": "same-origin"},
        json={"name": "Sample"},
    )
    assert response.status_code == 201


@pytest.mark.parametrize("headers", [
    {"Origin": "http://127.0.0.1:5149"},
    {"Origin": "null"},
    {"Sec-Fetch-Site": "same-site"},
    {"Sec-Fetch-Site": "cross-site"},
])
def test_browser_write_requires_the_workspace_origin(client, headers):
    # Use a nonexistent activity so the policy check never needs customer data.
    response = client.post("/api/activities/999/complete", headers=headers)
    assert response.status_code == 403
