"""Unit tests for the Minecraft modpack release precision filter."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

CRAWLER_DIR = Path(__file__).resolve().parent.parent
if str(CRAWLER_DIR) not in sys.path:
    sys.path.insert(0, str(CRAWLER_DIR))

from filter_engine import evaluate_video, prefilter_search_title  # noqa: E402


@pytest.mark.parametrize(
    "title,desc,tags,expected_versions,expected_loaders",
    [
        (
            "【我的世界】历时半年原创科技魔法整合包《星辰工坊》正式发布！1.20.1 Forge",
            "整合包下载见置顶评论，提供夸克网盘与CurseForge链接，推荐内存6G，含机械动力与新生魔艺。",
            ["我的世界", "整合包", "机械动力"],
            ["1.20.1"],
            ["Forge"],
        ),
        (
            "MC 1.21.1 NeoForge 魔改整合包《深渊纪元》公测发布，免费下载！",
            "已上架Modrinth与MC百科，完整任务线+史诗战斗RPG冒险，交流群号123456。",
            ["Minecraft", "整合包发布"],
            ["1.21.1"],
            ["NeoForge"],
        ),
        (
            "【MC整合包开源】我的世界1.19.2 Fabric轻量养老种田整合包 v1.4 正式版发布",
            "下载地址：https://pan.quark.cn/s/xxxx 提取码1234，整合包支持联机开黑。",
            ["我的世界整合包", "养老"],
            ["1.19.2"],
            ["Fabric"],
        ),
        (
            "我的世界空岛整合包《天际工厂》汉化发布！1.16.5 Forge 深度魔改",
            "汉化补丁与完整一键包在123云盘和爱发电免费自取，内含更新日志。",
            ["我的世界", "空岛整合包"],
            ["1.16.5"],
            ["Forge"],
        ),
    ],
)
def test_accepts_true_modpack_releases(title, desc, tags, expected_versions, expected_loaders):
    assert prefilter_search_title(title) is True
    res = evaluate_video(title, desc, tags, "单机游戏")
    assert res.status == "accepted", f"Expected accepted, got {res}"
    assert res.score >= 60
    assert res.mc_versions == expected_versions
    assert res.loaders == expected_loaders
    assert len(res.download_channels) >= 1


@pytest.mark.parametrize(
    "title,desc,tags",
    [
        # Let's play / episodes
        (
            "【我的世界】爆肝玩最新科技整合包！第1期 开局一把木镐",
            "本期试玩机械动力整合包，喜欢记得一键三连！",
            ["我的世界", "整合包", "实况"],
        ),
        (
            "我的世界极限恐怖整合包生存100天！一口气看完",
            "挑战1.20.1僵尸末日整合包100天生存！",
            ["我的世界", "100天"],
        ),
        (
            "MC魔改整合包生存实况 EP03：自动化产线建成",
            "这个整合包真好玩，评论区聊聊你的玩法",
            ["Minecraft", "生存实况"],
        ),
        # Multi-pack compilations
        (
            "2026年必玩的5款我的世界神级整合包盘点！每一款都超好玩",
            "今天给大家推荐5款高分MC整合包，附带夸克网盘合集。",
            ["我的世界", "整合包推荐"],
        ),
        (
            "TOP10 我的世界最受欢迎RPG整合包排行榜",
            "盘点CurseForge下载量最高的整合包。",
            ["我的世界", "整合包"],
        ),
        # Installation / troubleshooting tutorials
        (
            "我的世界整合包怎么安装？PCL2导入整合包闪退报错解决教程",
            "手把手教你如何安装1.20.1 Forge整合包并解决内存崩溃。",
            ["我的世界", "教程"],
        ),
        # Generic Minecraft video without modpack release
        (
            "我的世界1.21新版本更新了什么？全特性抢先看",
            "介绍原版最新快照特性。",
            ["我的世界"],
        ),
        # Non-MC game modpack
        (
            "上古卷轴5 终极画质整合包正式发布！夸克网盘免费下载",
            "老滚5 2000个mod一键整合包发布。",
            ["上古卷轴5", "整合包"],
        ),
        # Just mentions modpack + version without release intent or download
        (
            "我的世界 1.20.1 Forge 整合包风景展示",
            "用光影拍了一段风景混剪。",
            ["我的世界", "整合包"],
        ),
        # Single mod showcase mentioning modpack in description
        (
            "本来只想做个铁傀儡，结果MC机械动力附属BOSS模组齿轮巨人太强了",
            "已发布CurseForge下载，1.20.1 Forge，可自由加入你的整合包。",
            ["我的世界", "机械动力", "模组"],
        ),
    ],
)
def test_rejects_noise_videos(title, desc, tags):
    res = evaluate_video(title, desc, tags, "单机游戏")
    assert res.status == "rejected", f"Expected rejected for '{title}', got {res}"
