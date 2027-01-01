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
 * Core derivation/state actions whose official text names the prerequisite
 * instead of an input. Labels are taken from that text in each language.
 */
const CURATED_INPUTS: Record<string, InputToken[]> = {
  "下墜突刺連擊": [{ kind: "evade", label: "後墊步" }, { kind: "context", label: "連段派生" }],
  "Plunging Thrust Combo": [{ kind: "evade", label: "Backstep" }, { kind: "context", label: "Combo" }],
  "落下突きコンボ": [{ kind: "evade", label: "バックステップ" }, { kind: "context", label: "派生" }],
  "精準突擊連擊": [{ kind: "evade", label: "後墊步" }, { kind: "context", label: "自動派生" }],
  "Perfect Rush Combo": [{ kind: "evade", label: "Backstep" }, { kind: "context", label: "Auto combo" }],
  "ジャストラッシュコンボ": [{ kind: "evade", label: "バックステップ" }, { kind: "context", label: "自動派生" }],
  "氣刃解放斬": [{ kind: "hold" }, { kind: "context", label: "威合蓄力後" }],
  "Spirit Release Slash": [{ kind: "hold" }, { kind: "context", label: "After focus" }],
  "気刃解放斬り": [{ kind: "hold" }, { kind: "context", label: "威合溜め後" }],
  "氣刃無雙斬": [{ kind: "context", label: "強化狀態" }, { kind: "tap" }],
  "Spirit Reckoning": [{ kind: "context", label: "Boosted state" }, { kind: "tap" }],
  "気刃無双斬り": [{ kind: "context", label: "強化状態" }, { kind: "tap" }],
  "螺旋斬": [{ kind: "context", label: "空中" }, { kind: "swipe" }],
  "Spiral Slash": [{ kind: "context", label: "Midair" }, { kind: "swipe" }],
  "螺旋斬り": [{ kind: "context", label: "空中" }, { kind: "swipe" }],
  "高輸出屬性解放斬": [{ kind: "context", label: "屬性強化" }, { kind: "tap" }],
  "Super Amped Element Discharge": [{ kind: "context", label: "Element boost" }, { kind: "tap" }],
  "超高出力属性解放斬り": [{ kind: "context", label: "属性強化" }, { kind: "tap" }],
  "斧：空中高輸出屬性解放斬": [{ kind: "context", label: "劍斧彈跳後" }, { kind: "tap" }],
  "斧：空中高出力属性解放斬り": [{ kind: "context", label: "ホッパー後" }, { kind: "tap" }],
  "斧：空中超高輸出屬性解放斬": [{ kind: "context", label: "屬性強化" }, { kind: "tap" }],
  "斧：空中超高出力属性解放斬り": [{ kind: "context", label: "属性強化" }, { kind: "tap" }],
  "完美輸入": [{ kind: "context", label: "時機配合" }, { kind: "tap" }],
  "Perfect Timing Input": [{ kind: "context", label: "On timing" }, { kind: "tap" }],
  "ジャスト入力": [{ kind: "context", label: "タイミング" }, { kind: "tap" }],
  "蓄力移動": [{ kind: "hold" }, { kind: "context", label: "自動移動" }],
  "溜め移動": [{ kind: "hold" }, { kind: "context", label: "自動移動" }],
  "傾斜您的智慧型手機": [{ kind: "context", label: "傾斜手機" }],
  "傾斜智慧型手機": [{ kind: "context", label: "傾斜手機" }],
  "Tilt device": [{ kind: "context", label: "Tilt device" }],
  "スマートフォンを傾ける": [{ kind: "context", label: "スマホを傾ける" }],
};

/**
 * Derive the input sequence for one weapon-guide action from the official
 * operation text. Explicit 「操作方法：A▶B」 lines keep their exact order;
 * style descriptions without such a line fall back to the order inputs are
 * first mentioned. Returns [] for purely explanatory entries.
 */
export function parseActionInputs(name: string, desc: string): InputToken[] {
  const curated = CURATED_INPUTS[name.trim()];
  if (curated) return curated;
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
  if (tokens.length) return tokens;

  // Second pass for derivation/state wording the main patterns miss.
  const secondPass: [InputToken, RegExp][] = [
    [{ kind: "evade", label: "後墊步" }, /後墊步/],
    [{ kind: "evade", label: "Backstep" }, /backstep/i],
    [{ kind: "evade", label: "バックステップ" }, /バックステップ/],
    [{ kind: "hold" }, /蓄力|溜め/],
    [{ kind: "context", label: "傾斜手機" }, /傾斜/],
    [{ kind: "context", label: "Tilt device" }, /tilt/i],
    [{ kind: "context", label: "空中" }, /空中|midair/i],
  ];
  if (/SP\s*(?:技能|スキル)|special skill/i.test(name)) return [{ kind: "sp" }];
  for (const [token, pattern] of secondPass) {
    if (pattern.test(text)) return [token];
  }
  return tokens;
}
