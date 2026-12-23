import type { Weapon} from "../types";

export interface WeaponStyle {
id: string;
name: string;
/** Official English name (help center en pages, checked 2026-12-23). */
nameEn: string;
/** Official Japanese name (help center ja pages, checked 2026-12-23). */
nameJa: string;
}

/**
* The two selectable styles per weapon type.
* Names from the official Monster Hunter Now help center
* (niantic.helpshift.com, 「風格（武器類型）」 pages, checked 2026-12-21).
* Style ids are stable slugs used in saved builds and share codes;
* do not rename them once shipped.
*/
export const WEAPON_STYLES: Record<string, [WeaponStyle, WeaponStyle]> = {
GREAT_SWORD: [
{ id: "surge-slash", name: "流水風格", nameEn: "Surge Slash", nameJa: "流斬り"},
{ id: "rage-slash", name: "激昂斬", nameEn: "Rage Slash", nameJa: "激昂斬"},
],
SWORD_SHIELD: [
{ id: "drill-slash", name: "穿刺斬", nameEn: "Drill Slash", nameJa: "穿ち斬り"},
{ id: "perfect-rush", name: "精準突擊", nameEn: "Perfect Rush", nameJa: "ジャストラッシュ"},
],
DUAL_BLADES: [
{ id: "feral-demon-mode", name: "鬼人化", nameEn: "Feral Demon Mode", nameJa: "鬼人化【獣】"},
{ id: "spiral-slash", name: "螺旋斬", nameEn: "Spiral Slash", nameJa: "螺旋斬"},
],
LONG_SWORD: [
{ id: "sacred-sheathe", name: "威合", nameEn: "Sacred Sheathe Combo", nameJa: "威合"},
{ id: "spirit-reckoning", name: "氣刃無雙斬", nameEn: "Spirit Reckoning", nameJa: "気刃無双斬り"},
],
HAMMER: [
{ id: "water-strike", name: "水面打擊", nameEn: "Water Strike", nameJa: "水面打ち"},
{ id: "meteor-crater", name: "流星穿地擊", nameEn: "Impact Crater", nameJa: "インパクトクレーター"},
],
HUNTING_HORN: [
{ id: "agile-melody", name: "敏捷的旋律", nameEn: "Fleeting Melody", nameJa: "敏捷の旋律"},
{ id: "echo-attack", name: "響打", nameEn: "Shockwave", nameJa: "響打"},
],
LANCE: [
{ id: "shield-tackle", name: "盾擊衝撞", nameEn: "Shield Tackle", nameJa: "シールドタックル"},
{ id: "precise-guard", name: "精準防禦", nameEn: "Insta-Block", nameJa: "ジャストガード"},
],
GUNLANCE: [
{ id: "blast-dash", name: "暴風衝刺", nameEn: "Blast Dash", nameJa: "ブラストダッシュ"},
{ id: "guard-reload", name: "防禦裝填", nameEn: "Guard Reload", nameJa: "ガードリロード"},
],
SWITCH_AXE: [
{ id: "soaring-wyvern-blade", name: "飛翔龍劍", nameEn: "Soaring Wyvern Blade", nameJa: "飛翔竜剣"},
{ id: "elemental-counter", name: "屬性裝填反擊", nameEn: "Elemental Burst Counter", nameJa: "属性充填カウンター"},
],
CHARGE_BLADE: [
{ id: "sword-boost", name: "劍強化", nameEn: "Sword Boost", nameJa: "剣強化"},
{ id: "axe-boost", name: "斧強化", nameEn: "Axe Boost", nameJa: "斧強化"},
],
INSECT_GLAIVE: [
{ id: "kinsect-slash", name: "操蟲斬", nameEn: "Kinsect Slash", nameJa: "操虫斬り"},
{ id: "kinsect-awakening", name: "覺蟲擊", nameEn: "Awakened Kinsect Attack (AKA)", nameJa: "覚蟲撃"},
],
BOW: [
{ id: "dodgebolt", name: "躲避箭斬", nameEn: "Dodgebolt", nameJa: "身躱し矢斬り"},
{ id: "power-volley", name: "剛連射", nameEn: "Power Volley", nameJa: "剛連射"},
],
HEAVY_BOWGUN: [
{ id: "guard-reload", name: "防禦裝填", nameEn: "Guard Reload", nameJa: "ガードリロード"},
{ id: "crouching-shot", name: "蹲伏射擊", nameEn: "Crouching Shot", nameJa: "しゃがみ撃ち"},
],
LIGHT_BOWGUN: [
{ id: "stepping-shot", name: "墊步射擊", nameEn: "Stepping Shot", nameJa: "ステップショット"},
{ id: "sliding-reload", name: "滑行裝填", nameEn: "Sliding Reload", nameJa: "スライディングリロード"},
],
};

/** Style customization unlocks at grade 8. */
export const STYLE_MIN_GRADE = 8;

export function stylesForType(weaponType: string): WeaponStyle[] {
return WEAPON_STYLES[weaponType]?? [];
}

export function styleName(
weaponType: string,
styleId: string | null | undefined,
locale: "zh" | "en" | "ja" = "zh",
): string | null {
if (!styleId) return null;
const style = stylesForType(weaponType).find((entry) => entry.id === styleId);
if (!style) return null;
return locale === "en" ? style.nameEn : locale === "ja" ? style.nameJa : style.name;
}

/** Display name of a style entry in the given locale. */
export function styleDisplayName(style: WeaponStyle, locale: "zh" | "en" | "ja"): string {
return locale === "en" ? style.nameEn : locale === "ja" ? style.nameJa : style.name;
}

/** Whether this weapon at this grade can have a style attached. */
export function canSelectStyle(weapon: Weapon, grade: number): boolean {
return Boolean(weapon.customizationSpec?.styleSelectable) && grade >= STYLE_MIN_GRADE;
}

/** Drops a style id that does not belong to the weapon type. */
export function validStyleId(weaponType: string, styleId: string | null | undefined): string | null {
if (!styleId) return null;
return stylesForType(weaponType).some((style) => style.id === styleId)? styleId: null;
}
