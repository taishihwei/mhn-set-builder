import type { GameData} from "../types";
import { PARTS} from "./game";
import { WEAPON_STYLES} from "./styles";

/**
* Parse OCR text from a Traditional Chinese build card (mhnow.me / mhn.quest
* style screenshots) into candidate equipment for the manual builder.
*
* Strategy: dictionary matching against zh equipment / series / monster /
* skill / style names (kept in `aliases` when a locale overlay is applied),
* longest match wins, with a conservative edit-distance fallback for OCR
* typos. Equipment blocks are expected in weapon → head → chest → arms →
* torso → legs order, which both card formats use. Ambiguous or missing
* slots are reported as warnings for the confirmation UI instead of being
* guessed silently.
*/

export type OcrSlotId = "weapon" | (typeof PARTS)[number];

export interface OcrCandidate {
id: string;
score: number;
}

export interface OcrSlotResult {
slot: OcrSlotId;
/** Ranked candidates, best first (empty when nothing matched). */
candidates: OcrCandidate[];
chosenId: string | null;
grade: number;
gradeGuessed: boolean;
/** Driftstone skill ids read from the card (armor slots only). */
driftSkillIds: string[];
/** Raw OCR line that anchored this slot, for display. */
matchedText: string;
/** Warning codes: notFound | ambiguous | gradeGuessed | driftUnknown. */
warnings: string[];
}

export interface OcrParseResult {
slots: OcrSlotResult[];
styleId: string | null;
}

const PART_CHARS: Record<string, string> = {
HEAD: "頭",
CHEST: "身",
ARMS: "手",
TORSO: "腰",
LEGS: "腳",
};

/** zh weapon type names, used for aliases like 怨虎龍操蟲棍. */
const TYPE_NAMES_ZH: Record<string, string> = {
GREAT_SWORD: "大劍",
SWORD_SHIELD: "單手劍",
DUAL_BLADES: "雙劍",
LONG_SWORD: "太刀",
HAMMER: "大錘",
HUNTING_HORN: "狩獵笛",
LANCE: "長槍",
GUNLANCE: "銃槍",
SWITCH_AXE: "斬擊斧",
CHARGE_BLADE: "充能斧",
INSECT_GLAIVE: "操蟲棍",
BOW: "弓",
HEAVY_BOWGUN: "重弩",
LIGHT_BOWGUN: "輕弩",
};

const ARMOR_SUFFIXES = ["頭盔", "鎧甲", "腕甲", "腰甲", "護腿", "頭部", "腳部"];

/** Strip spacing/punctuation variants OCR tends to mangle. */
export function normalizeOcrText(text: string): string {
return text
.replace(/[\s　]+/g, "")
.replace(/[．・·•]/g, "")
.replace(/[[\]]/g, "")
.replace(/[０-９]/g, (ch) => String(ch.charCodeAt(0) - 0xff10))
.replace(/[Ｇｇ]/g, "G")
.toUpperCase();
}

interface Term {
text: string;
kind: "weapon" | "armor";
id: string;
spec: number;
}

function zhName(name: string, aliases?: string): string {
// With a locale overlay, `name` is localized and the zh original is the
// first aliases token.
return aliases? aliases.split(" ")[0]: name;
}

function seriesStem(seriesName: string): string {
return seriesName.replace(/^活動：/, "").replace(/系列$/, "");
}

// Card labels drop the year: 活動：萬聖節2024 is shown as 萬聖節系列.
function seriesStems(seriesName: string): string[] {
const stem = seriesStem(seriesName);
const noYear = stem.replace(/\d{4}.*$/, "");
return [...new Set([stem, noYear])].filter(Boolean);
}

