#!/usr/bin/env python3
"""Build a name overlay (public/data/locale-<locale>.json) for one locale.

The overlay carries only localized text, keyed by the same ids as the zh
game.json (which stays the single source for stats). The frontend applies
the overlay on top of game.json; anything missing falls back to zh.

Prerequisite: scrape that locale first, e.g.
    python3 scripts/scrape.py --locale en
which fills scripts/raw/en/. Then:
    python3 scripts/build_locale.py --locale en

Official gear names come from the official guide pages in that locale,
reusing build_data.py's builders so name logic (grade names, renumbering)
is identical to the zh build. Event gear is not on the official guide
site; for English its names below were verified against official
monsterhunternow.com news posts / official social posts (checked
2026-12-23), and for Japanese against GameWith per-item pages
(scripts/scrape_gamewith.py --names-only), official Japanese news/social
posts, and the wiki-db armor list (checked 2026-12-23). Items without a
verified name in that locale are left out on purpose so the UI falls
back to the zh name instead of showing an invented translation.
See docs/data-update.md.
"""

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_data

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Event/Hope gear English names verified from official sources
# (monsterhunternow.com news + official MH Now social posts, 2026-12-23):
# - Hope weapons: official Instagram reels 2025-03-11 / 2026-03-07.
# - Carnival 2024 weapons/armor: Carnival 2026 Osaka news reissue list.
# - Jack-o'-Head, Ghost Balloon, Skullwhistle, Squawkscythe (G10-5 name),
#   Scarecrow Legs: Halloween 2026 news.
# - Lucky Dragon Hammer, Fortune Dragon Fans, Lucky Light Bowgun,
#   Dragon Dance Mask, Auspicious Dragon Gauntlets: Lunar New Year news.
# - Balloon Blade, Egg Strongarm, Bunny Head: Spring Festival 2025 news.
# - Summer Blaster, Swimmer Goggles/Inflatable/Flippers: Summer Hunt 2025.
# - Twin Wreathes, Wrapping Bow, Snow Shovel: 3rd anniversary / winter news.
# - Rose Assault: Spring Festival 2026. Tropical Cannon: Summer of Hunters.
# - New Year Specs 2024: Happy New Year 2024 news.
# NOT verified (left out, zh fallback): Carnival 2026 weapons x14 and
# armor x5, Guardian armor x5 (only the set name "Guardian Set" is
# official; individual piece names were not found in official sources).
EVENT_NAMES_EN = {
    "EVENT_LUCKY_DRAGON_HAMMER": "Lucky Dragon Hammer",
    "EVENT_LUCKY_DRAGON_FAN": "Fortune Dragon Fans",
    "EVENT_CARNIVAL2024_SWORD": "Carnival 2024 Sword",
    "EVENT_CARNIVAL2024_DAGGER": "Carnival 2024 Daggers",
    "EVENT_CARNIVAL2024_BLADE": "Carnival 2024 Blade",
    "EVENT_CARNIVAL2024_SHOTEL": "Carnival 2024 Shotel",
    "EVENT_CARNIVAL2024_HAMMER": "Carnival 2024 Hammer",
    "EVENT_CARNIVAL2024_LANCE": "Carnival 2024 Lance",
    "EVENT_CARNIVAL2024_GUNLANCE": "Carnival 2024 Gunlance",
    "EVENT_CARNIVAL2024_CHARGE_BLADE": "Carnival 2024 Strongarm",
    "EVENT_CARNIVAL2024_ARROW": "Carnival 2024 Bow",
    "EVENT_CARNIVAL2024_RIFLE": "Carnival 2024 Rifle",
    "EVENT_CARNIVAL2024_CANNON": "Carnival 2024 Cannon",
    "EVENT_DESPAIR_VALNAROS": "Squawkscythe",
    "EVENT_LUCKY_LIGHT_BOWGUN": "Lucky Light Bowgun",
    "EVENT_BALLOON_BLADE": "Balloon Blade",
    "EVENT_EGG_ARMS": "Egg Strongarm",
    "EVENT_SUMMER_CANNON": "Summer Blaster",
    "EVENT_SKULL_WHISTLE": "Skullwhistle",
    "EVENT_TWIN_WREATHES": "Twin Wreathes",
    "EVENT_WRAPPING_BOW": "Wrapping Bow",
    "EVENT_ROSE_ASSAULT": "Rose Assault",
    "EVENT_TROPICAL_CANNON": "Tropical Cannon",
    "HOPE_SWORD_SHIELD": "Hope Sword",
    "HOPE_DUAL_BLADES": "Hope Daggers",
    "HOPE_GREAT_SWORD": "Hope Blade",
    "HOPE_LONG_SWORD": "Hope Edge",
    "HOPE_HAMMER": "Hope Hammer",
    "HOPE_HUNTING_HORN": "Hope Horn",
    "HOPE_LANCE": "Hope Lance",
    "HOPE_GUNLANCE": "Hope Gunlance",
    "HOPE_SWITCH_AXE": "Hope Axe",
    "HOPE_CHARGE_BLADE": "Hope Strongarm",
    "HOPE_INSECT_GLAIVE": "Hope Glaive",
    "HOPE_LIGHT_BOWGUN": "Hope Rifle",
    "HOPE_HEAVY_BOWGUN": "Hope Cannon",
    "HOPE_BOW": "Hope Bow",
    "EVENT_SNOW_SHOVEL": "Snow Shovel",
    "EVENT_JACK_O_HEAD": "Jack-o'-Head",
    "EVENT_HAPPY_NEW_YEAR_GLASSES_2024": "New Year Specs 2024",
    "EVENT_DRAGON_DANCE_MASK": "Dragon Dance Mask",
    "EVENT_CARNIVAL2024_HEAD": "Carnival 2024 Helm",
    "EVENT_CARNIVAL2024_CHEST": "Carnival 2024 Mail",
    "EVENT_CARNIVAL2024_ARMS": "Carnival 2024 Vambraces",
    "EVENT_CARNIVAL2024_TORSO": "Carnival 2024 Coil",
    "EVENT_CARNIVAL2024_LEGS": "Carnival 2024 Greaves",
    "EVENT_GHOST_BALLOON": "Ghost Balloon",
    "EVENT_TOY_RABBIT_HEAD": "Bunny Head",
    "EVENT_SWIMMING_HEAD": "Swimmer Goggles",
    "EVENT_SWIMMING_TORSO": "Swimmer Inflatable",
    "EVENT_SWIMMING_LEGS": "Swimmer Flippers",
    "EVENT_FUXIANG_DRAGON_ARMS": "Auspicious Dragon Gauntlets",
    "EVENT_SCARECROW_LEGS": "Scarecrow Legs",
}

