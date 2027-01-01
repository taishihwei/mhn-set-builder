import type { Locale } from "./i18n";

const CAPS: Record<Locale, number> = { zh: 48, ja: 56, en: 130 };
const OPERATION_LINE = /^(?:操作方法|controls?|how to use)\s*[:：]/i;

function sentencesOf(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[。！？.!?])\s*/))
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Shorten an official action description to its operation line plus the
 * first key sentence(s). The full text stays available behind an expand
 * toggle in the UI, so nothing is lost.
 */
export function conciseActionDesc(desc: string, locale: Locale): string {
  const cap = CAPS[locale];
  if (desc.length <= cap) return desc;

  const lines = desc.split("\n").map((line) => line.trim()).filter(Boolean);
  let operation: string | undefined;
  const restLines: string[] = [];
  for (const line of lines) {
    if (!operation && OPERATION_LINE.test(line)) {
      const end = line.search(/[。！？.!?]/);
      operation = end >= 0 ? line.slice(0, end + 1) : line;
      const remainder = end >= 0 ? line.slice(end + 1).trim() : "";
      if (remainder) restLines.push(remainder);
    } else {
      restLines.push(line);
    }
  }
  const rest = restLines.join("\n");
  const sentences = sentencesOf(rest);

  let summary = "";
  for (const sentence of sentences) {
    if (summary && summary.length + sentence.length > cap) break;
    summary += sentence;
    if (summary.length >= cap * 0.35) break;
  }
  if (!summary && sentences[0]) {
    const first = sentences[0];
    const clause = first.slice(0, cap).split(/[，、,;；]/).slice(0, -1).join("，");
    summary = clause ? `${clause}。` : `${first.slice(0, cap)}…`;
  }
  return [operation, summary].filter(Boolean).join("\n");
}
