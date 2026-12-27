#!/usr/bin/env python3
"""Turn the scraped official data (scripts/raw) into src/data/game.json.

Everything the simulator needs is derived from monsterhunternow.com/zh:
skills, armor, weapons, monsters and driftstones. Names that carry a trailing
grade index on the official site ("皮製頭飾 1") are normalised.
"""
import json
import re
from datetime import date
from pathlib import Path

RAW = Path(__file__).parent / "raw"
OUT = Path(__file__).parent.parent / "public" / "data" / "game.json"

ELEMENT_COLORS = {
    "NO_ELEMENT": "#a8adb7",
    "FIRE": "#ff7a45",
    "WATER": "#3fa9f5",
    "THUNDER": "#f5c542",
    "ICE": "#6fe3e1",
    "DRAGON": "#b47cff",
    "POISON": "#b06bff",
    "PARALYSIS": "#f2d14c",
    "SLEEP": "#7b9cff",
    "BLAST": "#ffb347",
}

SKILL_CATEGORY_NAMES = {
    "ATTACK_BOOST": "攻擊",
    "ELEMENT_BOOST": "屬性",
    "BATTLE_ACTION": "動作",
    "DEFENCE_BOOST": "防禦・耐性",
    "OTHERS": "其他",
}

ARMOR_PARTS = [
    ("HEAD", "頭部"),
    ("CHEST", "身體"),
    ("ARMS", "腕部"),
    ("TORSO", "腰部"),
    ("LEGS", "腳部"),
]

WEAPON_TYPES = [
    ("GREAT_SWORD", "大劍"),
    ("SWORD_SHIELD", "單手劍"),
    ("DUAL_BLADES", "雙劍"),
    ("LONG_SWORD", "太刀"),
    ("HAMMER", "大錘"),
    ("HUNTING_HORN", "狩獵笛"),
    ("LANCE", "長槍"),
    ("GUNLANCE", "銃槍"),
    ("SWITCH_AXE", "斬擊斧"),
    ("CHARGE_BLADE", "充能斧"),
    ("INSECT_GLAIVE", "操蟲棍"),
    ("BOW", "弓"),
    ("HEAVY_BOWGUN", "重弩槍"),
    ("LIGHT_BOWGUN", "輕弩槍"),
]

PLACEHOLDER = re.compile(r"\{([a-z_]+?)_(\d+)\}")

# Weapon-type-specific specs from the official data, kept verbatim: the
# insect-glaive filter in WeaponPicker reads insectGlaiveSpec, and
# customizationSpec.styleSelectable marks weapons that can pick a style
# (needed for future style support). The rest (bowgun ammo, bow arrows,
# phial/shelling/melody types) enable the same kind of per-type filtering.
# Together they add ~108 KB to the ~1.75 MB game.json.
WEAPON_SPEC_FIELDS = (
    "customizationSpec",
    "insectGlaiveSpec",
    "bowgunSpec",
    "bowSpec",
    "switchAxeSpec",
    "chargeBladeSpec",
    "gunlanceSpec",
    "huntingHornSpec",
)

# The guide ships no SERIES_NAME_* strings for the starter bone weapons.
BONE_SERIES = {
    "SERIES_BONEWEAPON": "骨武器系列",
    "SERIES_BONEWEAPONHUNTINGHORN": "骨武器系列",
    "SERIES_BONEWEAPONGUNLANCE": "骨武器系列",
    "SERIES_BONEWEAPONSWITCHAXE": "骨武器系列",
    "SERIES_BONEWEAPONBONEINSECTGLAIVE": "骨武器系列",
    "SERIES_BONEWEAPONHEAVYBOWGUN": "骨武器系列",
}


def load(name):
    return json.loads((RAW / name).read_text(encoding="utf-8"))


# ---------------------------------------------------------------- event gear
# Event-exclusive weapons/armor are absent from the official guide site.
# They are curated in scripts/event_gear.json (stable ids, zh G10-5 names,
# GameWith URLs) with stat tables cached by scripts/scrape_gamewith.py in
# scripts/raw/gamewith/. build_data merges them into the official data;
# entries marked "pending" (later phases) are listed but not merged.