# Event-exclusive skill names verified from the same official news posts.
# Descriptions are not translated here; they fall back to zh.
# Not verified: PARTBREAKER_KYOCHI （破壞王．境地）, EGG_BOOST （彩蛋爆發）.
EVENT_SKILL_NAMES_EN = {
    "EVENT_HAPPY_NEW_YEAR_2024": "Happy New Year (2024)",
    "EVENT_HOT_SUMMER_2025": "Sweltering Summer 2025",
    "PARTBREAKER_HALLOWEEN": "Partbreaker (Halloween)",
    "SOLIDARITY_WINTER": "Solidarity (New Year)",
    "BALLOON_CHARGE": "Balloon Charge",
    "ACCEL_SWIMMING": "Super Swimmer 2025",
    "AWAKENING_STRIKE": "Rude Awakener",
    "RONDO_OF_STRIKE": "Heavy Shield",
}

# Descriptive English series labels for event series (not official names).
EVENT_SERIES_NAMES_EN = {
    "EVENT_HALLOWEEN_2023": "Event: Halloween 2023",
    "EVENT_WINTER_2023": "Event: Winter Festival 2023-2024",
    "EVENT_LUNAR_NEW_YEAR_2024": "Event: Lunar New Year 2024",
    "EVENT_CARNIVAL_2024": "Event: Carnival 2024",
    "EVENT_HALLOWEEN_2024": "Event: Halloween 2024",
    "EVENT_LUNAR_NEW_YEAR_2025": "Event: Lunar New Year 2025",
    "EVENT_EASTER_2025": "Event: Spring Festival 2025",
    "EVENT_SUMMER_2025": "Event: Summer Hunt 2025",
    "EVENT_HALLOWEEN_2025": "Event: Halloween 2025",
    "EVENT_WINTER_2025": "Event: Winter Festival 2025-2026",
    "EVENT_LUNAR_NEW_YEAR_2026": "Event: Lunar New Year 2026",
    "EVENT_SPRING_2026": "Event: Spring Festival 2026",
    "EVENT_SUMMER_2026": "Event: Summer Festival 2026",
    "EVENT_HALLOWEEN_2026": "Event: Halloween 2026",
    "EVENT_WINTER_2026": "Event: Winter Festival 2026-2027",
    "EVENT_3RD_ANNIVERSARY": "Event: 3rd Anniversary Guardian",
    "EVENT_CARNIVAL_2026": "Event: Carnival 2026",
    "HOPE": "Hope Series",
    # Official bone series has no SERIES_NAME translation; descriptive.
    "SERIES_BONEWEAPON": "Bone Series",
    "SERIES_BONEWEAPONHUNTINGHORN": "Bone Series",
    "SERIES_BONEWEAPONGUNLANCE": "Bone Series",
    "SERIES_BONEWEAPONSWITCHAXE": "Bone Series",
    "SERIES_BONEWEAPONBONEINSECTGLAIVE": "Bone Series",
    "SERIES_BONEWEAPONHEAVYBOWGUN": "Bone Series",
}

