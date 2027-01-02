#!/usr/bin/env python3
"""Record event-gear item icon URLs from GameWith in the manifest.

Official guide data has no event gear, so those rows fell back to generic
weapon-type/armor-part icons. Each manifest entry with a "gamewith" URL has a
per-item page whose main equipment image is the item icon; this records its
URL as "image" in scripts/event_gear.json so build_data.py keeps it through
official-data updates (hotlinked like the official lh3 gear art). Entries without a GameWith page keep the generic icon, except the five
single items whose official announcement art is recorded by hand in the
manifest (Snow Shovel, Twin Wreathes, Wrapping Bow, Tropical Cannon,
Scarecrow Legs); this script never touches entries without a GameWith URL,
so those hand-recorded lh3 URLs survive. Remaining generic-icon entries:
Carnival 2026 weapons/armor (19) and Guardian armor (5).
"""
import json
import re
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
MANIFEST = HERE / "event_gear.json"
UA = {"User-Agent": "Mozilla/5.0 (mhn-set-builder data update)"}
# Main item image is the large (100-150px) one; 50px thumbs are related items.
IMG_RE = re.compile(
    r"data-original='(https://img\.gamewith\.jp/article_tools/monsterhunternow/gacha/(?:weapon|armor|bougu)_\d+\.png)'"
    r"[^>]*width=(?:100|150)px"
)


def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def main():
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    done, missing = 0, []
    for kind in ("weapons", "armor"):
        for entry in manifest.get(kind, []):
            if not entry.get("gamewith"):
                continue
            page = fetch(entry["gamewith"]).decode("utf-8", "ignore")
            m = IMG_RE.search(page)
            if not m:
                missing.append(entry["name"])
                continue
            entry["image"] = m.group(1)
            done += 1
            print(f"{entry['name']}: {m.group(1)}")
            time.sleep(0.5)
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"icons: {done}, missing: {missing}")


if __name__ == "__main__":
    main()
