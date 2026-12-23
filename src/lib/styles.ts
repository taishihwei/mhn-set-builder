import type { Weapon} from "../types";

export interface WeaponStyle {
id: string;
name: string;
/** Official English name (help center en pages, checked 2026-12-23). */
nameEn: string;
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
{ id: "surge-slash", name: "流水風格", nameEn: "Surge Slash"},
{ id: "rage-slash", name: "激昂斬", nameEn: "Rage Slash"},
],
SWORD_SHIELD: [
{ id: "drill-slash", name: "穿刺斬", nameEn: "Drill Slash"},
{ id: "perfect-rush", name: "精準突擊", nameEn: "Perfect Rush"},
],
DUAL_BLADES: [
{ id: "feral-demon-mode", name: "鬼人化", nameEn: "Feral Demon Mode"},
{ id: "spiral-slash", name: "螺旋斬", nameEn: "Spiral Slash"},
],
LONG_SWORD: [
{ id: "sacred-sheathe", name: "威合", nameEn: "Sacred Sheathe Combo"},
{ id: "spirit-reckoning", name: "氣刃無雙斬", nameEn: "Spirit Reckoning"},
],
HAMMER: [
{ id: "water-strike", name: "水面打擊", nameEn: "Water Strike"},
{ id: "meteor-crater", name: "流星穿地擊", nameEn: "Impact Crater"},
],
HUNTING_HORN: [
{ id: "agile-melody", name: "敏捷的旋律", nameEn: "Fleeting Melody"},
{ id: "echo-attack", name: "響打", nameEn: "Shockwave"},
],
LANCE: [
{ id: "shield-tackle", name: "盾擊衝撞", nameEn: "Shield Tackle"},
{ id: "precise-guard", name: "精準防禦", nameEn: "Insta-Block"},
],
GUNLANCE: [
{ id: "blast-dash", name: "暴風衝刺", nameEn: "Blast Dash"},
{ id: "guard-reload", name: "防禦裝填", nameEn: "Guard Reload"},
],
SWITCH_AXE: [
{ id: "soaring-wyvern-blade", name: "飛翔龍劍", nameEn: "Soaring Wyvern Blade"},
{ id: "elemental-counter", name: "屬性裝填反擊", nameEn: "Elemental Burst Counter"},
],
CHARGE_BLADE: [
{ id: "sword-boost", name: "劍強化", nameEn: "Sword Boost"},
{ id: "axe-boost", name: "斧強化", nameEn: "Axe Boost"},
],
INSECT_GLAIVE: [
{ id: "kinsect-slash", name: "操蟲斬", nameEn: "Kinsect Slash"},
{ id: "kinsect-awakening", name: "覺蟲擊", nameEn: "Awakened Kinsect Attack (AKA)"},
],
BOW: [
{ id: "dodgebolt", name: "躲避箭斬", nameEn: "Dodgebolt"},
{ id: "power-volley", name: "剛連射", nameEn: "Power Volley"},
],
HEAVY_BOWGUN: [
{ id: "guard-reload", name: "防禦裝填", nameEn: "Guard Reload"},
{ id: "crouching-shot", name: "蹲伏射擊", nameEn: "Crouching Shot"},
],
LIGHT_BOWGUN: [
{ id: "stepping-shot", name: "墊步射擊", nameEn: "Stepping Shot"},
{ id: "sliding-reload", name: "滑行裝填", nameEn: "Sliding Reload"},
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
locale: "zh" | "en" = "zh",
): string | null {
if (!styleId) return null;
const style = stylesForType(weaponType).find((entry) => entry.id === styleId);
if (!style) return null;
return locale === "en" ? style.nameEn : style.name;
}

/** Display name of a style entry in the given locale. */
export function styleDisplayName(style: WeaponStyle, locale: "zh" | "en"): string {
return locale === "en" ? style.nameEn : style.name;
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