# Weapon style names from the official help center English pages
# (niantic.helpshift.com/hc/en/.../section/503-weapon, checked 2026-12-23).
# Keyed by the stable style ids in src/lib/styles.ts.
STYLE_NAMES_EN = {
    "surge-slash": "Surge Slash",
    "rage-slash": "Rage Slash",
    "drill-slash": "Drill Slash",
    "perfect-rush": "Perfect Rush",
    "feral-demon-mode": "Feral Demon Mode",
    "spiral-slash": "Spiral Slash",
    "sacred-sheathe": "Sacred Sheathe Combo",
    "spirit-reckoning": "Spirit Reckoning",
    "water-strike": "Water Strike",
    "meteor-crater": "Impact Crater",
    "agile-melody": "Fleeting Melody",
    "echo-attack": "Shockwave",
    "shield-tackle": "Shield Tackle",
    "precise-guard": "Insta-Block",
    "blast-dash": "Blast Dash",
    "guard-reload": "Guard Reload",
    "soaring-wyvern-blade": "Soaring Wyvern Blade",
    "elemental-counter": "Elemental Burst Counter",
    "sword-boost": "Sword Boost",
    "axe-boost": "Axe Boost",
    "kinsect-slash": "Kinsect Slash",
    "kinsect-awakening": "Awakened Kinsect Attack (AKA)",
    "dodgebolt": "Dodgebolt",
    "power-volley": "Power Volley",
    "crouching-shot": "Crouching Shot",
    "stepping-shot": "Stepping Shot",
    "sliding-reload": "Sliding Reload",
}