function buildTerms(data: GameData): Term[] {
const monsters = new Map(data.monsters.map((m) => [m.id, zhName(m.name, m.aliases)]));
const monsterOf = (series: string) =>
monsters.get(series.replace(/^SERIES_/, "").toLowerCase())?? null;
const terms: Term[] = [];
const add = (text: string, kind: Term["kind"], id: string, spec: number) => {
const normalized = normalizeOcrText(text);
if (normalized.length >= 2) terms.push({ text: normalized, kind, id, spec});
};

for (const weapon of data.weapons) {
const name = zhName(weapon.name, weapon.aliases);
const series = weapon.aliases? weapon.aliases.split(" ")[1]?? weapon.seriesName: weapon.seriesName;
const monster = monsterOf(weapon.series);
add(name, "weapon", weapon.id, 100);
const gradeNames = weapon.aliases
? weapon.aliases.split(" ").slice(2)
: weapon.grades.map((g) => g.name);
for (const gradeName of gradeNames) add(gradeName, "weapon", weapon.id, 95);
if (monster && TYPE_NAMES_ZH[weapon.type]) {
add(monster + TYPE_NAMES_ZH[weapon.type], "weapon", weapon.id, 90);
}
add(series, "weapon", weapon.id, 60);
for (const stem of seriesStems(series)) {
add(`${stem}系列`, "weapon", weapon.id, 60);
add(stem, "weapon", weapon.id, 55);
}
if (monster) add(monster, "weapon", weapon.id, 40);
}
for (const piece of data.armor) {
const name = zhName(piece.name, piece.aliases);
const series = piece.aliases? piece.aliases.split(" ")[1]?? piece.seriesName: piece.seriesName;
const monster = monsterOf(piece.series);
const partChar = PART_CHARS[piece.part]?? "";
add(name, "armor", piece.id, 100);
if (monster && partChar) add(monster + partChar, "armor", piece.id, 90);
let stem = name.replace(/【[^】]*】$/, "");
for (const suffix of ARMOR_SUFFIXES) {
if (stem.endsWith(suffix)) stem = stem.slice(0, -suffix.length);
}
if (partChar && stem!== name) add(stem + partChar, "armor", piece.id, 85);
add(series, "armor", piece.id, 60);
for (const stem of seriesStems(series)) {
add(`${stem}系列`, "armor", piece.id, 60);
add(stem, "armor", piece.id, 55);
}
if (monster) add(monster, "armor", piece.id, 50);
}
return terms;
}

function editDistance(a: string, b: string): number {
const dp = Array.from({ length: a.length + 1}, (_, i) => i);
for (let j = 1; j <= b.length; j++) {
let prev = dp[0];
dp[0] = j;
for (let i = 1; i <= a.length; i++) {
const cur = dp[i];
dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + (a[i - 1] === b[j - 1]? 0: 1));
prev = cur;
}
}
return dp[a.length];
}

interface LineMatch {
lineIndex: number;
terms: Term[];
fuzzy: boolean;
}

