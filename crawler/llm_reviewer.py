"""Optional Tier-2 LLM reviewer for gray-zone candidates (score 40..59).

Activated only when LLM_API_KEY is set in environment variables.
Compatible with any OpenAI-style chat completions endpoint (OpenAI, Gemini OpenAI-compat,
DeepSeek, SiliconFlow, etc.).
"""

from __future__ import annotations

import json
import os
from typing import Any

import requests

from filter_engine import FilterDecision

SYSTEM_PROMPT = """你是一名资深的《我的世界》(Minecraft) B站整合包审核员。
给定一个B站视频的标题、简介和标签，判断它是否是「整合包发布视频」（包括：原创/自制整合包首发、公测、内测、正式版发布、开源发布、汉化版发布、大版本更新发布）。

必须排除（is_modpack_release=false）：
- 整合包实况、生存系列、EP1/第1期、100天挑战、一口气看完、直播录播
- 多款整合包盘点、排行榜、合集推荐
- 安装教程、闪退报错修复、联机/开服教程
- 非《我的世界》游戏的整合包

只返回合法 JSON 对象，字段如下：
{
  "is_modpack_release": true/false,
  "confidence": 0-100的整数,
  "pack_name": "提取的整合包名称（简洁）",
  "mc_versions": ["1.20.1"],
  "loaders": ["Forge"],
  "gameplay_tags": ["科技工业", "RPG冒险"],
  "reason": "不超过20字的判定理由"
}
"""


def is_llm_enabled() -> bool:
    return bool(os.environ.get("LLM_API_KEY", "").strip())


def review_gray_zone_candidate(
    title: str,
    description: str,
    bili_tags: list[str],
    base_decision: FilterDecision,
) -> FilterDecision:
    api_key = os.environ.get("LLM_API_KEY", "").strip()
    if not api_key:
        return base_decision

    base_url = os.environ.get("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("LLM_MODEL", "gpt-4o-mini").strip()

    user_content = (
        f"标题：{title}\n"
        f"标签：{', '.join(bili_tags[:10])}\n"
        f"简介：{description[:450]}"
    )

    try:
        resp = requests.post(
            f"{base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_content},
                ],
            },
            timeout=25,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        parsed: dict[str, Any] = json.loads(content)
    except Exception as exc:  # noqa: BLE001
        print(f"[llm_reviewer] fallback to rule decision due to error: {exc}")
        return base_decision

    is_release = bool(parsed.get("is_modpack_release"))
    confidence = int(parsed.get("confidence") or 0)
    reason = str(parsed.get("reason") or "LLM复核")

    if is_release and confidence >= 70:
        return FilterDecision(
            status="accepted",
            score=max(base_decision.score, min(95, confidence)),
            reasons=base_decision.reasons + [f"LLM复核通过:{reason}"],
            pack_name=str(parsed.get("pack_name") or base_decision.pack_name),
            mc_versions=parsed.get("mc_versions") or base_decision.mc_versions,
            loaders=parsed.get("loaders") or base_decision.loaders,
            gameplay_tags=parsed.get("gameplay_tags") or base_decision.gameplay_tags,
            download_channels=base_decision.download_channels,
            is_original=base_decision.is_original,
        )

    return FilterDecision(
        status="rejected",
        score=min(base_decision.score, 35),
        reasons=base_decision.reasons + [f"LLM复核剔除:{reason}"],
        pack_name=base_decision.pack_name,
        mc_versions=base_decision.mc_versions,
        loaders=base_decision.loaders,
        gameplay_tags=base_decision.gameplay_tags,
        download_channels=base_decision.download_channels,
        is_original=base_decision.is_original,
    )
