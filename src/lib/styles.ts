import type { Weapon} from "../types";

export interface WeaponStyle {
id: string;
name: string;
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
{ id: "surge-slash", name: "流水風格"},
{ id: "rage-slash", name: "激昂斬"},
],
SWORD_SHIELD: [
{ id: "drill-slash", name: "穿刺斬"},
{ id: "perfect-rush", name: "精準突擊"},
],
DUAL_BLADES: [
{ id: "feral-demon-mode", name: "鬼人化"},
{ id: "spiral-slash", name: "螺旋斬"},
],
LONG_SWORD: [
{ id: "sacred-sheathe", name: "威合"},
{ id: "spirit-reckoning", name: "氣刃無雙斬"},
],
HAMMER: [
{ id: "water-strike", name: "水面打擊"},
{ id: "meteor-crater", name: "流星穿地擊"},
],
HUNTING_HORN: [
{ id: "agile-melody", name: "敏捷的旋律"},
{ id: "echo-attack", name: "響打"},
],
LANCE: [
{ id: "shield-tackle", name: "盾擊衝撞"},
{ id: "precise-guard", name: "精準防禦"},
],
GUNLANCE: [
{ id: "blast-dash", name: "暴風衝刺"},
{ id: "guard-reload", name: "防禦裝填"},
],
SWITCH_AXE: [
{ id: "soaring-wyvern-blade", name: "飛翔龍劍"},
{ id: "elemental-counter", name: "屬性裝填反擊"},
],
CHARGE_BLADE: [
{ id: "sword-boost", name: "劍強化"},
{ id: "axe-boost", name: "斧強化"},
],
INSECT_GLAIVE: [
{ id: "kinsect-slash", name: "操蟲斬"},
{ id: "kinsect-awakening", name: "覺蟲擊"},
],
BOW: [
{ id: "dodgebolt", name: "躲避箭斬"},
{ id: "power-volley", name: "剛連射"},
],
HEAVY_BOWGUN: [
{ id: "guard-reload", name: "防禦裝填"},
{ id: "crouching-shot", name: "蹲伏射擊"},
],
LIGHT_BOWGUN: [
{ id: "stepping-shot", name: "墊步射擊"},
{ id: "sliding-reload", name: "滑行裝填"},
],
};

/** Style customization unlocks at grade 8. */
export const STYLE_MIN_GRADE = 8;

export function stylesForType(weaponType: string): WeaponStyle[] {
return WEAPON_STYLES[weaponType]?? [];
}

export function styleName(weaponType: string, styleId: string | null | undefined): string | null {
if (!styleId) return null;
return stylesForType(weaponType).find((style) => style.id === styleId)?.name?? null;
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
