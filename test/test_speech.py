"""CPU-only contract checks for the local speech proxy."""
import json
from fastapi.testclient import TestClient
from telepathic_management.telepathic_console import server


def test_speech_passes_visible_text_to_local_irodori(monkeypatch):
    requests = []
    class FakeResponse:
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def read(self, limit): return b'RIFFtest'
    def open_request(request, timeout):
        requests.append((request, timeout))
        return FakeResponse()
    monkeypatch.setattr(server.urllib.request, 'urlopen', open_request)
    monkeypatch.setenv('AIVA_TTS_VOICE', 'none')
    result = TestClient(server.app).post('/api/speech', json={'text': '😊: Hello, Oppa.'})
    assert result.status_code == 200
    assert result.content == b'RIFFtest'
    assert requests[0][0].full_url == 'http://127.0.0.1:18089/v1/audio/speech'
    assert json.loads(requests[0][0].data)['input'] == 'Hello, Oppa.'


def test_speech_rejects_invalid_input_and_reports_unavailable(monkeypatch):
    client = TestClient(server.app)
    assert client.post('/api/speech', json={'text': ''}).status_code == 422
    assert client.post('/api/speech', json={'text': 'x' * 2001}).status_code == 422
    def unavailable(*args, **kwargs): raise OSError('offline')
    monkeypatch.setattr(server.urllib.request, 'urlopen', unavailable)
    assert client.post('/api/speech', json={'text': 'Hello'}).status_code == 503


def test_speech_preserves_bracketed_words(monkeypatch):
    payloads = []
    class FakeResponse:
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def read(self, limit): return b'RIFFtest'
    def capture(request, timeout):
        payloads.append(json.loads(request.data))
        return FakeResponse()
    monkeypatch.setattr(server.urllib.request, 'urlopen', capture)
    result = TestClient(server.app).post('/api/speech', json={'text': '😊: [calm, gentle] Read [chapter 2] today.'})
    assert result.status_code == 200
    assert payloads[0]['input'] == 'Read [chapter 2] today.'