# Event/Hope gear Japanese names verified 2026-12-23:
# - Items with a GameWith per-item page: page title via
#   `python3 scripts/scrape_gamewith.py --names-only` (48 items, incl.
#   Hope weapons). Two GameWith title typos corrected against wiki-db /
#   altema: 福祥の竜篭手 (not 福拝）, スイミング浮き輪 (not スイミング浮き）.
# - ツインリース / ラッピングアロー / スノウツール: official Japanese
#   winter-festival news (monsterhunternow.com/ja/news/holidays2026-2027).
# - トロピカルキャノン: official summer-festival 2026 announcement.
# - Carnival 2026 weapons x14: official Carnival Osaka 2026 poster labels
#   (カーニバル2026 + ソード/ダガー/ブレイド/ショテル/ハンマー/ホルン/ランス/
#   ガンランス/アックス/アームズ/ロッド/アロー/キャノン/ライフル).
# - Carnival 2026 armor x5, Guardian armor x5, スケアクロウレッグ:
#   wiki-db armor list (mhnow.wiki-db.com/armors/).
EVENT_NAMES_JA = {
    "EVENT_LUCKY_DRAGON_HAMMER": "福運の竜槌",
    "EVENT_LUCKY_DRAGON_FAN": "招福の竜扇",
    "EVENT_CARNIVAL2024_SWORD": "カーニバル2024ソード",
    "EVENT_CARNIVAL2024_DAGGER": "カーニバル2024ダガー",
    "EVENT_CARNIVAL2024_BLADE": "カーニバル2024ブレイド",
    "EVENT_CARNIVAL2024_SHOTEL": "カーニバル2024ショテル",
    "EVENT_CARNIVAL2024_HAMMER": "カーニバル2024ハンマー",
    "EVENT_CARNIVAL2024_LANCE": "カーニバル2024ランス",
    "EVENT_CARNIVAL2024_GUNLANCE": "カーニバル2024ガンランス",
    "EVENT_CARNIVAL2024_CHARGE_BLADE": "カーニバル2024アームズ",
    "EVENT_CARNIVAL2024_ARROW": "カーニバル2024アロー",
    "EVENT_CARNIVAL2024_RIFLE": "カーニバル2024ライフル",
    "EVENT_CARNIVAL2024_CANNON": "カーニバル2024キャノン",
    "EVENT_DESPAIR_VALNAROS": "禍鎌ヴァルナロス",
    "EVENT_LUCKY_LIGHT_BOWGUN": "福来の軽弩",
    "EVENT_BALLOON_BLADE": "バルーントイブレイド",
    "EVENT_EGG_ARMS": "エッグトイアームズ",
    "EVENT_SUMMER_CANNON": "夏宴の大砲",
    "EVENT_SKULL_WHISTLE": "スカルホイッスル",
    "EVENT_TWIN_WREATHES": "ツインリース",
    "EVENT_WRAPPING_BOW": "ラッピングアロー",
    "EVENT_ROSE_ASSAULT": "ローズアサルト",
    "EVENT_TROPICAL_CANNON": "トロピカルキャノン",
    "HOPE_SWORD_SHIELD": "エスペラソード",
    "HOPE_DUAL_BLADES": "エスペラダガー",
    "HOPE_GREAT_SWORD": "エスペラブレイド",
    "HOPE_LONG_SWORD": "エスペラエッジ",
    "HOPE_HAMMER": "エスペラハンマー",
    "HOPE_HUNTING_HORN": "ホープホルン",
    "HOPE_LANCE": "エスペラランス",
    "HOPE_GUNLANCE": "エスペラガンランス",
    "HOPE_SWITCH_AXE": "エスペラアックス",
    "HOPE_CHARGE_BLADE": "ホープアームズ",
    "HOPE_INSECT_GLAIVE": "ホープロッド",
    "HOPE_LIGHT_BOWGUN": "エスペラバレット",
    "HOPE_HEAVY_BOWGUN": "エスペラキャノン",
    "HOPE_BOW": "エスペラボウ",
    "EVENT_SNOW_SHOVEL": "スノウツール",
    "EVENT_CARNIVAL2026_SWORD_SHIELD": "カーニバル2026ソード",
    "EVENT_CARNIVAL2026_DUAL_BLADES": "カーニバル2026ダガー",
    "EVENT_CARNIVAL2026_GREAT_SWORD": "カーニバル2026ブレイド",
    "EVENT_CARNIVAL2026_LONG_SWORD": "カーニバル2026ショテル",
    "EVENT_CARNIVAL2026_HAMMER": "カーニバル2026ハンマー",
    "EVENT_CARNIVAL2026_HUNTING_HORN": "カーニバル2026ホルン",
    "EVENT_CARNIVAL2026_LANCE": "カーニバル2026ランス",
    "EVENT_CARNIVAL2026_GUNLANCE": "カーニバル2026ガンランス",
    "EVENT_CARNIVAL2026_SWITCH_AXE": "カーニバル2026アックス",
    "EVENT_CARNIVAL2026_CHARGE_BLADE": "カーニバル2026アームズ",
    "EVENT_CARNIVAL2026_INSECT_GLAIVE": "カーニバル2026ロッド",
    "EVENT_CARNIVAL2026_BOW": "カーニバル2026アロー",
    "EVENT_CARNIVAL2026_HEAVY_BOWGUN": "カーニバル2026キャノン",
    "EVENT_CARNIVAL2026_LIGHT_BOWGUN": "カーニバル2026ライフル",
    "EVENT_JACK_O_HEAD": "ジャックオーヘッド",
    "EVENT_HAPPY_NEW_YEAR_GLASSES_2024": "あけおめがね2024",
    "EVENT_DRAGON_DANCE_MASK": "竜舞の面",
    "EVENT_CARNIVAL2024_HEAD": "カーニバル2024ヘルム",
    "EVENT_CARNIVAL2024_CHEST": "カーニバル2024メイル",
    "EVENT_CARNIVAL2024_ARMS": "カーニバル2024アーム",
    "EVENT_CARNIVAL2024_TORSO": "カーニバル2024コイル",
    "EVENT_CARNIVAL2024_LEGS": "カーニバル2024グリーヴ",
    "EVENT_GHOST_BALLOON": "ゴーストバルーン",
    "EVENT_TOY_RABBIT_HEAD": "トイラビットヘッド",
    "EVENT_SWIMMING_HEAD": "スイミングゴーグル",
    "EVENT_SWIMMING_TORSO": "スイミング浮き輪",
    "EVENT_SWIMMING_LEGS": "スイミングフィン",
    "EVENT_FUXIANG_DRAGON_ARMS": "福祥の竜篭手",
    "EVENT_SCARECROW_LEGS": "スケアクロウレッグ",
    "EVENT_GUARDIAN_HEAD": "ガーディアンヘルム",
    "EVENT_GUARDIAN_CHEST": "ガーディアンメイル",
    "EVENT_GUARDIAN_ARMS": "ガーディアンアーム",
    "EVENT_GUARDIAN_TORSO": "ガーディアンコイル",
    "EVENT_GUARDIAN_LEGS": "ガーディアングリーヴ",
    "EVENT_CARNIVAL2026_HEAD": "カーニバル2026ヘルム",
    "EVENT_CARNIVAL2026_CHEST": "カーニバル2026メイル",
    "EVENT_CARNIVAL2026_ARMS": "カーニバル2026アーム",
    "EVENT_CARNIVAL2026_TORSO": "カーニバル2026コイル",
    "EVENT_CARNIVAL2026_LEGS": "カーニバル2026グリーヴ",
}

