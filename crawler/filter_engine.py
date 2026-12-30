"""Precision filter & metadata extractor for Minecraft Modpack RELEASE videos on Bilibili.

Design goal:
- Keep true Minecraft modpack release/open-source/beta/update-release videos.
- Aggressively reject Let's Play episodes, 100-day challenges, top-N compilations,
  installation/crash tutorials, and non-Minecraft modpacks.
- Route borderline videos (score 40..59) to optional LLM review (gray_zone).
"""

from __future__ import annotations

import html
import re
from dataclasses import dataclass, field
from typing import Any

# --- HTML & text cleanup ---
HTML_TAG_RE = re.compile(r"<[^>]+>")
WHITESPACE_RE = re.compile(r"\s+")

# --- Topic gates ---
MC_TOPIC_RE = re.compile(
    r"(我的世界|minecraft|(?<![a-zA-Z])mc(?![a-zA-Z]))",
    re.IGNORECASE,
)
MODPACK_TOPIC_RE = re.compile(
    r"(整合包|modpack|懒人包|一键包|客户端整合|整合端)",
    re.IGNORECASE,
)
NON_MC_GAME_RE = re.compile(
    r"(迷你世界|泰拉瑞亚|terraria|饥荒|上古卷轴|老滚|辐射4|模拟人生|sims\d*|gta5?|赛博朋克|原神|星露谷|幻兽帕鲁|环世界|rimworld|方舟|求生之路|绝地求生|csgo|cs2|我的世界地下城)",
    re.IGNORECASE,
)

# --- Strong negative patterns (evaluated primarily on TITLE) ---
LETS_PLAY_TITLE_RE = re.compile(
    r"(第\s*[0-9一二三四五六七八九十百两]+\s*[期集话章幕]"
    r"|\bep\.?\s*\d+\b"
    r"|(?<![a-zA-Z])p\d+(?![a-zA-Z0-9])"
    r"|#\s*\d+"
    r"|实况|生存日记|生存实况|生存系列|生存第|百日生存|100天|一百天"
    r"|一口气看完|一口气通关|速通|录播|直播回放|联机日常|开荒实况|开荒第"
    r"|试玩体验|游玩实况|全流程实况|单人实况|双人实况|多人实况|整活日常)",
    re.IGNORECASE,
)
COMPILATION_TITLE_RE = re.compile(
    r"(盘点|推荐\s*[0-9一二三四五六七八九十]+\s*款|[0-9一二三四五六七八九十]+\s*款.*整合包"
    r"|top\s*\d+|排行榜|整合包推荐|必玩整合包|宝藏整合包|神级整合包合集|整合包合集推荐"
    r"|值得玩.*整合包|最好玩.*整合包|大合集)",
    re.IGNORECASE,
)
TUTORIAL_TITLE_RE = re.compile(
    r"(怎么安装|安装教程|如何安装|怎么导入|导入教程|怎么下载整合包|下载教程"
    r"|闪退|报错|崩溃解决|崩溃修复|帧率优化教程|配置要求|联机教程|开服教程"
    r"|保姆级教程|新手教程|游玩指南|攻略教学|从零开始教)",
    re.IGNORECASE,
)

# --- Positive release intent signals ---
TITLE_STRONG_RELEASE_RE = re.compile(
    r"(整合包发布|发布整合包|正式发布|首发|公测|内测|开源|原创整合包|自制整合包"
    r"|魔改整合包|汉化发布|整合包重制|整合包更新|正式版发布|整合包上线|免费发布"
    r"|整合包开源|整合包首测|全新自制|自制mc整合包|原创mc整合包)",
    re.IGNORECASE,
)
TITLE_MEDIUM_RELEASE_RE = re.compile(
    r"(发布|正式版|公测版|内测版|测试版|重制版|整合包分享|整合包下载|免费下载"
    r"|免费分享|自取|已上架|\bv\d+\.\d+|\bbeta\b|\balpha\b|\brc\d*\b"
    r"|全新整合包|历时.*制作|爆肝.*制作|做了.*整合包|打造.*整合包|制作了.*整合包"
    r"|手搓.*整合包|更新日志|大更新|汉化版|重置版)",
    re.IGNORECASE,
)
DESC_RELEASE_RE = re.compile(
    r"(整合包发布|正式发布|开源|公测|内测|自制整合包|原创整合包|魔改整合包"
    r"|更新日志|更新内容|核心模组|模组列表|推荐内存|内存分配|导入方法|安装说明"
    r"|已上架|免费下载|整合包下载|下载地址|下载链接|获取方式)",
    re.IGNORECASE,
)