EVENT_MANIFEST = Path(__file__).parent / "event_gear.json"
EVENT_CACHE = RAW / "gamewith"

# SP skill kind per weapon type (official data uses one kind per type,
# except heavy bowgun which also has a wyvernsnipe variant).
SP_KINDS = {
    "GREAT_SWORD": "SPECIAL_ATTACK_GREATSWORD",
    "SWORD_SHIELD": "SPECIAL_ATTACK_SWORDSHIELD",
    "DUAL_BLADES": "SPECIAL_ATTACK_DUALBLADE_HEAVENLY_BLADE_DANCE",
    "LONG_SWORD": "SPECIAL_ATTACK_LONGSWORD",
    "HAMMER": "SPECIAL_ATTACK_HAMMER",
    "HUNTING_HORN": "SPECIAL_ATTACK_HUNTING_HORN",
    "LANCE": "SPECIAL_ATTACK_LANCE_DASH_ATTACK",
    "GUNLANCE": "SPECIAL_ATTACK_GUNLANCE",
    "SWITCH_AXE": "SPECIAL_ATTACK_ZERO_SUM_DISCHARGE",
    "CHARGE_BLADE": "SPECIAL_ATTACK_CHARGEBLADE",
    "INSECT_GLAIVE": "SPECIAL_ATTACK_INSECTGLAIVE",
    "BOW": "SPECIAL_ATTACK_BOW",
    "HEAVY_BOWGUN": "SPECIAL_ATTACK_HEAVYBOWGUN_WYVERNHEART",
    "LIGHT_BOWGUN": "SPECIAL_ATTACK_LIGHTBOWGUN",
}

ARMOR_PART_ICONS = {"HEAD": "head", "CHEST": "chest", "ARMS": "arms", "TORSO": "waist", "LEGS": "legs"}

# Chronological series order ("seriesOrder" in game.json): official gear
# carries the guide data's seriesId, which increases as series are added to
# the game (1 = ore, 2 = bone, launch monsters, ... 111 = winter holiday
# 2026). Event gear is absent from the guide's item lists, but the guide's
# series table still defines its series, so each manifest series maps to
# that official series id. New event series must be added here; the build
# fails loudly otherwise so pickers never sort them arbitrarily.
EVENT_SERIES_ORDER = {
    "EVENT_HALLOWEEN_2023": 21,  # SERIES_HALLOWEEN
    "EVENT_WINTER_2023": 26,  # SERIES_NEWYEAR_2024
    "EVENT_LUNAR_NEW_YEAR_2024": 28,  # SERIES_LUNAR_NEWYEAR_2024
    "EVENT_CARNIVAL_2024": 52,  # SERIES_CARNIVAL_SHIBUYA_2024
    "EVENT_HALLOWEEN_2024": 53,  # SERIES_HALLOWEEN_2024
    "EVENT_LUNAR_NEW_YEAR_2025": 61,  # SERIES_LUNAR_NEWYEAR_LIGHT_BOWGUN_2025
    "HOPE": 67,  # SERIES_HOPE
    "EVENT_EASTER_2025": 68,  # SERIES_EASTER_2025
    "EVENT_SUMMER_2025": 79,  # SERIES_SUMMER_HUNT_2025
    "EVENT_HALLOWEEN_2025": 85,  # SERIES_HALLOWEEN_HUNTING_HORN_2025
    "EVENT_WINTER_2025": 89,  # SERIES_WINTER_HOLIDAY_DUAL_BLADES_2025
    "EVENT_LUNAR_NEW_YEAR_2026": 91,  # SERIES_LUNAR_NEWYEAR_2026
    "EVENT_SPRING_2026": 96,  # SERIES_SPRING_FEST_LIGHT_BOWGUN_2026
    "EVENT_SUMMER_2026": 101,  # SERIES_SUMMER_FEST_GUNLANCE_2026
    "EVENT_3RD_ANNIVERSARY": 105,  # SERIES_GUARDIAN
    "EVENT_CARNIVAL_2026": 106,  # SERIES_CARNIVAL_OSAKA_2026
    "EVENT_HALLOWEEN_2026": 107,  # SERIES_HALLOWEEN_2026
    "EVENT_WINTER_2026": 111,  # SERIES_WINTER_HOLIDAY_SWORD_SHIELD_2026
}

