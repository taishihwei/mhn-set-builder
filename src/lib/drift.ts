import type { Driftstone } from "../types";

/** Total melding weight of a driftstone; each skill entry carries its own weight. */
export function stoneTotalWeight(stone: Driftstone): number {
  return stone.skills.reduce((sum, [, , weight]) => sum + weight, 0);
}

/**
 * Probability that one melding of this stone yields any of the target skills.
 * Outcomes within a stone are mutually exclusive, so target weights simply add up.
 */
export function targetProbability(stone: Driftstone, targetSkillIds: readonly string[]): number {
  const total = stoneTotalWeight(stone);
  if (!total || targetSkillIds.length === 0) return 0;
  const targets = new Set(targetSkillIds);
  const matched = stone.skills.reduce(
    (sum, [id, , weight]) => (targets.has(id) ? sum + weight : sum),
    0,
  );
  return matched / total;
}

/** Mean number of meldings to obtain the target once (geometric distribution). */
export function expectedAttempts(probability: number): number | null {
  if (probability <= 0) return null;
  return 1 / probability;
}

/** Probability of obtaining the target at least once within `attempts` meldings. */
export function cumulativeProbability(probability: number, attempts: number): number {
  const count = Math.max(0, Math.floor(attempts));
  if (count === 0 || probability <= 0) return 0;
  if (probability >= 1) return 1;
  return 1 - Math.pow(1 - probability, count);
}

/** Meldings needed so the chance of at least one success reaches `confidence`. */
export function attemptsForConfidence(probability: number, confidence: number): number | null {
  if (probability <= 0) return null;
  if (probability >= 1) return 1;
  if (confidence <= 0) return 0;
  if (confidence >= 1) return null;
  return Math.ceil(Math.log(1 - confidence) / Math.log(1 - probability));
}

/** 0.0315 -> "3.15%", 0.03 -> "3%", 0.263 -> "26.3%", 1 -> "100%". */
export function formatPercent(probability: number): string {
  if (probability <= 0) return "0%";
  if (probability >= 0.99995) return "100%";
  const value = probability * 100;
  const text = value >= 10 ? value.toFixed(1) : value.toFixed(2);
  return `${text.replace(/\.?0+$/, "")}%`;
}

/** 33.333 -> "33.3", 20 -> "20", 1 -> "1". */
export function formatAttempts(attempts: number): string {
  const text = attempts >= 100 ? attempts.toFixed(0) : attempts.toFixed(1);
  return text.replace(/\.0$/, "");
}

export interface DriftSkillSource {
  stoneId: string;
  stoneName: string;
  stoneAliases?: string;
  /** Meld probability from this stone; null when unpublished (mysterious stones). */
  probability: number | null;
}

export interface MeldableSkill {
  skillId: string;
  level: number;
  sources: DriftSkillSource[];
}

/**
 * Invert the stone -> skills data into skill -> sources for the skill-first
 * picker. Sources sort guaranteed (pure stone, 100%) first, then by
 * probability descending, unpublished-probability stones last.
 */
export function meldableSkills(stones: readonly Driftstone[]): MeldableSkill[] {
  const bySkill = new Map<string, MeldableSkill>();
  for (const stone of stones) {
    const total = stoneTotalWeight(stone);
    for (const [skillId, level, weight] of stone.skills) {
      let entry = bySkill.get(skillId);
      if (!entry) {
        entry = { skillId, level, sources: [] };
        bySkill.set(skillId, entry);
      }
      entry.sources.push({
        stoneId: stone.id,
        stoneName: stone.name,
        stoneAliases: stone.aliases,
        probability: stone.weightUnknown || !total ? null : weight / total,
      });
    }
  }
  for (const entry of bySkill.values()) {
    entry.sources.sort((a, b) => (b.probability ?? -1) - (a.probability ?? -1));
  }
  return [...bySkill.values()];
}

/** Match a picker query against the skill name/aliases or any source stone name/aliases. */
export function meldableSkillMatches(
  entry: MeldableSkill,
  skillName: string,
  skillAliases: string | undefined,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (skillName.toLowerCase().includes(needle)) return true;
  if ((skillAliases ?? "").toLowerCase().includes(needle)) return true;
  return entry.sources.some(
    (source) =>
      source.stoneName.toLowerCase().includes(needle) ||
      (source.stoneAliases ?? "").toLowerCase().includes(needle),
  );
}