# --- Download / acquisition channels (metadata tags only, never external clickable links) ---
DOWNLOAD_CHANNEL_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("夸克网盘", re.compile(r"(夸克|pan\.quark\.cn)", re.IGNORECASE)),
    ("百度网盘", re.compile(r"(百度网盘|度盘|pan\.baidu\.com)", re.IGNORECASE)),
    ("123云盘", re.compile(r"(123云盘|123pan)", re.IGNORECASE)),
    ("蓝奏云", re.compile(r"(蓝奏|lanzou)", re.IGNORECASE)),
    ("阿里云盘", re.compile(r"(阿里云盘|alipan|aliyundrive)", re.IGNORECASE)),
    ("CurseForge", re.compile(r"curseforge", re.IGNORECASE)),
    ("Modrinth", re.compile(r"modrinth", re.IGNORECASE)),
    ("MC百科", re.compile(r"(mc百科|mcmod)", re.IGNORECASE)),
    ("爱发电", re.compile(r"(爱发电|afdian)", re.IGNORECASE)),
    ("GitHub/Gitee", re.compile(r"(github\.com|gitee\.com)", re.IGNORECASE)),
    ("置顶评论自取", re.compile(r"(置顶评论|评论区自取|评论区获取|评论区置顶|见置顶)", re.IGNORECASE)),
    ("交流群获取", re.compile(r"(交流群|群号|qq群|粉丝群|反馈群|整合包群)", re.IGNORECASE)),
    ("简介网盘/链接", re.compile(r"(提取码|下载链接|下载地址|网盘链接|简介自取)", re.IGNORECASE)),
]

# --- MC version & loader extractors ---
MC_VERSION_RE = re.compile(r"(?<!\d)(1\.(?:7\.10|12\.2|14\.4|15\.2|16\.[1-5]|17\.1|18\.[12]|19\.[2-4]|20\.[1-6]|21(?:\.[1-5])?))(?!\d)")
MC_MAJOR_VERSION_RE = re.compile(r"(?<!\d)(1\.(?:12|16|18|19|20|21))(?!\.\d|\d)")

LOADER_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("NeoForge", re.compile(r"(?<![a-zA-Z])neoforge(?![a-zA-Z])", re.IGNORECASE)),
    ("Forge", re.compile(r"(?<![a-zA-Z])forge(?![a-zA-Z])", re.IGNORECASE)),
    ("Fabric", re.compile(r"(?<![a-zA-Z])fabric(?![a-zA-Z])", re.IGNORECASE)),
    ("Quilt", re.compile(r"(?<![a-zA-Z])quilt(?![a-zA-Z])", re.IGNORECASE)),
]

