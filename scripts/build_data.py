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