# Event-exclusive skill Japanese names, from the JP skill names in
# scripts/event_gear.json skillMap (all 9). Descriptions fall back to zh.
EVENT_SKILL_NAMES_JA = {
    "EVENT_HAPPY_NEW_YEAR_2024": "ハッピーニューイヤー【2024】",
    "EVENT_HOT_SUMMER_2025": "ホットサマー【2025】",
    "PARTBREAKER_HALLOWEEN": "破壊王【ハロウィン】",
    "PARTBREAKER_KYOCHI": "破壊王・境地",
    "SOLIDARITY_WINTER": "団結力【ゆく年狩る年冬祭り】",
    "BALLOON_CHARGE": "バルーンチャージ",
    "EGG_BOOST": "エッグブースト",
    "ACCEL_SWIMMING": "アクセルスイミング【2025】",
    "AWAKENING_STRIKE": "目覚めの一撃",
    "RONDO_OF_STRIKE": "重盾撃",
}

# Descriptive Japanese series labels for event series (not official
# names, except ガーディアンシリーズ which is the official set name).
EVENT_SERIES_NAMES_JA = {
    "EVENT_HALLOWEEN_2023": "イベント：ハロウィン2023",
    "EVENT_WINTER_2023": "イベント：冬祭り2023〜2024",
    "EVENT_LUNAR_NEW_YEAR_2024": "イベント：旧正月2024",
    "EVENT_CARNIVAL_2024": "イベント：カーニバル2024",
    "EVENT_HALLOWEEN_2024": "イベント：ハロウィン2024",
    "EVENT_LUNAR_NEW_YEAR_2025": "イベント：旧正月2025",
    "EVENT_EASTER_2025": "イベント：スプリングフェスティバル2025",
    "EVENT_SUMMER_2025": "イベント：サマーハント2025",
    "EVENT_HALLOWEEN_2025": "イベント：ハロウィン2025",
    "EVENT_WINTER_2025": "イベント：ゆく年狩る年冬祭り2025〜2026",
    "EVENT_LUNAR_NEW_YEAR_2026": "イベント：旧正月2026",
    "EVENT_SPRING_2026": "イベント：スプリングフェスティバル2026",
    "EVENT_SUMMER_2026": "イベント：狩人たちの夏祭り2026",
    "EVENT_HALLOWEEN_2026": "イベント：ハロウィン2026",
    "EVENT_WINTER_2026": "イベント：ゆく年狩る年冬祭り2026〜2027",
    "EVENT_3RD_ANNIVERSARY": "ガーディアンシリーズ",
    "EVENT_CARNIVAL_2026": "イベント：カーニバル2026",
    "HOPE": "ホープシリーズ",
    # Official bone series has no SERIES_NAME translation; descriptive.
    "SERIES_BONEWEAPON": "骨武器シリーズ",
    "SERIES_BONEWEAPONHUNTINGHORN": "骨武器シリーズ",
    "SERIES_BONEWEAPONGUNLANCE": "骨武器シリーズ",
    "SERIES_BONEWEAPONSWITCHAXE": "骨武器シリーズ",
    "SERIES_BONEWEAPONBONEINSECTGLAIVE": "骨武器シリーズ",
    "SERIES_BONEWEAPONHEAVYBOWGUN": "骨武器シリーズ",
}

