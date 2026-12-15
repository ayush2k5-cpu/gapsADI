import pathlib
import runpy
import zlib

import pytest
from fastapi.testclient import TestClient

import main

# Plain instantiation (no `with` context manager) skips FastAPI's startup
# lifespan, so this never triggers the real RAG/ChromaDB load.
client = TestClient(main.app)


class FakePollinationsResponse:
    ok = True
    content = b"fake-image-bytes"
    headers = {"Content-Type": "image/jpeg"}


class TestGenerateValidation:
    def test_rejects_story_idea_shorter_than_10_chars(self):
        resp = client.post("/api/generate", json={
            "story_idea": "too short", "genre": "Thriller", "language": "English", "tone": 50,
        })
        assert resp.status_code == 400
        assert resp.json()["code"] == "VALIDATION_ERROR"

    def test_rejects_story_idea_longer_than_400_chars(self):
        resp = client.post("/api/generate", json={
            "story_idea": "x" * 401, "genre": "Thriller", "language": "English", "tone": 50,
        })
        assert resp.status_code == 400
        assert resp.json()["code"] == "VALIDATION_ERROR"


class TestCBFCNotFound:
    def test_returns_400_when_project_does_not_exist(self, mocker):
        mocker.patch("main.db.get_project", return_value=None)
        resp = client.post("/api/cbfc", json={"project_id": "does-not-exist"})
        assert resp.status_code == 400
        assert resp.json()["message"] == "Project not found"


class TestCharacterPortraits:
    def test_returns_a_portrait_per_named_character_and_skips_unnamed_ones(self, mocker):
        mocker.patch("main.db.get_project", return_value={
            "characters": [
                {"name": "KUMAR", "role": "PROTAGONIST", "bio": "A retired teacher."},
                {"name": "", "role": "MINOR", "bio": "no name, should be skipped"},
            ]
        })
        mocker.patch("main.ai_client.generate_character_portrait", return_value="data:image/jpeg;base64,xyz")

        resp = client.post("/api/character-portraits", json={"project_id": "p1", "tone": 50})

        assert resp.status_code == 200
        assert resp.json()["portraits"] == [{"name": "KUMAR", "image_url": "data:image/jpeg;base64,xyz"}]

    def test_returns_400_when_project_does_not_exist(self, mocker):
        mocker.patch("main.db.get_project", return_value=None)
        resp = client.post("/api/character-portraits", json={"project_id": "missing", "tone": 50})
        assert resp.status_code == 400

    def test_returns_empty_image_url_when_portrait_generation_fails_for_one_character(self, mocker):
        mocker.patch("main.db.get_project", return_value={
            "characters": [{"name": "KUMAR", "role": "PROTAGONIST", "bio": "..."}],
        })
        mocker.patch("main.ai_client.generate_character_portrait", side_effect=RuntimeError("Pollinations down"))

        resp = client.post("/api/character-portraits", json={"project_id": "p1", "tone": 50})

        assert resp.status_code == 200
        assert resp.json()["portraits"] == [{"name": "KUMAR", "image_url": ""}]


class TestMoodboard:
    def test_uses_a_generic_fallback_description_when_project_not_found(self, mocker):
        mocker.patch("main.db.get_project", return_value=None)
        mocker.patch("requests.get", return_value=FakePollinationsResponse())

        resp = client.post("/api/moodboard", json={"project_id": "missing", "act": 2})

        assert resp.status_code == 200
        assert resp.json()["caption"] == "ACT 2 — ESCALATE"

    def test_returns_image_url_without_fetching_it(self, mocker):
        mocker.patch("main.db.get_project", return_value={"story_idea": "A story", "tone": 50})
        fetch = mocker.patch("requests.get")

        resp = client.post("/api/moodboard", json={"project_id": "p1", "act": 1})

        assert resp.json()["image_url"].startswith("https://image.pollinations.ai/prompt/")
        fetch.assert_not_called()


def test_character_portraits_return_urls_without_fetching_them(mocker):
    mocker.patch("main.db.get_project", return_value={
        "characters": [{"name": "KUMAR", "role": "PROTAGONIST", "bio": "Teacher / father?"}],
    })
    fetch = mocker.patch("requests.get")

    first = client.post("/api/character-portraits", json={"project_id": "p1", "tone": 50})
    second = client.post("/api/character-portraits", json={"project_id": "p1", "tone": 50})

    url = first.json()["portraits"][0]["image_url"]
    assert url.startswith("https://image.pollinations.ai/prompt/")
    assert "/" not in url.split("/prompt/")[1]
    assert url.endswith(f"&seed={zlib.crc32(b'KUMAR') % 99999}")
    assert second.json() == first.json()
    fetch.assert_not_called()


def test_running_main_as_a_script_starts_uvicorn_on_port_8000(mocker):
    """Regression test (covers: /debug fix for the missing __main__ block).
    `python main.py` previously imported the module and exited without
    starting anything. Executes main.py as __main__ with uvicorn.run mocked
    out, so no real server actually starts during the test."""
    mock_run = mocker.patch("uvicorn.run")
    main_path = pathlib.Path(main.__file__)

    runpy.run_path(str(main_path), run_name="__main__")

    mock_run.assert_called_once()
    _, kwargs = mock_run.call_args
    assert kwargs.get("port") == 8000


class TestRateLimit:
    BODY = {"story_idea": "too short", "genre": "Thriller", "language": "English", "tone": 50}

    def test_blocks_the_eleventh_call_and_ignores_forged_forwarded_entries(self, monkeypatch):
        monkeypatch.setenv("RENDER", "true")
        main._hits.clear()
        codes = [
            client.post(
                "/api/generate", json=self.BODY,
                headers={"X-Forwarded-For": f"10.0.0.{i}, 203.0.113.9"},
            ).status_code
            for i in range(11)
        ]
        assert codes == [400] * 10 + [429]
        other = client.post("/api/generate", json=self.BODY, headers={"X-Forwarded-For": "198.51.100.7"})
        assert other.status_code == 400
        main._hits.clear()
