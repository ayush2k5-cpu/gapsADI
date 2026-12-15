from fastapi.testclient import TestClient

import image_proxy
import main

client = TestClient(main.app)
URL = "https://image.pollinations.ai/prompt/a%20boat?width=64&height=64"


def test_public_url_is_unchanged_without_a_key(monkeypatch):
    monkeypatch.delenv("POLLINATIONS_API_KEY", raising=False)
    assert image_proxy.browser_url(URL, "http://test/") == URL


def test_signed_link_serves_the_image_and_hides_the_key(monkeypatch, mocker):
    monkeypatch.setenv("POLLINATIONS_API_KEY", "sk_test")
    monkeypatch.delenv("RENDER_EXTERNAL_URL", raising=False)
    image_proxy.fetch.cache_clear()
    get = mocker.patch("image_proxy.requests.get")
    get.return_value.content = b"img"
    get.return_value.headers = {"Content-Type": "image/jpeg"}

    link = image_proxy.browser_url(URL, "http://testserver/")
    resp = client.get(link)

    assert "sk_test" not in link
    assert resp.content == b"img"
    assert get.call_args.args[0].startswith("https://gen.pollinations.ai/image/a%20boat?")


def test_unsigned_link_is_refused(monkeypatch, mocker):
    monkeypatch.setenv("POLLINATIONS_API_KEY", "sk_test")
    get = mocker.patch("image_proxy.requests.get")

    assert client.get("/api/image", params={"u": URL, "sig": "wrong"}).status_code == 403
    get.assert_not_called()