GAMEPLAY_TAG_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("科技工业", re.compile(r"(科技|工业|机械动力|create|格雷|gregtech|mekanism|ae2|应用能源|自动化|太空|星系)", re.IGNORECASE)),
    ("魔法奇幻", re.compile(r"(魔法|神秘时代|植物魔法|血魔法|新生魔艺|巫术|魔导|奇幻|魔幻)", re.IGNORECASE)),
    ("RPG冒险", re.compile(r"(rpg|冒险|地牢|boss|刷宝|魂类|史诗战斗|epic\s*fight|肉鸽|roguelike|探索|地下城|拔刀剑)", re.IGNORECASE)),
    ("空岛生存", re.compile(r"(空岛|skyblock|单方块|石界|stoneblock|海洋空岛|孤岛)", re.IGNORECASE)),
    ("养老种田", re.compile(r"(养老|种田|休闲|农夫乐事|建筑|风景|治愈|温馨|田园|模拟殖民地)", re.IGNORECASE)),
    ("恐怖求生", re.compile(r"(恐怖|惊悚|僵尸|丧尸|末日|求生|硬核|写实生存|群峦|寄生虫|黑暗|克苏鲁)", re.IGNORECASE)),
    ("魔改专家", re.compile(r"(魔改|专家|高难|受苦|硬核魔改|任务线|ftb|深度魔改|联动魔改)", re.IGNORECASE)),
    ("原版增强", re.compile(r"(原版增强|类原版|vanilla\+|轻度|原版拓展|生电|红石|原版向)", re.IGNORECASE)),
    ("轻量优化", re.compile(r"(轻量|低配|渣机|高帧率|优化包|核显|极简|流畅)", re.IGNORECASE)),
    ("联机向", re.compile(r"(联机|多人|开黑|服务器|服主|好友联机|双人)", re.IGNORECASE)),
    ("剧情任务", re.compile(r"(剧情|任务书|主线|故事|章节任务|ftb任务)", re.IGNORECASE)),
    ("枪械现代", re.compile(r"(枪械|现代战争|tacz|永恒枪械|载具|战车|都市|射击)", re.IGNORECASE)),
    ("宝可梦/动漫", re.compile(r"(宝可梦|cobblemon|pixelmon|二次元|车万|东方|动漫|火影|鬼灭|龙珠)", re.IGNORECASE)),
]

ORIGINAL_RE = re.compile(
    r"(原创|自制|历时.*制作|爆肝.*制作|手搓|独立制作|魔改|重置版|重制版|作者本人)",
    re.IGNORECASE,
)

BRACKET_NAME_RE = re.compile(r"《([^》]{2,32})》")


@dataclass
class FilterDecision:
    status: str  # "accepted" | "gray_zone" | "rejected"
    score: int
    reasons: list[str] = field(default_factory=list)
    pack_name: str = ""
    mc_versions: list[str] = field(default_factory=list)
    loaders: list[str] = field(default_factory=list)
    gameplay_tags: list[str] = field(default_factory=list)
    download_channels: list[str] = field(default_factory=list)
    is_original: bool = False


def clean_text(raw: str | None) -> str:
    if not raw:
        return ""
    unescaped = html.unescape(raw)
    no_tags = HTML_TAG_RE.sub("", unescaped)
    return WHITESPACE_RE.sub(" ", no_tags).strip()


def extract_pack_name(title: str) -> str:
    match = BRACKET_NAME_RE.search(title)
    if match:
        return match.group(1).strip()
    # Fallback: strip common decorators to keep a readable short title
    short = re.sub(r"【[^】]{1,16}】", "", title)
    short = re.sub(r"\[[^\]]{1,16}\]", "", short)
    short = re.sub(r"(我的世界|minecraft|mc|整合包|发布|下载|免费|分享|公测|内测|正式版|开源)", "", short, flags=re.IGNORECASE)
    short = re.sub(r"[!！?？|｜/\\\-—_~·]+", " ", short).strip()
    if 2 <= len(short) <= 28:
        return short
    return title[:28].strip()


def extract_versions(text: str) -> list[str]:
    versions = set(MC_VERSION_RE.findall(text))
    if not versions:
        for major in MC_MAJOR_VERSION_RE.findall(text):
            versions.add(f"{major}.x")
    # Sort newest first
    def ver_key(v: str) -> tuple[int, int, int]:
        parts = v.replace(".x", ".0").split(".")
        nums = [int(p) if p.isdigit() else 0 for p in parts]
        while len(nums) < 3:
            nums.append(0)
        return (nums[0], nums[1], nums[2])

    return sorted(versions, key=ver_key, reverse=True)


def extract_loaders(text: str) -> list[str]:
    found: list[str] = []
    for name, pattern in LOADER_PATTERNS:
        if pattern.search(text):
            found.append(name)
    return found


def extract_gameplay_tags(text: str) -> list[str]:
    tags: list[str] = []
    for name, pattern in GAMEPLAY_TAG_PATTERNS:
        if pattern.search(text):
            tags.append(name)
    return tags[:5]


