"""Bilibili WBI signing & polite API client.

Implements the WBI signing algorithm documented by bilibili-API-collect:
- Fetch img_key / sub_key from /x/web-interface/nav
- Compute mixin_key using MIXIN_KEY_ENC_TAB
- Sign query params with wts + MD5(sorted_encoded_query + mixin_key)
"""

from __future__ import annotations

import hashlib
import os
import random
import time
import urllib.parse
from typing import Any

import requests

RISK_CONTROL_HTTP_CODES = {412, 429}
RISK_CONTROL_BILI_CODES = {-352, -412, -509, -799}


class BilibiliRiskControlError(RuntimeError):
    """Raised when Bilibili returns a rate-limit or temporary risk-control response."""

MIXIN_KEY_ENC_TAB = [
    46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
    27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
    37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
    22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52,
]

DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Referer": "https://www.bilibili.com/",
    "Origin": "https://www.bilibili.com",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}


def get_mixin_key(orig: str) -> str:
    return "".join(orig[i] for i in MIXIN_KEY_ENC_TAB)[:32]


def sign_wbi_params(params: dict[str, Any], img_key: str, sub_key: str) -> dict[str, Any]:
    mixin_key = get_mixin_key(img_key + sub_key)
    signed = dict(params)
    signed["wts"] = round(time.time())
    signed = dict(sorted(signed.items()))

    cleaned: dict[str, str] = {}
    for k, v in signed.items():
        val = "".join(ch for ch in str(v) if ch not in "!'()*")
        cleaned[k] = val

    query = urllib.parse.urlencode(cleaned)
    w_rid = hashlib.md5((query + mixin_key).encode("utf-8")).hexdigest()
    cleaned["w_rid"] = w_rid
    return cleaned


