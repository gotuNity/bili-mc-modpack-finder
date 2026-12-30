"""Main crawler script: fetch, filter, merge, and save Minecraft modpack release videos."""

from __future__ import annotations

import argparse
import json
import random
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

# Ensure local crawler imports work regardless of CWD
CRAWLER_DIR = Path(__file__).resolve().parent
ROOT_DIR = CRAWLER_DIR.parent
if str(CRAWLER_DIR) not in sys.path:
    sys.path.insert(0, str(CRAWLER_DIR))

from filter_engine import (  # noqa: E402
    TITLE_STRONG_RELEASE_RE,
    build_modpack_record,
    clean_text,
    evaluate_video,
    prefilter_search_title,
)
from llm_reviewer import is_llm_enabled, review_gray_zone_candidate  # noqa: E402
from wbi import BilibiliClient, BilibiliRiskControlError  # noqa: E402

# Release-focused search queries (paired with order)
# Exact-phrase no-space queries ("MC整合包发布", "我的世界整合包发布") come first for highest signal.
SEARCH_QUERIES: list[tuple[str, str]] = [
    ("MC整合包发布", "pubdate"),
    ("MC整合包发布", "totalrank"),
    ("MC整合包发布", "stow"),
    ("我的世界整合包发布", "pubdate"),
    ("我的世界 整合包 发布", "pubdate"),
    ("MC 自制整合包 发布", "pubdate"),
    ("我的世界 原创整合包 发布", "pubdate"),
    ("我的世界 整合包 正式版", "pubdate"),
    ("我的世界 整合包 公测", "pubdate"),
    ("我的世界 整合包 开源", "pubdate"),
    ("我的世界 整合包 更新", "pubdate"),
    ("我的世界 1.20.1 整合包 发布", "pubdate"),
    ("我的世界 1.21 整合包 发布", "pubdate"),
    ("我的世界 魔改整合包 发布", "pubdate"),
    ("我的世界 整合包 汉化 发布", "pubdate"),
]


