"""
image_proxy.py — fetch Pollinations images with an API key kept on the server.

Without POLLINATIONS_API_KEY the browser gets the free public URL. With it, the
browser gets a signed link to /api/image, so only links this server issued can
spend the key's balance.
"""
import functools
import hashlib
import hmac
import os
import urllib.parse

import requests

_PUBLIC = "https://image.pollinations.ai/prompt/"
_KEYED = "https://gen.pollinations.ai/image/"


def _key() -> str:
    return os.getenv("POLLINATIONS_API_KEY", "").strip()


def sign(url: str) -> str:
    return hmac.new(_key().encode(), url.encode(), hashlib.sha256).hexdigest()


def browser_url(url: str, base: str) -> str:
    """Return the link the browser should load for a public Pollinations URL."""
    if not _key() or not url.startswith(_PUBLIC):
        return url
    query = urllib.parse.urlencode({"u": url, "sig": sign(url)})
    return f"{os.getenv('RENDER_EXTERNAL_URL') or base.rstrip('/')}/api/image?{query}"


def is_valid(url: str, sig: str) -> bool:
    return bool(_key()) and url.startswith(_PUBLIC) and hmac.compare_digest(sign(url), sig)


@functools.lru_cache(maxsize=32)  # a repeat view must not be charged again
def fetch(url: str) -> tuple[bytes, str]:
    keyed = _KEYED + url[len(_PUBLIC):]
    keyed += "&model=" + urllib.parse.quote(os.getenv("POLLINATIONS_MODEL", "flux"))
    resp = requests.get(keyed, headers={"Authorization": f"Bearer {_key()}"}, timeout=90)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "image/jpeg")
