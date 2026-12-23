#!/usr/bin/env python3
"""Scrape Monster Hunter Now (zh) guide data into scripts/raw/.

The official guide pages embed their full dataset in `<root-island>` elements,
so a plain HTTP request is enough for monsters / weapons / armor / skills.
Monster detail pages additionally expose the description, species name,
breakable part names, hunting tips and localized material names, which we read
from the server-rendered HTML.

Usage:
    python3 scripts/scrape.py            # zh list pages + monster details
    python3 scripts/scrape.py --details  # zh monster details only
    python3 scripts/scrape.py --locale en            # English, into scripts/raw/en/
    python3 scripts/scrape.py --locale en --lists-only

Locales: zh is the default and keeps the historical scripts/raw/ layout;
other locales are isolated under scripts/raw/<locale>/ so caches never mix.
The English guide lives at the site root (no path prefix); zh/ja use a
/<locale> prefix (ja verified 2026-12-23: same structure and ids as zh;
ko prefix is assumed, not yet verified).
"""
import html
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

LOCALE_PREFIX = {"zh": "/zh", "en": "", "ja": "/ja", "ko": "/ko"}

# Headings on monster detail pages, per locale (server-rendered HTML).
DETAIL_LABELS = {
    "zh": {"species": "種族", "size": "魔物尺寸", "parts": "可破壞部位", "tips": "有用的資訊"},
    "en": {"species": "Species", "size": "Monster Size", "parts": "Breakable Parts", "tips": "Useful Information"},
    "ja": {"species": "種族", "size": "モンスターサイズ", "parts": "破壊可能な部位", "tips": "役に立つ情報"},
}

BASE = "https://monsterhunternow.com/zh"
RAW = Path(__file__).parent / "raw"
LABELS = DETAIL_LABELS["zh"]
UA = {"User-Agent": "Mozilla/5.0 (compatible; MHN-Set-Builder data fetch)"}


def get(url: str) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read().decode("utf-8", "replace")


def islands(page_html: str):
    for comp, props in re.findall(r'<root-island component="([^"]+)" props="([^"]*)"', page_html):
        yield comp, json.loads(html.unescape(props))


def text(fragment: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def scrape_list(page: str):
    doc = get(f"{BASE}/{page}")
    comp, data = next(islands(doc))
    RAW.mkdir(parents=True, exist_ok=True)
    (RAW / f"{page}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"{page}: {comp} ({len(doc) // 1024} KB)")


def scrape_monster_details(monsters):
    details = {}
    for i, mon in enumerate(monsters, 1):
        slug = mon["slug"]
        try:
            doc = get(f"{BASE}/monsters/{slug}")
        except Exception as exc:  # a network hiccup should not abort the run
            print(f"  ! {slug}: {exc}", file=sys.stderr)
            continue

        def block(label: str, tag: str = "p") -> str:
            m = re.search(rf"<h3[^>]*>{label}</h3>(.*?)</{tag}>", doc, re.S)
            return text(m.group(1)) if m else ""

        desc = re.search(r"<h1>[^<]*</h1>.*?<p>(.*?)</p>", doc, re.S)
        parts_block = re.search(rf"{re.escape(LABELS['parts'])}</h3>(.*?)</ul>", doc, re.S)
        parts = [text(x) for x in re.findall(r"<li>(.*?)</li>", parts_block.group(1), re.S)] if parts_block else []
        tips = re.search(rf"{re.escape(LABELS['tips'])}</h3>(.*?)</p>", doc, re.S)

        items = {}
        for comp, data in islands(doc):
            if comp == "ObtainableMaterials":
                items = {k: v for k, v in data["guideTranslations"].items() if not k.startswith("monsterinfo.")}

        details[mon["id"]] = {
            "description": text(desc.group(1)) if desc else "",
            "speciesName": block(LABELS["species"]),
            "size": block(LABELS["size"]),
            "parts": parts,
            "tips": text(tips.group(1)) if tips else "",
            "items": items,
        }
        if i % 10 == 0:
            print(f"  monster details {i}/{len(monsters)}")
        time.sleep(0.15)
    (RAW / "monster_details.json").write_text(json.dumps(details, ensure_ascii=False), encoding="utf-8")


def main():
    global BASE, RAW, LABELS
    locale = "zh"
    if "--locale" in sys.argv:
        locale = sys.argv[sys.argv.index("--locale") + 1]
    if locale not in LOCALE_PREFIX:
        raise SystemExit(f"unknown locale {locale!r}; expected one of {sorted(LOCALE_PREFIX)}")
    BASE = f"https://monsterhunternow.com{LOCALE_PREFIX[locale]}"
    RAW = Path(__file__).parent / "raw" if locale == "zh" else Path(__file__).parent / "raw" / locale
    LABELS = DETAIL_LABELS.get(locale, DETAIL_LABELS["zh"])
    if "--details" not in sys.argv:
        scrape_list("monsters")
        scrape_list("weapons")
        scrape_list("armor")
        scrape_list("skills")
    if "--lists-only" in sys.argv:
        print("done (lists only)")
        return
    monsters = json.loads((RAW / "monsters.json").read_text(encoding="utf-8"))["monsters"]
    scrape_monster_details(monsters)
    print("done")


if __name__ == "__main__":
    main()