def load_existing(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data.get("items") or []
    except Exception:  # noqa: BLE001
        return []


def parse_since_ts(since_str: str | None) -> int | None:
    if not since_str:
        return None
    dt = datetime.strptime(since_str.strip(), "%Y-%m-%d").replace(
        tzinfo=timezone(timedelta(hours=8))
    )
    return int(dt.timestamp())


def run_crawl(
    *,
    max_pages: int = 2,
    max_details: int = 60,
    refresh_existing: int = 8,
    max_items: int = 500,
    since_ts: int | None = None,
    output_path: Path = ROOT_DIR / "data" / "modpacks.json",
    snapshot_path: Path = ROOT_DIR / "public" / "data" / "modpacks.json",
    merge_existing: bool = True,
) -> dict[str, Any]:
    client = BilibiliClient()
    client.bootstrap()

    accepted_map: dict[str, dict[str, Any]] = {}
    if merge_existing:
        for old in load_existing(output_path):
            bvid = old.get("bvid")
            if bvid:
                accepted_map[bvid] = old

    strong_candidates: list[str] = []
    normal_candidates: list[str] = []
    seen_bvids: set[str] = set()
    total_search_hits = 0
    consecutive_risk_errors = 0
    circuit_tripped = False

    for keyword, order in SEARCH_QUERIES:
        if circuit_tripped:
            break
        # When doing a --since backfill, paginate deeper on the primary exact-phrase pubdate queries
        query_max_pages = max_pages
        if since_ts and order == "pubdate" and keyword in ("MC整合包发布", "我的世界整合包发布"):
            query_max_pages = max(max_pages, 15)
        for page in range(1, query_max_pages + 1):
            try:
                results = client.search_videos(keyword, order=order, page=page, page_size=20)
                consecutive_risk_errors = 0
            except BilibiliRiskControlError as exc:
                consecutive_risk_errors += 1
                print(f"[risk] search blocked ({keyword}, {order}, p{page}): {exc}")
                if consecutive_risk_errors >= 3:
                    print("[circuit] 3 consecutive risk-control errors — stopping search early.")
                    circuit_tripped = True
                    break
                time.sleep(random.uniform(3.0, 5.5))
                continue
            except Exception as exc:  # noqa: BLE001
                print(f"[warn] search failed ({keyword}, {order}, p{page}): {exc}")
                time.sleep(1.5)
                continue

            total_search_hits += len(results)
            page_all_older = bool(since_ts and order == "pubdate" and results)
            for item in results:
                bvid = str(item.get("bvid") or "").strip()
                title = str(item.get("title") or "")
                pubdate = int(item.get("pubdate") or 0)
                if since_ts and pubdate and pubdate < since_ts:
                    continue
                page_all_older = False
                if not bvid or bvid in seen_bvids:
                    continue
                seen_bvids.add(bvid)
                if prefilter_search_title(title):
                    if TITLE_STRONG_RELEASE_RE.search(clean_text(title)):
                        strong_candidates.append(bvid)
                    else:
                        normal_candidates.append(bvid)

            time.sleep(random.uniform(0.7, 1.3))
            if page_all_older or not results:
                break
            if not since_ts and (len(strong_candidates) + len(normal_candidates)) >= max_details * 2:
                break

    # Prioritize titles that explicitly say "整合包发布/首发/公测/开源" first!
    candidate_bvids = strong_candidates + normal_candidates

    # Prioritize brand-new candidates; only refresh a small rolling slice of already-known items
    # so hourly runs stay lightweight (~10-25 API calls instead of 60+ every hour).
    brand_new = [b for b in candidate_bvids if b not in accepted_map]
    known_refresh = [b for b in candidate_bvids if b in accepted_map][:refresh_existing]
    inspect_queue = (brand_new + known_refresh)[:max_details]

    print(
        f"[crawl] search hits={total_search_hits}, unique={len(seen_bvids)}, "
        f"new={len(brand_new)}, refresh={len(known_refresh)}, inspecting={len(inspect_queue)}"
    )

    llm_active = is_llm_enabled()
    print(f"[crawl] LLM gray-zone reviewer: {'ENABLED' if llm_active else 'DISABLED (rule-only)'}")

    new_accepted = 0
    gray_count = 0
    rejected_count = 0
    inspected_count = 0

    for idx, bvid in enumerate(inspect_queue, start=1):
        if circuit_tripped:
            break
        try:
            detail = client.get_video_detail(bvid)
            consecutive_risk_errors = 0
            inspected_count += 1
        except BilibiliRiskControlError as exc:
            consecutive_risk_errors += 1
            print(f"[risk] detail blocked for {bvid}: {exc}")
            if consecutive_risk_errors >= 3:
                print("[circuit] 3 consecutive risk-control errors — stopping detail fetch early.")
                circuit_tripped = True
                break
            time.sleep(random.uniform(3.0, 5.5))
            continue
        except Exception as exc:  # noqa: BLE001
            print(f"[warn] detail failed for {bvid}: {exc}")
            time.sleep(1.5)
            continue

        if not detail:
            continue

        view = detail["view"]
        tags = detail["tags"]
        title = str(view.get("title") or "")
        desc = str(view.get("desc") or "")
        tname = str(view.get("tname") or "")

        decision = evaluate_video(title, desc, tags, tname)
        if decision.status == "gray_zone":
            gray_count += 1
            if llm_active:
                decision = review_gray_zone_candidate(title, desc, tags, decision)

        if decision.status == "accepted":
            record = build_modpack_record(view, tags, decision)
            accepted_map[bvid] = record
            new_accepted += 1
            print(f"  [+] ({idx}/{len(inspect_queue)}) {bvid} [{decision.score}] {record['title'][:46]}")
        else:
            rejected_count += 1

        time.sleep(random.uniform(0.6, 1.2))

    # Protect existing dataset if a run was completely blocked by temporary risk control
    if not accepted_map:
        print("[warn] no items available after crawl; skipping write to avoid empty overwrite.")
        return {"total": 0, "items": []}

    # Sort by pubdate descending and cap total items
    items = sorted(
        accepted_map.values(),
        key=lambda x: (int(x.get("pubdate") or 0), int((x.get("stats") or {}).get("view") or 0)),
        reverse=True,
    )[:max_items]

    now_utc = datetime.now(timezone.utc)
    now_iso = now_utc.astimezone().isoformat(timespec="seconds")
    payload = {
        "schemaVersion": 1,
        "updatedAt": now_iso,
        "total": len(items),
        "meta": {
            "source": "bilibili-wbi-search",
            "llmReviewEnabled": llm_active,
            "lastRunStats": {
                "searchHits": total_search_hits,
                "inspected": inspected_count,
                "accepted": new_accepted,
                "grayZone": gray_count,
                "rejected": rejected_count,
                "circuitTripped": circuit_tripped,
            },
        },
        "items": items,
    }

    serialized = json.dumps(payload, ensure_ascii=False, indent=2)
    for target in (output_path, snapshot_path):
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(serialized, encoding="utf-8")

    # Write UTC hourly bucket file for zero-cache jsDelivr CDN reads & prune >36h buckets
    hourly_dir = output_path.parent / "hourly"
    hourly_dir.mkdir(parents=True, exist_ok=True)
    bucket_name = now_utc.strftime("%Y-%m-%d-%H") + ".json"
    (hourly_dir / bucket_name).write_text(serialized, encoding="utf-8")

    cutoff = now_utc - timedelta(hours=36)
    for old_file in hourly_dir.glob("*.json"):
        try:
            file_dt = datetime.strptime(old_file.stem, "%Y-%m-%d-%H").replace(tzinfo=timezone.utc)
            if file_dt < cutoff:
                old_file.unlink(missing_ok=True)
        except ValueError:
            pass

    print(
        f"[done] saved {len(items)} modpack release videos -> {output_path}, {snapshot_path}, "
        f"and {hourly_dir / bucket_name} "
        f"(new/updated={new_accepted}, gray={gray_count}, rejected={rejected_count})"
    )
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch Bilibili Minecraft modpack release videos.")
    parser.add_argument("--max-pages", type=int, default=2, help="Max search pages per query")
    parser.add_argument("--limit", type=int, default=80, help="Max video detail requests per run")
    parser.add_argument("--max-items", type=int, default=500, help="Max items kept in modpacks.json")
    parser.add_argument("--since", type=str, default=None, help="Only crawl videos published on/after YYYY-MM-DD (UTC+8)")
    parser.add_argument("--no-merge", action="store_true", help="Do not merge with previous modpacks.json")
    args = parser.parse_args()

    run_crawl(
        max_pages=args.max_pages,
        max_details=args.limit,
        max_items=args.max_items,
        since_ts=parse_since_ts(args.since),
        merge_existing=not args.no_merge,
    )


if __name__ == "__main__":
    main()