def extract_download_channels(text: str) -> list[str]:
    channels: list[str] = []
    for name, pattern in DOWNLOAD_CHANNEL_PATTERNS:
        if pattern.search(text):
            channels.append(name)
    return channels


def prefilter_search_title(title: str) -> bool:
    """Fast title check before spending a /view/detail API call."""
    cleaned = clean_text(title)
    if not cleaned:
        return False
    if NON_MC_GAME_RE.search(cleaned) and not re.search(r"(我的世界|minecraft)", cleaned, re.IGNORECASE):
        return False
    # Reject obvious multi-pack compilations and pure tutorials immediately
    if COMPILATION_TITLE_RE.search(cleaned):
        return False
    if TUTORIAL_TITLE_RE.search(cleaned) and not TITLE_STRONG_RELEASE_RE.search(cleaned):
        return False
    if LETS_PLAY_TITLE_RE.search(cleaned) and not TITLE_STRONG_RELEASE_RE.search(cleaned):
        return False
    return True


def evaluate_video(
    title: str,
    description: str = "",
    bili_tags: list[str] | None = None,
    tname: str = "",
) -> FilterDecision:
    """Evaluate whether a Bilibili video is a Minecraft Modpack RELEASE video."""
    c_title = clean_text(title)
    c_desc = clean_text(description)
    c_tags = " ".join(bili_tags or [])
    combined = f"{c_title}\n{c_desc}\n{c_tags}"

    reasons: list[str] = []

    # 1. Hard topic gate: must be Minecraft + Modpack
    if not MC_TOPIC_RE.search(combined):
        return FilterDecision("rejected", 0, ["未命中《我的世界》主题"])
    if not MODPACK_TOPIC_RE.search(combined):
        return FilterDecision("rejected", 0, ["未命中整合包主题"])
    if NON_MC_GAME_RE.search(c_title) and not re.search(r"(我的世界|minecraft)", c_title, re.IGNORECASE):
        return FilterDecision("rejected", 0, ["标题指向非 MC 游戏"])
    # Reject single-mod / shader / resourcepack / standalone tool videos whose title doesn't mention modpack
    if not MODPACK_TOPIC_RE.search(c_title) and re.search(
        r"(模组|光影|材质包|资源包|数据包|地图|编辑器|联机工具|不用开服务器)",
        c_title,
        re.IGNORECASE,
    ):
        return FilterDecision("rejected", 15, ["标题指向单个模组/光影/工具而非整合包"])
    if re.search(r"(整合包体验|AI\s*Agent|Skill)", c_title, re.IGNORECASE):
        return FilterDecision("rejected", 15, ["标题指向整合包体验或外围开发工具"])

    # 2. Strong negative checks on title
    has_strong_title_release = bool(TITLE_STRONG_RELEASE_RE.search(c_title))
    has_medium_title_release = bool(TITLE_MEDIUM_RELEASE_RE.search(c_title))
    has_desc_release = bool(DESC_RELEASE_RE.search(c_desc))

    if COMPILATION_TITLE_RE.search(c_title):
        return FilterDecision("rejected", 5, ["标题为多包盘点/推荐合集"])

    if TUTORIAL_TITLE_RE.search(c_title) and not has_strong_title_release:
        return FilterDecision("rejected", 10, ["标题为安装/报错/联机教程"])

    if LETS_PLAY_TITLE_RE.search(c_title):
        if not has_strong_title_release:
            return FilterDecision("rejected", 12, ["标题为实况/连载/百日挑战视频"])
        # Even with a release word, penalize heavily because let's plays often say "原创整合包实况EP1"
        negative_penalty = -35
        reasons.append("标题含实况/剧集词(-35)")
    else:
        negative_penalty = 0

    # 3. Positive scoring
    score = 0

    if has_strong_title_release:
        score += 42
        reasons.append("标题强发布意图(+42)")
    elif has_medium_title_release:
        score += 26
        reasons.append("标题发布/版本意图(+26)")

    download_channels = extract_download_channels(combined)
    if download_channels:
        # Real download platforms weigh more than generic mentions
        concrete = [c for c in download_channels if c not in ("置顶评论自取", "交流群获取", "简介网盘/链接")]
        if concrete:
            score += 28
            reasons.append(f"含具体获取平台:{','.join(concrete[:2])}(+28)")
        else:
            score += 20
            reasons.append(f"含获取指引:{','.join(download_channels[:2])}(+20)")

    if has_desc_release:
        score += 14
        reasons.append("简介含发布/更新说明(+14)")

    mc_versions = extract_versions(combined)
    if mc_versions:
        score += 10
        reasons.append(f"含MC版本:{mc_versions[0]}(+10)")

    loaders = extract_loaders(combined)
    if loaders:
        score += 6
        reasons.append(f"含加载器:{loaders[0]}(+6)")

    # Slight boost if in 单机游戏 / 网络游戏 / 电子竞技 / 我的世界 相关分区
    if tname and any(k in tname for k in ("单机", "网络游戏", "我的世界", "游戏")):
        score += 4

    score = max(0, min(100, score + negative_penalty))

    # Hard requirement: must have at least one genuine release or download signal
    has_release_evidence = has_strong_title_release or has_medium_title_release or has_desc_release or bool(download_channels)
    if not has_release_evidence:
        return FilterDecision("rejected", min(score, 25), reasons + ["缺少发布或下载获取证据"])

    # If ONLY has MC version + loader + generic "整合包" without title release intent or download channel, reject
    if not (has_strong_title_release or has_medium_title_release) and not download_channels:
        score = min(score, 38)
        reasons.append("缺少标题发布词与获取渠道")

    if score >= 60:
        status = "accepted"
    elif score >= 40:
        status = "gray_zone"
    else:
        status = "rejected"

    gameplay_tags = extract_gameplay_tags(combined)
    is_original = bool(ORIGINAL_RE.search(c_title) or ORIGINAL_RE.search(c_desc[:260]))
    pack_name = extract_pack_name(c_title)

    return FilterDecision(
        status=status,
        score=score,
        reasons=reasons,
        pack_name=pack_name,
        mc_versions=mc_versions,
        loaders=loaders,
        gameplay_tags=gameplay_tags,
        download_channels=download_channels,
        is_original=is_original,
    )