# Items whose official series differs from their manifest series group.
EVENT_ITEM_ORDER_OVERRIDES = {
    "EVENT_DESPAIR_VALNAROS": 51,  # SERIES_HALLOWEEN_WEAPON_2024_LONG_SWORD
    "EVENT_SUMMER_CANNON": 78,  # SERIES_SUMMER_HUNT_HEAVY_BOWGUN_2025
}


def event_series_order(entry):
    if entry["id"] in EVENT_ITEM_ORDER_OVERRIDES:
        return EVENT_ITEM_ORDER_OVERRIDES[entry["id"]]
    order = EVENT_SERIES_ORDER.get(entry["series"])
    if order is None:
        raise SystemExit(
            f"event gear {entry['id']}: series {entry['series']} missing from "
            "EVENT_SERIES_ORDER in build_data.py (map it to the official series id)"
        )
    return order


def _event_cache(entry):
    if entry.get("manual"):
        return entry["manualData"]
    path = EVENT_CACHE / f"{entry['id']}.json"
    if not path.exists():
        raise SystemExit(
            f"event gear cache missing for {entry['id']}; run scripts/scrape_gamewith.py first"
        )
    return json.loads(path.read_text(encoding="utf-8"))


def _map_skills(jp_skills, skill_map, owner):
    mapped = []
    for name, level in jp_skills:
        sid = skill_map.get(name)
        if not sid:
            raise SystemExit(f"event gear {owner}: unmapped JP skill {name!r}; add it to skillMap")
        mapped.append([sid, level])
    return mapped


def _interp_levels(grade, top, is_top_grade):
    """GameWith gives each grade's Lv1 plus G10 Lv5. Within-grade Lv2-5 are
    interpolated with the G10 Lv5/Lv1 ratio (official weapons grow by a
    near-constant ratio within a grade); G10 endpoints stay exact."""
    atk_ratio = top["attack"] / grade["attack"] if top and grade["attack"] else 1.198
    elem_ratio = (
        top["elementAttack"] / grade["elementAttack"]
        if top and grade["elementAttack"]
        else atk_ratio
    )
    levels = []
    for step in range(5):
        frac = step / 4
        attack = round(grade["attack"] * (1 + (atk_ratio - 1) * frac))
        element = round(grade["elementAttack"] * (1 + (elem_ratio - 1) * frac))
        critical = top["critical"] if (is_top_grade and step == 4 and top) else grade["critical"]
        levels.append([attack, element, critical])
    if is_top_grade and top:
        levels[4] = [top["attack"], top["elementAttack"], top["critical"]]
    return levels