export function parseOcrBuild(text: string, data: GameData): OcrParseResult {
const rawLines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
const lines = rawLines.map(normalizeOcrText);
const terms = buildTerms(data);
const skillByName = new Map<string, string>();
for (const skill of data.skills) {
skillByName.set(normalizeOcrText(zhName(skill.name, skill.aliases)), skill.id);
}
const skillNames = [...skillByName.keys()].sort((a, b) => b.length - a.length);
const meldable = new Set(data.driftstones.flatMap((stone) => stone.skills.map(([id]) => id)));

const skillSpans = (line: string): [number, number][] => {
const spans: [number, number][] = [];
for (const name of skillNames) {
let from = 0;
for (;;) {
const at = line.indexOf(name, from);
if (at < 0) break;
spans.push([at, at + name.length]);
from = at + name.length;
}
}
return spans;
};

// Anchor lines: lines containing an equipment dictionary term. A term
// inside a skill name (嵐龍 inside 嵐龍的驟天) does not count.
const anchors: LineMatch[] = [];
lines.forEach((line, lineIndex) => {
const spans = skillSpans(line);
const hits = terms.filter((term) => {
const at = line.indexOf(term.text);
if (at < 0) return false;
return!spans.some(([start, end]) => at >= start && at + term.text.length <= end && end - start > term.text.length);
});
if (hits.length) {
const bestLen = Math.max(...hits.map((hit) => hit.text.length));
anchors.push({ lineIndex, terms: hits.filter((hit) => hit.text.length === bestLen), fuzzy: false});
return;
}
// Fuzzy fallback for OCR typos (e.g. 慘爪龍 read as 修爪龍): one edit on
// a CJK run of 3+ chars, never inside a recognized skill name.
if (spans.length) return;
const runs = line.match(/[一-鿿]{3,}/g)?? [];
const fuzzyHits: Term[] = [];
for (const run of runs) {
for (const term of terms) {
if (Math.abs(term.text.length - run.length) > 1) continue;
if (!/[一-鿿]/.test(term.text)) continue;
if (editDistance(run, term.text) <= 1) {
fuzzyHits.push({...term, spec: term.spec - 30});
}
}
}
if (fuzzyHits.length) anchors.push({ lineIndex, terms: fuzzyHits, fuzzy: true});
});

const slotIds: OcrSlotId[] = ["weapon",...PARTS];
const chosenAnchors = anchors.slice(0, slotIds.length);

// Style: exact style name anywhere, preferring the weapon block.
const styleHits: { id: string; type: string; lineIndex: number}[] = [];
for (const [type, styles] of Object.entries(WEAPON_STYLES)) {
for (const style of styles) {
const name = normalizeOcrText(style.name);
lines.forEach((line, lineIndex) => {
if (line.includes(name)) styleHits.push({ id: style.id, type, lineIndex});
});
}
}

const weaponById = new Map(data.weapons.map((w) => [w.id, w]));
const armorById = new Map(data.armor.map((a) => [a.id, a]));

const slots: OcrSlotResult[] = slotIds.map((slot, slotIndex) => {
const anchor = chosenAnchors[slotIndex];
const warnings: string[] = [];
if (!anchor) {
return {
slot,
candidates: [],
chosenId: null,
grade: slot === "weapon"? 10: 8,
gradeGuessed: true,
driftSkillIds: [],
matchedText: "",
warnings: ["notFound"],
};
}
const nextAnchorLine = chosenAnchors[slotIndex + 1]?.lineIndex?? lines.length;
const blockEnd = Math.min(nextAnchorLine, anchor.lineIndex + 7);
const blockLines = lines.slice(anchor.lineIndex, blockEnd);

// Grade markers: a single G value is the piece grade (mhn.quest);
// several values are unlock thresholds (mhnow.me) so take the max and
// flag it as guessed.
const gradeValues = [
...new Set(
blockLines.flatMap((line) => [...line.matchAll(/G(\d{1,2})/g)].map((m) => Number(m[1]))),
),
].filter((g) => g >= 1 && g <= 10);
let grade: number;
let gradeGuessed: boolean;
if (gradeValues.length === 1) {
grade = gradeValues[0];
gradeGuessed = false;
} else if (gradeValues.length > 1) {
grade = Math.max(...gradeValues);
gradeGuessed = true;
} else {
grade = slot === "weapon"? 10: 8;
gradeGuessed = true;
}
if (gradeGuessed) warnings.push("gradeGuessed");

// Skills listed right under the name (first 3 lines) score candidates;
// bullet / bare skill lines are driftstone skills (mhn.quest format).
const blockSkills: { id: string; level: number | null}[] = [];
const driftSkillIds: string[] = [];
blockLines.forEach((line, offset) => {
if (offset === 0) return;
for (const name of skillNames) {
const at = line.indexOf(name);
if (at < 0) continue;
const after = line.slice(at + name.length);
const levelMatch = after.match(/^(\d)/);
const id = skillByName.get(name)!;
const isDriftLine =
/^[●⬢⬣◆◇・\-]/.test(rawLines[anchor.lineIndex + offset]?? "") ||
line === name;
if (isDriftLine &&!levelMatch) {
if (meldable.has(id) &&!driftSkillIds.includes(id)) driftSkillIds.push(id);
} else if (offset <= 3) {
blockSkills.push({ id, level: levelMatch? Number(levelMatch[1]): null});
}
}
});

const styleForSlot =
slot === "weapon"
? styleHits.find((hit) => hit.lineIndex < blockEnd)?? styleHits[0]?? null
: null;

const scores = new Map<string, number>();
for (const term of anchor.terms) {
if (slot === "weapon" && term.kind!== "weapon") continue;
if (slot!== "weapon") {
if (term.kind!== "armor") continue;
if (armorById.get(term.id)?.part!== slot) continue;
}
const current = scores.get(term.id)?? -Infinity;
scores.set(term.id, Math.max(current, term.spec));
}
for (const [id, base] of scores) {
let score = base;
const pieceSkills =
slot === "weapon"
? (weaponById.get(id)?.grades.find((g) => g.g === grade)??
weaponById.get(id)?.grades[weaponById.get(id)!.grades.length - 1])?.skills?? []
: (armorById.get(id)?.grades.find((g) => g.g === grade)??
armorById.get(id)?.grades[armorById.get(id)!.grades.length - 1])?.skills?? [];
for (const blockSkill of blockSkills) {
const found = pieceSkills.find(([skillId]) => skillId === blockSkill.id);
if (found) score += blockSkill.level === found[1]? 25: 12;
}
if (slot === "weapon" && styleForSlot) {
score += weaponById.get(id)?.type === styleForSlot.type? 15: -50;
}
scores.set(id, score);
}
const candidates = [...scores.entries()]
.map(([id, score]) => ({ id, score}))
.sort((a, b) => b.score - a.score)
.slice(0, 5);
const chosenId = candidates[0]?.id?? null;
if (!chosenId) warnings.push("notFound");
if (candidates.length > 1 && candidates[0].score - candidates[1].score < 10) {
warnings.push("ambiguous");
}
if (slot!== "weapon" && chosenId && driftSkillIds.length === 0) {
const piece = armorById.get(chosenId);
const slots =
(piece?.grades.find((g) => g.g === grade)?? piece?.grades[piece.grades.length - 1])?.slots?? 0;
if (slots > 0) warnings.push("driftUnknown");
}

return {
slot,
candidates,
chosenId,
grade,
gradeGuessed,
driftSkillIds,
matchedText: rawLines[anchor.lineIndex]?? "",
warnings,
};
});

const weaponSlot = slots[0];
const weaponType = weaponSlot.chosenId
? weaponById.get(weaponSlot.chosenId)?.type
: undefined;
const styleHit =
styleHits.find((hit) => hit.type === weaponType)??
(weaponType? null: styleHits[0]?? null);

return { slots, styleId: styleHit?.id?? null};
}
