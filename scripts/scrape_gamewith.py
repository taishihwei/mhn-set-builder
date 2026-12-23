#!/usr/bin/env python3
"""Fetch event-gear stat tables from GameWith into scripts/raw/gamewith/.

The official guide site (monsterhunternow.com/zh) does not list
event-exclusive weapons/armor, so those come from GameWith per-item pages
listed in scripts/event_gear.json. Each manifest entry with a "gamewith"
URL is fetched and its grade table parsed into raw/gamewith/<id>.json;
build_data.py merges the cache with the official data. Entries marked
"pending" or "manual" are skipped here (manual stats live in the manifest).

Run this after scrape.py/scrape_sp.py whenever official data is updated,
so event gear stays in sync (see docs/data-update.md).

Each cache file also records "nameJa", the item's Japanese name from the
page title, for the Japanese name overlay (scripts/build_locale.py).
`--names-only` prints id -> nameJa for every manifest entry with a
GameWith URL (including manual entries, whose stats are not fetched).
"""
import html
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
MANIFEST = HERE / "event_gear.json"
CACHE = HERE / "raw" / "gamewith"
UA = {"User-Agent": "Mozilla/5.0 (mhn-set-builder data update)"}
DELAY = 0.5  # be polite; GameWith is a fan site


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", "ignore")


def parse_name(page):
    """Japanese item name from the page title.

    Titles look like 【モンハンナウ】福運の竜槌のスキルと入手方法・強化素材【モンハンNow】.
    """
    m = re.search(r"<title>(.*?)</title>", page, re.S)
    if not m:
        return ""
    title = html.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip()
    m = re.search(r"】(.+?)のスキルと入手方法", title)
    return m.group(1).strip() if m else ""


def page_text(page):
    page = re.sub(r"<script.*?</script>", "", page, flags=re.S)
    page = re.sub(r"<style.*?</style>", "", page, flags=re.S)
    text = html.unescape(re.sub(r"<[^>]+>", " ", page))
    return re.sub(r"\s+", " ", text)


def tables(page):
    """Yield tables as lists of rows of cell texts."""
    page = re.sub(r"<script.*?</script>", "", page, flags=re.S)
    page = re.sub(r"<style.*?</style>", "", page, flags=re.S)
    for table in re.findall(r"<table.*?</table>", page, flags=re.S):
        rows = []
        for row in re.findall(r"<tr.*?</tr>", table, flags=re.S):
            cells = [
                html.unescape(re.sub(r"<[^>]+>", "", c)).strip()
                for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, flags=re.S)
            ]
            cells = [re.sub(r"\s+", " ", c) for c in cells]
            if any(cells):
                rows.append(cells)
        if rows:
            yield rows


def num(value):
    value = value.replace(",", "").replace("%", "").strip()
    if value in ("", "-", "−"):
        return None
    return int(value)


def parse_skills(cells):
    """Skill cells -> [[JP name, level], ...].

    GameWith packs skills as '防御Lv1', several in one cell
    ('ロックオンLv1見切りLv2'), or name/level in adjacent cells.
    """
    text = "".join(c.strip() for c in cells)
    skills = [[name.strip(), int(level)] for name, level in re.findall(r"(.+?)Lv(\d+)", text)]
    if skills:
        return [[name, level] for name, level in skills if name and name != "-"]
    return [[text, 1]] if text and text != "-" else []


def parse_weapon(page):
    """Grade table: 攻撃|会心|属性|SP|装備スキル, one row per grade + G10 Lv5."""
    for rows in tables(page):
        flat = [c for row in rows for c in row]
        if "攻撃" not in flat or "装備スキル" not in flat:
            continue
        grades, top = [], None
        for row in rows:
            if not row:
                continue
            top_match = re.fullmatch(r"(\d+)Lv5", row[0].replace(" ", ""))
            if top_match:
                # ['10Lv5', attack, crit%, element, LvSP, skills...]
                top = {
                    "g": int(top_match.group(1)),
                    "attack": num(row[1]),
                    "critical": num(row[2]) or 0,
                    "elementAttack": num(row[3]) or 0,
                    "spLevel": int(row[4][2:]) if row[4].startswith("Lv") else None,
                    "skills": parse_skills(row[5:]),
                }
                continue
            if not row[0].isdigit():
                continue
            # [grade, attack, crit, element, LvSP, skills...]
            grades.append(
                {
                    "g": int(row[0]),
                    "attack": num(row[1]),
                    "critical": num(row[2]) or 0,
                    "elementAttack": num(row[3]) or 0,
                    "spLevel": int(row[4][2:]) if len(row) > 4 and row[4].startswith("Lv") else None,
                    "skills": parse_skills(row[5:]),
                }
            )
        if grades:
            return {"kind": "weapon", "grades": grades, "top": top}
    raise ValueError("weapon grade table not found")