def build_event_weapons(manifest, skill_map):
    rows = []
    for entry in manifest.get("weapons", []):
        if entry.get("pending"):
            continue
        cache = _event_cache(entry)
        grades_raw = sorted(cache["grades"], key=lambda g: g["g"])
        # GameWith sometimes omits status values (Carnival 2024 blast);
        # the manifest can supply them per grade.
        for grade in grades_raw:
            override = (entry.get("elementAttackByGrade") or {}).get(str(grade["g"]))
            if override is not None:
                grade["elementAttack"] = override
        top = cache.get("top")
        if top and entry.get("topElementAttack") is not None:
            top = {**top, "elementAttack": entry["topElementAttack"]}
        top_grade = top["g"] if top else grades_raw[-1]["g"]
        first_grade = grades_raw[0]["g"]
        names = entry.get("gradeNames") or {}
        grades = []
        for grade in grades_raw:
            g = grade["g"]
            if names.get("low") and names.get("high") and g >= 6:
                grade_name = f"{names['high']} {g - 5}"
            elif names.get("low"):
                grade_name = f"{names['low']} {g - first_grade + 1}"
            else:
                grade_name = f"{entry['name']} {g - first_grade + 1}"
            grades.append(
                {
                    "g": g,
                    "name": grade_name,
                    "levels": _interp_levels(grade, top, g == top_grade),
                    "skills": _map_skills(grade["skills"], skill_map, entry["id"]),
                    "sp": [entry.get("spKind") or SP_KINDS[entry["type"]], grade["spLevel"]]
                    if grade.get("spLevel")
                    else None,
                }
            )
        row = {
            "id": entry["id"],
            "name": entry["name"],
            "type": entry["type"],
            "element": entry["element"],
            "series": entry["series"],
            "seriesName": entry["seriesName"],
            "seriesOrder": event_series_order(entry),
            # Placeholder until event art is sourced; thumb() prefixes BASE_URL.
            "image": entry.get("image") or f"assets/weapon-types/{entry['type'].lower()}.svg",
            "grades": grades,
        }
        if entry.get("styleSelectable"):
            row["customizationSpec"] = {"customizable": True, "styleSelectable": True}
        for field, value in (entry.get("spec") or {}).items():
            if field not in WEAPON_SPEC_FIELDS:
                raise SystemExit(f"event gear {entry['id']}: unknown spec field {field}")
            row[field] = value
        rows.append(row)
    return rows


def build_event_armor(manifest, skill_map, official_armor):
    # Official armor defense is a universal per-grade curve; reuse it when
    # the GameWith range endpoints match, else interpolate the range.
    curve = {}
    for piece in official_armor:
        for grade in piece["grades"]:
            curve.setdefault(grade["g"], grade["def"])
    rows = []
    for entry in manifest.get("armor", []):
        if entry.get("pending"):
            continue
        cache = _event_cache(entry)
        slot_grades = entry.get("slotGrades") or cache.get("slotGrades") or [None, None]
        grades = []
        for grade in sorted(cache["grades"], key=lambda g: g["g"]):
            g = grade["g"]
            lo, hi = grade["defenseRange"]
            standard = curve.get(g)
            if standard and standard[0] == lo and (standard[-1] == hi or hi == lo):
                defense = list(standard)
            else:
                print(f"  ! event armor {entry['id']} G{g} defense {lo}-{hi} off-template; interpolated")
                defense = [round(lo + (hi - lo) * step / 4) for step in range(5)]
            grades.append(
                {
                    "g": g,
                    "def": defense,
                    "slots": sum(1 for sg in slot_grades if sg and sg <= g),
                    "skills": _map_skills(grade["skills"], skill_map, entry["id"]),
                }
            )
        rows.append(
            {
                "id": entry["id"],
                "name": entry["name"],
                "part": entry["part"],
                "series": entry["series"],
                "seriesName": entry["seriesName"],
                "seriesOrder": event_series_order(entry),
                "image": entry.get("image") or f"assets/armor-parts/{ARMOR_PART_ICONS[entry['part']]}.svg",
                "grades": grades,
            }
        )
    return rows