class BilibiliClient:
    """Lightweight Bilibili Web API client with WBI signing and buvid3 bootstrap."""

    def __init__(self, cookie: str | None = None, timeout: float = 15.0) -> None:
        self.session = requests.Session()
        self.session.headers.update(DEFAULT_HEADERS)
        self.timeout = timeout
        self._img_key: str | None = None
        self._sub_key: str | None = None

        raw_cookie = cookie or os.environ.get("BILIBILI_COOKIE", "").strip()
        if raw_cookie:
            self.session.headers["Cookie"] = raw_cookie

    def bootstrap(self) -> None:
        """Obtain standard buvid3/b_nut cookies from bilibili.com and WBI keys."""
        if "Cookie" not in self.session.headers:
            try:
                self.session.get("https://www.bilibili.com/", timeout=self.timeout)
            except requests.RequestException:
                pass

            if not self.session.cookies.get("buvid3"):
                try:
                    spi = self.session.get(
                        "https://api.bilibili.com/x/frontend/finger/spi",
                        timeout=self.timeout,
                    )
                    if spi.ok:
                        data = spi.json().get("data") or {}
                        if data.get("b_3"):
                            self.session.cookies.set("buvid3", data["b_3"], domain=".bilibili.com")
                        if data.get("b_4"):
                            self.session.cookies.set("buvid4", data["b_4"], domain=".bilibili.com")
                except requests.RequestException:
                    pass

        self._refresh_wbi_keys()

    def _refresh_wbi_keys(self) -> None:
        resp = self.session.get(
            "https://api.bilibili.com/x/web-interface/nav",
            timeout=self.timeout,
        )
        resp.raise_for_status()
        payload = resp.json()
        wbi_img = (payload.get("data") or {}).get("wbi_img") or {}
        img_url = wbi_img.get("img_url", "")
        sub_url = wbi_img.get("sub_url", "")
        if not img_url or not sub_url:
            raise RuntimeError(f"Failed to fetch WBI keys from nav API: code={payload.get('code')}")
        self._img_key = img_url.rsplit("/", 1)[-1].split(".")[0]
        self._sub_key = sub_url.rsplit("/", 1)[-1].split(".")[0]

    def _ensure_keys(self) -> tuple[str, str]:
        if not self._img_key or not self._sub_key:
            self.bootstrap()
        assert self._img_key and self._sub_key
        return self._img_key, self._sub_key

    def _get_json_with_retry(
        self,
        url: str,
        *,
        params: dict[str, Any] | None = None,
        max_retries: int = 3,
    ) -> dict[str, Any]:
        """GET JSON with exponential backoff + jitter on transient/risk-control errors."""
        last_exc: Exception | None = None
        for attempt in range(max_retries + 1):
            try:
                resp = self.session.get(url, params=params, timeout=self.timeout)
                if resp.status_code in RISK_CONTROL_HTTP_CODES:
                    raise BilibiliRiskControlError(
                        f"HTTP {resp.status_code} rate-limit/risk-control on {url}"
                    )
                if resp.status_code >= 500:
                    raise requests.HTTPError(f"HTTP {resp.status_code}", response=resp)
                resp.raise_for_status()
                payload = resp.json()
                code = payload.get("code")
                if code in RISK_CONTROL_BILI_CODES:
                    raise BilibiliRiskControlError(
                        f"Bilibili code={code} ({payload.get('message', 'risk control')})"
                    )
                return payload
            except BilibiliRiskControlError as exc:
                last_exc = exc
                if attempt >= max_retries:
                    raise
                delay = (2.0 * (2**attempt)) + random.uniform(0.6, 2.0)
                print(f"[backoff] {exc}; retrying in {delay:.1f}s (attempt {attempt + 1}/{max_retries})")
                time.sleep(delay)
                # Refresh anonymous cookies & WBI keys before retrying
                if "Cookie" not in self.session.headers:
                    try:
                        self.bootstrap()
                    except Exception:  # noqa: BLE001
                        pass
            except (requests.RequestException, ValueError) as exc:
                last_exc = exc
                if attempt >= max_retries:
                    raise
                delay = (1.5 * (2**attempt)) + random.uniform(0.4, 1.4)
                print(f"[retry] network/parse error ({exc}); retrying in {delay:.1f}s")
                time.sleep(delay)
        assert last_exc is not None
        raise last_exc

    def search_videos(
        self,
        keyword: str,
        *,
        order: str = "pubdate",
        page: int = 1,
        page_size: int = 20,
        tids: int = 0,
    ) -> list[dict[str, Any]]:
        """Search Bilibili videos via /x/web-interface/search/type with WBI fallback & retry."""
        img_key, sub_key = self._ensure_keys()
        params: dict[str, Any] = {
            "search_type": "video",
            "keyword": keyword,
            "order": order,
            "page": page,
            "page_size": page_size,
        }
        if tids:
            params["tids"] = tids

        # Classic search/type works reliably with homepage buvid3+b_nut cookies;
        # fall back to WBI-signed search/type if needed.
        payload = self._get_json_with_retry(
            "https://api.bilibili.com/x/web-interface/search/type",
            params=params,
            max_retries=2,
        )
        result = (payload.get("data") or {}).get("result")
        if payload.get("code") == 0 and isinstance(result, list):
            return result

        signed = sign_wbi_params(params, img_key, sub_key)
        payload2 = self._get_json_with_retry(
            "https://api.bilibili.com/x/web-interface/wbi/search/type",
            params=signed,
            max_retries=2,
        )
        code = payload2.get("code")
        if code != 0:
            raise RuntimeError(
                f"Bilibili search failed (code={code}): {payload2.get('message', 'unknown error')}"
            )
        return (payload2.get("data") or {}).get("result") or []

    def get_video_detail(self, bvid: str) -> dict[str, Any] | None:
        """Fetch full video detail + tags in a single call via /x/web-interface/view/detail."""
        payload = self._get_json_with_retry(
            "https://api.bilibili.com/x/web-interface/view/detail",
            params={"bvid": bvid},
            max_retries=3,
        )
        if payload.get("code") != 0:
            return None
        data = payload.get("data") or {}
        view = data.get("View") or {}
        tags = [t.get("tag_name", "") for t in (data.get("Tags") or []) if t.get("tag_name")]
        if not view:
            return None
        return {
            "view": view,
            "tags": tags,
        }
