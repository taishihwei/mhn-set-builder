#!/usr/bin/env python3
"""Extract the Special Skill (SP) name of every weapon type.

Weapon detail pages are server-rendered, so one page per weapon type is enough.
Bone weapons exist for all 14 types; the parser takes the first row that has an
SP skill.

Usage:
    python3 scripts/scrape_sp.py              # zh -> scripts/raw/sp_names.json
    python3 scripts/scrape_sp.py --locale en  # en -> scripts/raw/en/sp_names.json
"""
import argparse
import html
import json
import re
import time
import urllib.request
from pathlib import Path

RAW = Path(__file__).parent / "raw"
UA = {"User-Agent": "Mozilla/5.0 (compatible; MHN-Set-Builder data fetch)"}
# URL prefix per locale on monsterhunternow.com (en is the site root).
LOCALE_PREFIX = {"zh": "/zh", "en": "", "ja": "/ja", "ko": "/ko"}

SLUGS = {
    "GREAT_SWORD": "bone_greatsword",
    "SWORD_SHIELD": "bone_swordshield",
    "DUAL_BLADES": "bone_dualblades",
    "LONG_SWORD": "bone_longsword",
    "HAMMER": "bone_hammer",
    "HUNTING_HORN": "bone_huntinghorn",
    "LANCE": "bone_lance",
    "GUNLANCE": "bone_gunlance",
    "SWITCH_AXE": "bone_switchaxe",
    "CHARGE_BLADE": "bone_chargeblade",
    "INSECT_GLAIVE": "bone_insectglaive",
    "BOW": "bone_bow",
    "HEAVY_BOWGUN": "bone_heavybowgun",
    "LIGHT_BOWGUN": "bone_lightbowgun",
}


def get(url: str) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read().decode("utf-8", "replace")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--locale", default="zh", choices=sorted(LOCALE_PREFIX))
    args = parser.parse_args()
    prefix = LOCALE_PREFIX[args.locale]
    out_dir = RAW if args.locale == "zh" else RAW / args.locale
    out_dir.mkdir(parents=True, exist_ok=True)

    result = {}
    for weapon_type, slug in SLUGS.items():
        doc = get(f"https://monsterhunternow.com{prefix}/weapons/{slug}")
        cells = [
            re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", c))).strip()
            for c in re.findall(r"<td[^>]*>(.*?)</td>", doc, re.S)
        ]
        # zh cells look like "【SP】真‧蓄力斬 Lv1"; en like
        # "True Charged Slash (SP) Lv.1".
        sp = next(
            (c for c in cells if c.startswith("【SP】") or " (SP) " in c), ""
        )
        name = re.sub(r"^【SP】", "", sp)
        name = re.sub(r"\s*\(SP\)\s*Lv\.?\d+$", "", name)
        name = re.sub(r"\s*Lv\d+$", "", name).strip()
        result[weapon_type] = name
        print(f"{weapon_type}: {sp}")
        time.sleep(0.15)
    (out_dir / "sp_names.json").write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