def merge_event_gear(data):
    if not EVENT_MANIFEST.exists():
        return data
    manifest = json.loads(EVENT_MANIFEST.read_text(encoding="utf-8"))
    skill_map = manifest.get("skillMap", {})

    skill_ids = {s["id"] for s in data["skills"]}
    for skill in manifest.get("skills", []):
        if skill["id"] in skill_ids:
            raise SystemExit(f"event skill {skill['id']} collides with an official skill")
        data["skills"].append(skill)
        skill_ids.add(skill["id"])
    data["skills"].sort(key=lambda s: s["name"])
    unmapped_targets = sorted(set(skill_map.values()) - skill_ids)
    if unmapped_targets:
        raise SystemExit(f"skillMap targets missing from skill list: {unmapped_targets}")

    weapons = build_event_weapons(manifest, skill_map)
    armor = build_event_armor(manifest, skill_map, data["armor"])
    for label, rows, existing in (
        ("weapon", weapons, data["weapons"]),
        ("armor", armor, data["armor"]),
    ):
        seen = {r["id"] for r in existing}
        for row in rows:
            if row["id"] in seen:
                raise SystemExit(f"event {label} id collision: {row['id']}")
            seen.add(row["id"])
        existing.extend(rows)

    order = [t[0] for t in WEAPON_TYPES]
    data["weapons"].sort(
        key=lambda r: (order.index(r["type"]) if r["type"] in order else 99, r["seriesName"], r["name"])
    )
    part_order = [p[0] for p in ARMOR_PARTS]
    data["armor"].sort(key=lambda r: (part_order.index(r["part"]), r["seriesName"], r["name"]))

    missing = sorted(
        {s[0] for r in weapons + armor for g in r["grades"] for s in g["skills"]} - skill_ids
    )
    if missing:
        raise SystemExit(f"event gear references missing skills: {missing}")

    # Event driftstones (e.g. mysterious stones) absent from the official
    # guide site. Featured skills only; weightUnknown stones carry weight 0
    # and must never be rendered as a probability.
    stone_ids = {s["id"] for s in data["driftstones"]}
    for stone in manifest.get("driftstones", []):
        if stone["id"] in stone_ids:
            raise SystemExit(f"event driftstone id collision: {stone['id']}")
        unknown = sorted({s[0] for s in stone["skills"]} - skill_ids)
        if unknown:
            raise SystemExit(f"event driftstone {stone['id']} references missing skills: {unknown}")
        data["driftstones"].append(
            {k: v for k, v in stone.items() if not k.startswith("_")}
        )
        stone_ids.add(stone["id"])
    data["meta"]["source"] = "https://monsterhunternow.com/zh + GameWith event gear (scripts/event_gear.json)"
    print(f"event gear merged: {len(weapons)} weapons, {len(armor)} armor")
    return data


def clean_name(value):
    """'皮製頭飾 1' -> '皮製頭飾' (the official site appends a grade index)."""
    return re.sub(r"\s+\d+$", "", value.strip())


def renumber(template, index):
    """'巨刃劍 5' + 2 -> '巨刃劍 2'; keeps the original spacing."""
    if re.search(r"\s*\d+$", template):
        return re.sub(r"\s*\d+$", str(index), template)
    return f"{template} {index}"


def fill(text, values):
    def repl(match):
        key, index = match.group(1), int(match.group(2)) - 1
        source = values.get(key, [])
        return str(source[index]) if index < len(source) else match.group(0)

    return PLACEHOLDER.sub(repl, text)


def build_skills(skills_page, armor_tr):
    names = skills_page["guideTranslations"]
    skills = {}
    for skill in skills_page["skills"].values():
        levels = []
        for level in skill["levels"]:
            desc = names.get(level["description"], level["description"])
            desc = fill(desc, {"effect_amount": level["effectAmount"], "condition_amount": level["conditionAmount"]})
            levels.append({"lv": level["level"], "desc": desc, "effect": level["effectAmount"]})
        skills[skill["kind"]] = {
            "id": skill["kind"],
            "name": names.get(skill["name"], skill["name"]),
            "category": skill["category"],
            "max": skill["maxLevel"],
            "levels": levels,
        }
    # Weapon / armor data occasionally reference skills missing from the skills page.
    for tr in (armor_tr,):
        for key, value in tr.items():
            if key.startswith("SKILL_NAME_"):
                sid = int(key.replace("SKILL_NAME_", ""))
                if not any(int(s.get("skillId", 0)) == sid for s in skills_page["skills"].values()):
                    pass
    return skills