def format_duration(seconds: int) -> str:
    if seconds <= 0:
        return "00:00"
    h, rem = divmod(seconds, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def build_modpack_record(view: dict[str, Any], tags: list[str], decision: FilterDecision) -> dict[str, Any]:
    stat = view.get("stat") or {}
    owner = view.get("owner") or {}
    pic = str(view.get("pic") or "")
    if pic.startswith("http://"):
        pic = "https://" + pic[len("http://"):]
    elif pic.startswith("//"):
        pic = "https:" + pic

    face = str(owner.get("face") or "")
    if face.startswith("http://"):
        face = "https://" + face[len("http://"):]
    elif face.startswith("//"):
        face = "https:" + face

    return {
        "bvid": str(view.get("bvid") or ""),
        "aid": int(view.get("aid") or 0),
        "title": clean_text(view.get("title")),
        "packName": decision.pack_name,
        "description": clean_text(view.get("desc"))[:600],
        "cover": pic,
        "duration": int(view.get("duration") or 0),
        "durationText": format_duration(int(view.get("duration") or 0)),
        "pubdate": int(view.get("pubdate") or 0),
        "tname": str(view.get("tname") or ""),
        "author": {
            "mid": int(owner.get("mid") or 0),
            "name": str(owner.get("name") or ""),
            "face": face,
        },
        "stats": {
            "view": int(stat.get("view") or 0),
            "like": int(stat.get("like") or 0),
            "favorite": int(stat.get("favorite") or 0),
            "coin": int(stat.get("coin") or 0),
            "reply": int(stat.get("reply") or 0),
        },
        "mcVersions": decision.mc_versions,
        "loaders": decision.loaders,
        "gameplayTags": decision.gameplay_tags,
        "downloadChannels": decision.download_channels,
        "biliTags": tags[:10],
        "isOriginal": decision.is_original,
        "releaseScore": decision.score,
        "releaseReasons": decision.reasons,
    }
