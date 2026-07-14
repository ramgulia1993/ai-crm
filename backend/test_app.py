from fastapi.testclient import TestClient

from backend.app import app


client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get('/health')
    assert response.status_code == 200
    assert response.json() == {'status': 'ok'}


def test_draft_endpoint() -> None:
    response = client.post('/api/agent/draft', json={'prompt': 'Follow up on access concerns'})
    assert response.status_code == 200
    data = response.json()
    assert 'draft' in data
    assert 'recommendedActions' in data


def test_agent_dispatch_endpoint() -> None:
    response = client.post('/api/agent/dispatch', json={'prompt': 'Spoke with Dr. Smith about the new treatment today, she was very interested and I shared a brochure.'})
    assert response.status_code == 200
    data = response.json()
    assert 'messages' in data
    assert 'formUpdates' in data
    assert data['formUpdates'].get('hcpName') == 'Dr. Smith'
    assert 'topic' in data['formUpdates']
    assert 'outcome' in data['formUpdates']