def build_armor(page, skills, translations):
    tr = translations
    skills_index = {s["id"]: s for s in skills.values()}
    rows = []
    for piece in page["armor"].values():
        series_id = piece["seriesId"]
        grades = []
        for grade in piece["grades"]:
            grades.append(
                {
                    "g": grade["grade"],
                    "def": grade["defense"],
                    "slots": grade["driftsmeltSlots"],
                    "skills": [[s["kind"], s["level"]] for s in grade["skills"]],
                }
            )
        name = clean_name(tr.get(piece["grades"][0]["name"], piece["grades"][0]["name"]))
        rows.append(
            {
                "id": piece["id"],
                "name": name,
                "part": piece["category"],
                "series": piece["series"],
                "seriesName": tr.get(f"SERIES_NAME_{series_id}", piece["series"]),
                "seriesOrder": series_id,
                "image": piece.get("mImageUrl", ""),
                "grades": grades,
            }
        )
    rows.sort(key=lambda r: ([p[0] for p in ARMOR_PARTS].index(r["part"]), r["seriesName"], r["name"]))
    missing = sorted({s[0] for r in rows for g in r["grades"] for s in g["skills"]} - set(skills_index))
    if missing:
        print("  ! armor skills missing from skill list:", missing)
    return rows


def build_weapons(page, skills, translations):
    tr = translations
    skills_index = {s["id"]: s for s in skills.values()}
    order = [t[0] for t in WEAPON_TYPES]
    rows = []
    for weapon in page["weapons"].values():
        if not weapon.get("enabled", True):
            continue
        grades_raw = weapon["grades"]
        first_template = tr.get(grades_raw[0]["name"], "")
        last_template = tr.get(grades_raw[-1]["name"], first_template)
        first_base = clean_name(first_template)
        last_base = clean_name(last_template)
        two_families = bool(first_base) and bool(last_base) and first_base != last_base
        first_grade = grades_raw[0]["grade"]
        base_name = first_base or weapon["id"]
        grades = []
        for grade in grades_raw:
            g = grade["grade"]
            # The guide renames weapons at grade 6 and restarts numbering:
            # "巨劍 1..5" (G1-G5) then "巨刃劍 1..5" (G6-G10).
            if two_families and g >= 6:
                grade_name = renumber(last_template, g - 5)
            else:
                grade_name = renumber(first_template, g - first_grade + 1)
            grades.append(
                {
                    "g": g,
                    "name": grade_name,
                    "levels": [[lv["attack"], lv["elementAttack"], lv["critical"]] for lv in grade["levels"]],
                    "skills": [[s["kind"], s["level"]] for s in grade["skills"]],
                    "sp": [grade["specialSkill"]["kind"], grade["specialSkill"]["level"]] if grade.get("specialSkill") else None,
                }
            )
        row = {
            "id": weapon["id"],
            "name": base_name,
            "type": weapon["category"],
            "element": weapon["element"],
            "series": weapon["series"],
            "seriesName": tr.get(
                f"SERIES_NAME_{weapon['seriesId']}",
                BONE_SERIES.get(weapon["series"], weapon["series"]),
            ),
            "seriesOrder": weapon["seriesId"],
            "image": weapon["grades"][0].get("imageUrl", ""),
            "grades": grades,
        }
        for field in WEAPON_SPEC_FIELDS:
            if weapon.get(field) is not None:
                row[field] = weapon[field]
        rows.append(row)
    rows.sort(key=lambda r: (order.index(r["type"]) if r["type"] in order else 99, r["seriesName"], r["name"]))
    missing = sorted({s[0] for r in rows for g in r["grades"] for s in g["skills"]} - set(skills_index))
    if missing:
        print("  ! weapon skills missing from skill list:", missing)
    return rows