def parse_armor(page):
    """Grade table: 防御力|スキル, rows グレードN|lo〜hi|skills...; plus slots."""
    for rows in tables(page):
        flat = [c for row in rows for c in row]
        if "防御力" not in flat:
            continue
        grades = []
        for row in rows:
            m = re.fullmatch(r"グレード(\d+)", row[0]) if row else None
            if not m or len(row) < 2:
                continue
            rng = re.match(r"(\d+)[〜～~](\d+)", row[1].replace(",", ""))
            single = re.fullmatch(r"(\d+)", row[1].replace(",", ""))
            if not rng and not single:
                continue
            lo = int(rng.group(1)) if rng else int(single.group(1))
            hi = int(rng.group(2)) if rng else lo
            grades.append(
                {
                    "g": int(m.group(1)),
                    "defenseRange": [lo, hi],
                    "skills": parse_skills(row[2:]),
                }
            )
        if grades:
            text = page_text(page)
            slots = []
            for n in (1, 2):
                m = re.search(rf"スロット{n}\s*グレード(\d+)で解放", text)
                slots.append(int(m.group(1)) if m else None)
            return {"kind": "armor", "grades": grades, "slotGrades": slots}
    raise ValueError("armor grade table not found")


def main():
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    CACHE.mkdir(parents=True, exist_ok=True)
    entries = manifest.get("weapons", []) + manifest.get("armor", [])
    if "--names-only" in sys.argv:
        todo = [e for e in entries if e.get("gamewith") and not e.get("pending")]
        names = {}
        for i, entry in enumerate(todo):
            if i:
                time.sleep(DELAY)
            try:
                try:
                    page = fetch(entry["gamewith"])
                except Exception:
                    time.sleep(10)
                    page = fetch(entry["gamewith"])
                names[entry["id"]] = parse_name(page)
            except Exception as exc:
                print(f"  ! {entry['id']}: {exc}", file=sys.stderr)
        print(json.dumps(names, ensure_ascii=False, indent=1))
        return 0
    todo = [e for e in entries if e.get("gamewith") and not e.get("pending") and not e.get("manual")]
    if "--only-missing" in sys.argv:
        todo = [e for e in todo if not (CACHE / f"{e['id']}.json").exists()]
    print(f"{len(todo)} event-gear pages to fetch ({len(entries) - len(todo)} skipped: pending/manual/no URL)")
    failures = []
    for i, entry in enumerate(todo):
        if i:
            time.sleep(DELAY)
        try:
            try:
                page = fetch(entry["gamewith"])
            except Exception:
                time.sleep(10)  # GameWith intermittently returns HTTP 500
                page = fetch(entry["gamewith"])
            if "一時的にご利用いただけません" in page:
                raise ValueError("GameWith temporarily unavailable")
            data = parse_weapon(page) if "type" in entry else parse_armor(page)
            data["nameJa"] = parse_name(page)
            data["id"] = entry["id"]
            data["source"] = entry["gamewith"]
            (CACHE / f"{entry['id']}.json").write_text(
                json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8"
            )
            print(f"  ok {entry['id']} ({len(data['grades'])} grades)")
        except Exception as exc:  # keep going; report at the end
            failures.append((entry["id"], str(exc)))
            print(f"  ! {entry['id']}: {exc}")
    if failures:
        print(f"{len(failures)} failures; cached data for those items is stale or missing")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