# Weapon style names from the official help center Japanese weapon
# section (niantic.helpshift.com/hc/ja/.../section/503-weapon style
# pages, style 1 names) cross-checked with etims.info style list for
# style 2 names (checked 2026-12-23). Keyed by src/lib/styles.ts ids.
STYLE_NAMES_JA = {
    "surge-slash": "流斬り",
    "rage-slash": "激昂斬",
    "drill-slash": "穿ち斬り",
    "perfect-rush": "ジャストラッシュ",
    "feral-demon-mode": "鬼人化【獣】",
    "spiral-slash": "螺旋斬",
    "sacred-sheathe": "威合",
    "spirit-reckoning": "気刃無双斬り",
    "water-strike": "水面打ち",
    "meteor-crater": "インパクトクレーター",
    "agile-melody": "敏捷の旋律",
    "echo-attack": "響打",
    "shield-tackle": "シールドタックル",
    "precise-guard": "ジャストガード",
    "blast-dash": "ブラストダッシュ",
    "guard-reload": "ガードリロード",
    "soaring-wyvern-blade": "飛翔竜剣",
    "elemental-counter": "属性充填カウンター",
    "sword-boost": "剣強化",
    "axe-boost": "斧強化",
    "kinsect-slash": "操虫斬り",
    "kinsect-awakening": "覚蟲撃",
    "dodgebolt": "身躱し矢斬り",
    "power-volley": "剛連射",
    "crouching-shot": "しゃがみ撃ち",
    "stepping-shot": "ステップショット",
    "sliding-reload": "スライディングリロード",
}

# Event driftstones absent from the official guide site (see event_gear.json).
# Featured skills per the official help page "Skills Obtainable from
# Mysterious Driftstones"; full pools/probabilities are unpublished.
EVENT_DRIFTSTONE_NAMES = {
    "en": {"MYSTERIOUS_A": "Mysterious Driftstone A", "MYSTERIOUS_B": "Mysterious Driftstone B", "MYSTERIOUS_C": "Mysterious Driftstone C", "MYSTERIOUS_D": "Mysterious Driftstone D", "MYSTERIOUS_E": "Mysterious Driftstone E", "MYSTERIOUS_F": "Mysterious Driftstone F", "MYSTERIOUS_G": "Mysterious Driftstone G", "MYSTERIOUS_H": "Mysterious Driftstone H", "MYSTERIOUS_I": "Mysterious Driftstone I", "MYSTERIOUS_J": "Mysterious Driftstone J", "MYSTERIOUS_K": "Mysterious Driftstone K", "MYSTERIOUS_L": "Mysterious Driftstone L", "MYSTERIOUS_M": "Mysterious Driftstone M", "MYSTERIOUS_N": "Mysterious Driftstone N", "MYSTERIOUS_O": "Mysterious Driftstone O", "MYSTERIOUS_P": "Mysterious Driftstone P", "MYSTERIOUS_Q": "Mysterious Driftstone Q", "MYSTERIOUS_R": "Mysterious Driftstone R", "MYSTERIOUS_S": "Mysterious Driftstone S", "MYSTERIOUS_T": "Mysterious Driftstone T", "MYSTERIOUS_U": "Mysterious Driftstone U", "MYSTERIOUS_V": "Mysterious Driftstone V", "MYSTERIOUS_W": "Mysterious Driftstone W", "MYSTERIOUS_X": "Mysterious Driftstone X"},
    "ja": {"MYSTERIOUS_A": "なぞの漂流石【A】", "MYSTERIOUS_B": "なぞの漂流石【B】", "MYSTERIOUS_C": "なぞの漂流石【C】", "MYSTERIOUS_D": "なぞの漂流石【D】", "MYSTERIOUS_E": "なぞの漂流石【E】", "MYSTERIOUS_F": "なぞの漂流石【F】", "MYSTERIOUS_G": "なぞの漂流石【G】", "MYSTERIOUS_H": "なぞの漂流石【H】", "MYSTERIOUS_I": "なぞの漂流石【I】", "MYSTERIOUS_J": "なぞの漂流石【J】", "MYSTERIOUS_K": "なぞの漂流石【K】", "MYSTERIOUS_L": "なぞの漂流石【L】", "MYSTERIOUS_M": "なぞの漂流石【M】", "MYSTERIOUS_N": "なぞの漂流石【N】", "MYSTERIOUS_O": "なぞの漂流石【O】", "MYSTERIOUS_P": "なぞの漂流石【P】", "MYSTERIOUS_Q": "なぞの漂流石【Q】", "MYSTERIOUS_R": "なぞの漂流石【R】", "MYSTERIOUS_S": "なぞの漂流石【S】", "MYSTERIOUS_T": "なぞの漂流石【T】", "MYSTERIOUS_U": "なぞの漂流石【U】", "MYSTERIOUS_V": "なぞの漂流石【V】", "MYSTERIOUS_W": "なぞの漂流石【W】", "MYSTERIOUS_X": "なぞの漂流石【X】"},
}