def build_monsters(page, details):
    tr = page["guideTranslations"]

    def element_code(code: str) -> str:
        code = code.upper()
        return "NO_ELEMENT" if code == "NO" else code

    rows = []
    for mon in page["monsters"]:
        extra = details.get(mon["id"], {})
        cn_parts = extra.get("parts", [])
        parts = []
        for i, part in enumerate(mon["breakableParts"]):
            cn = cn_parts[i] if i < len(cn_parts) else part["name"]
            parts.append({"name": cn, "break": part["breakType"]})
        items = []
        for item in mon.get("itemData", []):
            items.append(
                {
                    "name": extra.get("items", {}).get(item["name"], item["name"]),
                    "rarity": item.get("itemRarity", 0),
                    "image": item.get("imageUrl", ""),
                }
            )
        rows.append(
            {
                "id": mon["id"],
                "name": tr.get(f"MONSTER_NAME_{mon['id'].upper().replace('-', '')}", mon["name"]),
                "weakness": [element_code(code) for code in mon["weakness"]],
                "element": [element_code(code) for code in mon["element"]],
                "habitat": [tr.get(h, h) for h in mon["habitat"]],
                "species": extra.get("speciesName") or mon["species"],
                "size": extra.get("size", ""),
                "parts": parts,
                "items": items,
                "description": extra.get("description", ""),
                "tips": extra.get("tips", ""),
                "icon": (mon.get("icon") or {}).get("src", ""),
                "cover": (mon.get("coverImage") or {}).get("src", ""),
                "release": (mon.get("releaseDate") or "")[:10],
                "order": mon.get("sortOrder", 0),
            }
        )
    rows.sort(key=lambda r: r["order"])
    return rows


def build_driftstones(page):
    tr = page["guideTranslations"]
    order = page["driftstoneOrder"]
    rows = []
    for stone in page["driftstones"].values():
        if not stone.get("enabled", True):
            continue
        rows.append(
            {
                "id": stone["id"],
                "name": tr.get(f"DRIFTSTONE_NAME_{stone['name']}", stone["name"]),
                "points": stone.get("points", 1),
                "image": stone.get("imageUrl", ""),
                "skills": [[s["skillKind"], s["skillLevel"], s["weight"]] for s in stone["skills"]],
            }
        )
    rows.sort(key=lambda r: order.index(r["id"]) if r["id"] in order else 99)
    return rows


def main():
    monsters_page = load("monsters.json")
    weapons_page = load("weapons.json")
    armor_page = load("armor.json")
    skills_page = load("skills.json")
    details = load("monster_details.json")
    sp_names = load("sp_names.json")

    skills = build_skills(skills_page, armor_page["guideTranslations"])
    skills = dict(sorted(skills.items(), key=lambda kv: kv[1]["name"]))

    # Merge every page's translation table so series names resolve even when a
    # page only ships a subset of them.
    translations = {}
    for page in (monsters_page, skills_page, armor_page, weapons_page):
        translations.update(page["guideTranslations"])

    elements = {}
    for key, value in translations.items():
        if key.startswith("ELEMENT_"):
            code = key.replace("ELEMENT_", "")
            if code == "NO":
                code = "NO_ELEMENT"
            if code in ELEMENT_COLORS:
                elements[code] = {"name": value, "short": value.replace("屬性", ""), "color": ELEMENT_COLORS[code]}

    data = {
        "meta": {
            "generatedAt": date.today().isoformat(),
            "source": "https://monsterhunternow.com/zh",
            "counts": {},
        },
        "elements": elements,
        "skillCategories": [{"id": k, "name": v} for k, v in SKILL_CATEGORY_NAMES.items()],
        "armorParts": [{"id": k, "name": v} for k, v in ARMOR_PARTS],
        "weaponTypes": [{"id": k, "name": v, "sp": sp_names.get(k, "")} for k, v in WEAPON_TYPES],
        "skills": list(skills.values()),
        "armor": build_armor(armor_page, skills, translations),
        "weapons": build_weapons(weapons_page, skills, translations),
        "monsters": build_monsters(monsters_page, details),
        "driftstones": build_driftstones(skills_page),
    }
    data = merge_event_gear(data)
    data["meta"]["counts"] = {
        "skills": len(data["skills"]),
        "armor": len(data["armor"]),
        "weapons": len(data["weapons"]),
        "monsters": len(data["monsters"]),
        "driftstones": len(data["driftstones"]),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB)")
    print(data["meta"]["counts"])


if __name__ == "__main__":
    main()
