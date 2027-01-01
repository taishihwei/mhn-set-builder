export type InputKind =
  | "tap"
  | "hold"
  | "release"
  | "swipe"
  | "swipe-up"
  | "swipe-down"
  | "swipe-left"
  | "swipe-right"
  | "evade"
  | "guard"
  | "sp"
  | "context";

export interface InputToken {
  kind: InputKind;
  /** Localized context wording taken from the official text (e.g. 攻擊中). */
  label?: string;
  /** Charge stages for hold inputs, when the official text states them. */
  stages?: number;
}

const DIRECTIONS: [InputKind, RegExp][] = [
  ["swipe-up", /向上滑動|上滑|swipe up|flick up|上にスワイプ|上フリック|上へスワイプ/i],
  ["swipe-down", /向下滑動|下滑|swipe down|flick down|下にスワイプ|下フリック|下へスワイプ/i],
  ["swipe-left", /向左滑動|左滑|swipe left|flick left|左にスワイプ|左フリック/i],
  ["swipe-right", /向右滑動|右滑|swipe right|flick right|右にスワイプ|右フリック/i],
];

function stagesOf(text: string): number | undefined {
  const match = text.match(/(\d+)\s*(?:個階段|階段|stages?|段階)/i);
  return match ? Number(match[1]) : undefined;
}

function classifyChunk(raw: string): InputToken | null {
  const chunk = raw.trim().replace(/[。．.]$/, "");
  if (!chunk) return null;
  if (/SP/i.test(chunk) && /(點擊|tap|タップ|ボタン|按鈕|button)/i.test(chunk)) return { kind: "sp" };
  if (/(解除長按|長按解除|放開|鬆開|release|離す|長押しを解除)/i.test(chunk)) return { kind: "release" };
  for (const [kind, pattern] of DIRECTIONS) {
    if (pattern.test(chunk)) return { kind };
  }
  if (/(滑動|swipe|flick|スワイプ|フリック)/i.test(chunk)) return { kind: "swipe" };
  if (/(完美迴避|迴避|墊步|evade|dodge|回避|ステップ)/i.test(chunk)) {
    return { kind: "evade", label: chunk.length <= 10 ? chunk : undefined };
  }
  if (/(防禦|guard|block|ガード)/i.test(chunk)) {
    return { kind: "guard", label: chunk.length <= 10 ? chunk : undefined };
  }
  if (/(長按|hold|長押し)/i.test(chunk)) return { kind: "hold", stages: stagesOf(chunk) };
  if (/(點擊|輕觸|輕敲|tap|タップ)/i.test(chunk)) return { kind: "tap" };
  if (chunk.length <= 18) return { kind: "context", label: chunk };
  return null;
}

const FALLBACK_PATTERNS: [InputKind, RegExp][] = [
  ["sp", /SP\s*(?:技能)?\s*(?:按鈕|button|ボタン)/gi],
  ["release", /解除長按|長按解除|放開手指|鬆開|release|長押しを解除|指を離す/gi],
  ["swipe-up", /向上滑動|swipe up|flick up|上にスワイプ|上フリック/gi],
  ["swipe-down", /向下滑動|swipe down|flick down|下にスワイプ|下フリック/gi],
  ["swipe-left", /向左滑動|swipe left|flick left|左にスワイプ|左フリック/gi],
  ["swipe-right", /向右滑動|swipe right|flick right|右にスワイプ|右フリック/gi],
  ["swipe", /滑動|swipe|flick|スワイプ|フリック/gi],
  ["hold", /長按|hold|長押し/gi],
  ["tap", /點擊|輕觸|輕敲|\btap\b|タップ/gi],
  ["evade", /完美迴避|迴避|perfect evade|just evade|ジャスト回避|回避/gi],
  ["guard", /防禦|guard|block|ガード/gi],
];

/**
 * Derive the input sequence for one weapon-guide action from the official
 * operation text. Explicit 「操作方法：A▶B」 lines keep their exact order;
 * style descriptions without such a line fall back to the order inputs are
 * first mentioned. Returns [] for purely explanatory entries.
 */
export function parseActionInputs(name: string, desc: string): InputToken[] {
  const explicit = desc.match(/(?:操作方法|controls?|how to use)\s*[:：]?\s*\n?\s*([^\n]+)/i);
  if (explicit) {
    const tokens = explicit[1]
      .split(/▶︎|▶|→|›/)
      .map(classifyChunk)
      .filter((token): token is InputToken => token !== null)
      .slice(0, 5);
    if (tokens.some((token) => token.kind !== "context")) return tokens;
  }

  const text = `${name}\n${desc}`;
  const found: { index: number; end: number; token: InputToken }[] = [];
  for (const [kind, pattern] of FALLBACK_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      found.push({
        index: match.index ?? 0,
        end: (match.index ?? 0) + match[0].length,
        token: kind === "hold" ? { kind, stages: stagesOf(text.slice(match.index, (match.index ?? 0) + 24)) } : { kind },
      });
    }
  }
  found.sort((a, b) => a.index - b.index);
  const tokens: InputToken[] = [];
  let coveredUntil = -1;
  for (const { index, end, token } of found) {
    if (index < coveredUntil) continue; // e.g. 長按 inside 解除長按
    coveredUntil = end;
    if (tokens[tokens.length - 1]?.kind === token.kind) continue;
    tokens.push(token);
    if (tokens.length >= 4) break;
  }
  return tokens;
}