# Per-locale event/style name tables: (event names, event skill names,
# series labels, style names, bone-series descriptive label).
LOCALE_TABLES = {
    "en": (EVENT_NAMES_EN, EVENT_SKILL_NAMES_EN, EVENT_SERIES_NAMES_EN,
           STYLE_NAMES_EN, "Bone Series"),
    "ja": (EVENT_NAMES_JA, EVENT_SKILL_NAMES_JA, EVENT_SERIES_NAMES_JA,
           STYLE_NAMES_JA, "骨武器シリーズ"),
}

# Extra official guideTranslations keys the UI shows (kinsect spec terms).
TERM_PREFIXES = ("ATTACK_TYPE_", "BONUS_", "PARAMETER_TYPE_", "ATTACK_ATTRIBUTE_")


def load_raw(locale, name):
    path = os.path.join(ROOT, "scripts", "raw", locale, name)
    if not os.path.exists(path):
        sys.exit(f"missing {path}; run: python3 scripts/scrape.py --locale {locale}")
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--locale", default="en")
    args = parser.parse_args()
    locale = args.locale
    if locale == "zh":
        sys.exit("zh is the base data (game.json); no overlay needed")

    monsters_page = load_raw(locale, "monsters.json")
    weapons_page = load_raw(locale, "weapons.json")
    armor_page = load_raw(locale, "armor.json")
    skills_page = load_raw(locale, "skills.json")
    details = load_raw(locale, "monster_details.json")

    # Reuse build_data builders on the localized pages so name logic
    # matches the zh build exactly (mirrors build_data.main()).
    skills = build_data.build_skills(skills_page, armor_page["guideTranslations"])
    translations = {}
    for page in (monsters_page, skills_page, armor_page, weapons_page):
        translations.update(page["guideTranslations"])
    monsters = build_data.build_monsters(monsters_page, details)
    weapons = build_data.build_weapons(weapons_page, skills, translations)
    armor = build_data.build_armor(armor_page, skills, translations)
    driftstones = build_data.build_driftstones(skills_page)

    elements = {}
    for key, value in translations.items():
        if key.startswith("ELEMENT_") and not key.endswith("_SHORT"):
            code = key.replace("ELEMENT_", "")
            if code == "NO":
                code = "NO_ELEMENT"
            if code in build_data.ELEMENT_COLORS:
                short = translations.get(f"ELEMENT_{key[8:]}_SHORT", value)
                elements[code] = {"name": value, "short": short}
    weapon_types = [
        {"id": type_id, "name": translations[f"WEAPON_TYPE_{i:02d}"]}
        for i, (type_id, _zh) in enumerate(build_data.WEAPON_TYPES)
    ]
    armor_parts = [
        {"id": part_id, "name": translations[f"ARMOR_TYPE_{i:02d}"]}
        for i, (part_id, _zh) in enumerate(build_data.ARMOR_PARTS)
    ]
    # Skill category labels are hardcoded zh in build_data; the official
    # guideTranslations carry them under the bare category ids
    # (ATTACK_BOOST/ELEMENT_BOOST/BATTLE_ACTION/DEFENCE_BOOST/OTHERS,
    # verified en/zh 2026-12-23).
    skill_categories = [
        {"id": cat_id, "name": translations[cat_id]}
        for cat_id in build_data.SKILL_CATEGORY_NAMES
    ]

    overlay = {
        "locale": locale,
        "elements": {
            code: {"name": info["name"], "short": info["short"]}
            for code, info in elements.items()
        },
        "weaponTypes": {opt["id"]: opt["name"] for opt in weapon_types},
        "armorParts": {opt["id"]: opt["name"] for opt in armor_parts},
        "skillCategories": {opt["id"]: opt["name"] for opt in skill_categories},
        "skills": {
            skill["id"]: {
                "name": skill["name"],
                "levels": {str(lv["lv"]): lv["desc"] for lv in skill["levels"]},
            }
            for skill in skills.values()
        },
        "weapons": {
            weapon["id"]: {
                "name": weapon["name"],
                "seriesName": weapon["seriesName"],
                "grades": {str(g["g"]): g["name"] for g in weapon["grades"]},
            }
            for weapon in weapons
        },
        "armor": {
            piece["id"]: {"name": piece["name"], "seriesName": piece["seriesName"]}
            for piece in armor
        },
        "monsters": {
            monster["id"]: {
                "name": monster["name"],
                "habitat": monster["habitat"],
                "species": monster["species"],
                "size": monster["size"],
                "parts": monster["parts"],
                "items": [item["name"] for item in monster["items"]],
                "description": monster["description"],
                "tips": monster["tips"],
            }
            for monster in monsters
        },
        "driftstones": {stone["id"]: stone["name"] for stone in driftstones},
        "terms": {},
        "styles": {},
        "spNames": {},
    }

    # SP skill names per weapon type (scripts/scrape_sp.py --locale <locale>).
    sp_path = os.path.join(ROOT, "scripts", "raw", locale, "sp_names.json")
    if os.path.exists(sp_path):
        with open(sp_path, encoding="utf-8") as f:
            overlay["spNames"] = {k: v for k, v in json.load(f).items() if v}
    else:
        print(f"! no {sp_path}; SP names will fall back to zh")

    for key, value in translations.items():
        if key.startswith(TERM_PREFIXES):
            overlay["terms"][key] = value

    if locale in LOCALE_TABLES:
        event_names, event_skills, series_names, style_names, bone_label = (
            LOCALE_TABLES[locale]
        )
        overlay["styles"] = dict(style_names)
        for item_id, name in event_names.items():
            target = overlay["weapons"] if item_id.startswith(("EVENT_", "HOPE_")) and item_id in _event_weapon_ids() else overlay["armor"]
            target[item_id] = {"name": name}
        for skill_id, name in event_skills.items():
            overlay["skills"][skill_id] = {"name": name, "levels": {}}
        overlay["driftstones"].update(EVENT_DRIFTSTONE_NAMES.get(locale, {}))
        # Series names for event gear + bone series descriptive labels.
        overlay["seriesNames"] = dict(series_names)
        # build_weapons falls back to the zh bone-series label; replace it.
        for entry in overlay["weapons"].values():
            if entry.get("seriesName") in build_data.BONE_SERIES.values():
                entry["seriesName"] = bone_label

    out_path = os.path.join(ROOT, "public", "data", f"locale-{locale}.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(overlay, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    counts = {
        key: len(overlay[key])
        for key in ("weapons", "armor", "skills", "monsters", "driftstones", "terms", "styles")
    }
    print(f"wrote {out_path} ({os.path.getsize(out_path)} bytes) {counts}")


_EVENT_WEAPON_IDS = None


def _event_weapon_ids():
    global _EVENT_WEAPON_IDS
    if _EVENT_WEAPON_IDS is None:
        manifest = json.loads(build_data.EVENT_MANIFEST.read_text(encoding="utf-8"))
        _EVENT_WEAPON_IDS = {entry["id"] for entry in manifest["weapons"]}
    return _EVENT_WEAPON_IDS


if __name__ == "__main__":
    main()
