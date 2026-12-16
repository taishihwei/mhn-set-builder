import { FormEvent, useEffect, useState } from "react";
import type { GameData, Monster } from "../types";
import { optimizeSkillBuilds } from "../lib/game";

interface Props {
  data: GameData;
}

interface Message {
  id: number;
  role: "bot" | "user";
  text: string;
}

const normalize = (value: string) => value.toLocaleLowerCase().replace(/[\s「」『』、，。！？?！：:]/g, "");

function listNames(items: string[], limit = 5) {
  const names = items.slice(0, limit).join("、");
  return items.length > limit ? `${names}等 ${items.length} 項` : names;
}

function skillRequirementText(skillName: string, level: number) {
  return `${skillName} Lv${level}`;
}

const HISTORY_KEY = "mhn-set-builder/chatbot-history/v1";
const MAX_HISTORY = 8;

function readChatHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as unknown;
    return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string").slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

export default function Chatbot({ data }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [nextId, setNextId] = useState(2);
  const [history, setHistory] = useState<string[]>(readChatHistory);
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, role: "bot", text: "你好，我可以查詢 MHN 的武器、魔物、防具、技能與屬性資料。你可以問我「火屬性有哪些武器？」或直接輸入名稱。" },
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      /* localStorage may be unavailable in private mode */
    }
  }, [history]);

  const findAttribute = (text: string) => {
    const normalized = normalize(text);
    const aliases: Record<string, string[]> = {
      FIRE: ["火", "火屬性"],
      WATER: ["水", "水屬性"],
      THUNDER: ["雷", "雷屬性"],
      ICE: ["冰", "冰屬性"],
      DRAGON: ["龍", "龍屬性"],
      POISON: ["毒", "毒屬性"],
      PARALYSIS: ["麻痺", "麻痺屬性"],
      SLEEP: ["睡眠", "睡眠屬性"],
      BLAST: ["爆破", "爆破屬性"],
      NO_ELEMENT: ["無屬性", "無屬"],
    };
    return Object.entries(data.elements).find(([code, info]) =>
      [info.name, info.short, ...(aliases[code] ?? [])].some((alias) => normalized.includes(normalize(alias))),
    );
  };

  const answer = (rawQuestion: string) => {
    const question = rawQuestion.trim();
    const normalized = normalize(question);
    if (!question) return "請輸入想查詢的內容，例如「火屬性武器」、「泡狐龍弱點」或技能名稱。";
    if (["你好", "嗨", "hello", "哈囉"].some((word) => normalized.includes(normalize(word)))) {
      return "你好！我可以協助查詢武器、魔物、防具、技能與屬性資料。";
    }
    if (normalized.includes("幫助") || normalized.includes("怎麼用") || normalized.includes("可以問什麼")) {
      return "你可以查詢：武器名稱或屬性、魔物弱點、防具部位與系列、技能效果、資料數量，也可以輸入「我需要集中 Lv3 和弱點特效 Lv2」來篩選配裝技能組合。這是資料查詢功能，不會取代配裝搜尋器的完成率計算。";
    }

    const matchedSkills = [...data.skills]
      .sort((a, b) => normalize(b.name).length - normalize(a.name).length)
      .filter((skill) => normalized.includes(normalize(skill.name)) || normalized.includes(normalize(skill.id)))
      .filter((skill, index, list) => list.findIndex((entry) => entry.id === skill.id) === index);
    const isBuildRequest = matchedSkills.length > 0 && ["配裝", "組合", "搭配", "需要", "要求", "技能組", "裝備", "想配", "幫我配", "一套", "整套", "包含漂流石", "包含武器", "+", "＋"].some((word) => normalized.includes(word));
    if (isBuildRequest) {
      const requirements = matchedSkills.map((skill) => {
        const skillIndex = normalized.indexOf(normalize(skill.name));
        const afterName = skillIndex >= 0 ? normalized.slice(skillIndex + normalize(skill.name).length) : "";
        const levelMatch = afterName.match(/^(?:lv)?([1-9]\d?)/);
        const level = Math.min(Number(levelMatch?.[1] ?? skill.max), skill.max);
        return { id: skill.id, level, skill };
      });
      const weaponMentioned = data.weapons.find((weapon) => normalized.includes(normalize(weapon.name)));
      const wantsWeaponSkills = normalized.includes("武器技能") || normalized.includes("包含武器");
      const includeWeaponSkills = Boolean(wantsWeaponSkills && weaponMentioned);
      const includeDrifts = normalized.includes("漂流石") || normalized.includes("漂移");
      const results = optimizeSkillBuilds(
        data,
        requirements.map(({ id, level }) => ({ id, level })),
        { includeWeaponSkills, includeDrifts },
        null,
        weaponMentioned
          ? { id: weaponMentioned.id, grade: weaponMentioned.grades[weaponMentioned.grades.length - 1]?.g ?? 1, level: 1 }
          : null,
      );
      const requirementLabel = requirements.map(({ skill, level }) => skillRequirementText(skill.name, level)).join("、");
      if (!results.length) {
        return `已解讀條件：${requirementLabel}。目前找不到可計算的組合；若要計入武器技能，請在問題中指定武器名稱，例如「用滅盡龍太刀，包含武器技能，配集中 Lv3」。`;
      }
      const optionLabel = [
        includeWeaponSkills ? `包含${weaponMentioned?.name}的武器技能` : wantsWeaponSkills ? "未指定武器，暫不計入武器技能" : "不計入武器技能",
        includeDrifts ? "包含漂流石技能" : "不計入漂流石技能",
      ].join("；");
      const builds = results.slice(0, 5).map((result, index) => {
        const armorNames = Object.values(result.build.armor)
          .map((selection) => selection && data.armor.find((piece) => piece.id === selection.id)?.name)
          .filter(Boolean)
          .join("、");
        const weaponName = result.build.weapon ? data.weapons.find((weapon) => weapon.id === result.build.weapon?.id)?.name : "未指定武器";
        const achieved = requirements
          .map(({ id, skill }) => `${skill.name} Lv${Math.min(result.achieved[id] ?? 0, skill.max)}`)
          .join("、");
        return `第${index + 1}組（${Math.round(result.completion * 100)}%）：${weaponName}；${armorNames}；實際技能 ${achieved}`;
      });
      return `已解讀條件：${requirementLabel}。${optionLabel}。找到 ${results.length} 組建議：\n${builds.join("\n")}`;
    }

    const attribute = findAttribute(question);
    if (attribute && (normalized.includes("武器") || normalized.includes("有哪些"))) {
      const weapons = data.weapons.filter((weapon) => weapon.element === attribute[0]);
      return `${attribute[1].name}共有 ${weapons.length} 把武器。例：${listNames(weapons.map((weapon) => weapon.name)) || "目前沒有資料"}。`;
    }
    if (attribute && (normalized.includes("弱點") || normalized.includes("魔物"))) {
      const monsters = data.monsters.filter((monster) => monster.weakness.includes(attribute[0] as Monster["weakness"][number]));
      return `${attribute[1].name}是 ${monsters.length} 隻魔物的弱點。例：${listNames(monsters.map((monster) => monster.name)) || "目前沒有資料"}。`;
    }

    const monster = data.monsters.find((entry) => normalized.includes(normalize(entry.name)) || normalized.includes(normalize(entry.species)));
    if (monster) {
      const weaknesses = monster.weakness.map((code) => data.elements[code]?.name).filter(Boolean).join("、") || "無資料";
      const elements = monster.element.map((code) => data.elements[code]?.name).filter(Boolean).join("、") || "無屬性";
      return `${monster.name}：弱點為 ${weaknesses}；攻擊屬性為 ${elements}。`;
    }

    const skill = data.skills.find((entry) => normalized.includes(normalize(entry.name)) || normalized.includes(normalize(entry.id)));
    if (skill) {
      const firstLevel = skill.levels[0]?.desc;
      return `${skill.name}最高 Lv${skill.max}${firstLevel ? `。Lv1效果：${firstLevel}` : "。"}`;
    }

    const weapon = data.weapons.find((entry) => normalized.includes(normalize(entry.name)) || normalized.includes(normalize(entry.seriesName)));
    if (weapon) {
      const type = data.weaponTypes.find((entry) => entry.id === weapon.type)?.name ?? weapon.type;
      const elementName = data.elements[weapon.element]?.name ?? weapon.element;
      return `${weapon.name}：${type}，${elementName}，${weapon.seriesName}。目前資料包含 ${weapon.grades.length} 個強化階級。`;
    }

    const armor = data.armor.find((entry) => normalized.includes(normalize(entry.name)) || normalized.includes(normalize(entry.seriesName)));
    if (armor) {
      const part = data.armorParts.find((entry) => entry.id === armor.part)?.name ?? armor.part;
      return `${armor.name}：${part}，${armor.seriesName}。目前資料包含 ${armor.grades.length} 個強化階級。`;
    }

    if (normalized.includes("資料") || normalized.includes("數量") || normalized.includes("幾個")) {
      return `目前資料庫有 ${data.weapons.length} 把武器、${data.armor.length} 件防具、${data.monsters.length} 隻魔物、${data.skills.length} 個技能與 ${data.driftstones.length} 顆漂流石。`;
    }

    return "目前找不到符合的官方資料。可以改用完整名稱，或試試「火屬性武器」、「魔物弱點」、「技能名稱」等查詢方式。";
  };

  const runQuestion = (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question) return;
    const response = answer(question);
    setMessages((current) => [...current, { id: nextId, role: "user", text: question }, { id: nextId + 1, role: "bot", text: response }]);
    setNextId((current) => current + 2);
    setHistory((current) => [question, ...current.filter((item) => item !== question)].slice(0, MAX_HISTORY));
    setQuery("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    runQuestion(query);
  };

  return (
    <div className={`chatbot ${open ? "is-open" : ""}`}>
      {open && (
        <section className="chatbot-panel" aria-label="MHN 資料查詢 Chatbot">
          <header className="chatbot-header">
            <div>
              <strong>MHN 資料助手</strong>
              <small>僅依目前官方資料庫回答</small>
            </div>
            <button type="button" className="chatbot-close" onClick={() => setOpen(false)} aria-label="關閉 Chatbot">×</button>
          </header>
          <div className="chatbot-messages" aria-live="polite">
            {messages.map((message) => (
              <div className={`chatbot-message ${message.role}`} key={message.id}>{message.text}</div>
            ))}
          </div>
          {history.length > 0 && (
            <div className="chatbot-history">
              <div className="chatbot-section-title">
                <span>最近查詢</span>
                <button type="button" onClick={() => setHistory([])}>清除紀錄</button>
              </div>
              <div className="chatbot-history-list">
                {history.map((item) => (
                  <button type="button" key={item} title={`再次查詢：${item}`} onClick={() => runQuestion(item)}>{item}</button>
                ))}
              </div>
            </div>
          )}
          <div className="chatbot-presets">
            <div className="chatbot-section-title"><span>常用配裝</span></div>
            <div className="chatbot-preset-list">
              {["集中 Lv3 的配裝", "弱點特效 Lv3＋集中 Lv3 的配裝", "包含漂流石技能的集中 Lv3 配裝", "包含武器技能的集中 Lv3 配裝"].map((preset) => (
                <button type="button" key={preset} onClick={() => runQuestion(preset)}>{preset}</button>
              ))}
            </div>
          </div>
          <div className="chatbot-suggestions">
            {["火屬性有哪些武器？", "魔物弱點怎麼查？", "我需要集中 Lv3 的配裝"].map((suggestion) => (
              <button type="button" key={suggestion} onClick={() => setQuery(suggestion)}>{suggestion}</button>
            ))}
          </div>
          <form className="chatbot-form" onSubmit={submit}>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="輸入 MHN 查詢…" aria-label="輸入 MHN 查詢" />
            <button type="submit" aria-label="送出查詢">送出</button>
          </form>
        </section>
      )}
      <button type="button" className="chatbot-launcher" onClick={() => setOpen((current) => !current)} aria-label={open ? "關閉 MHN 資料助手" : "開啟 MHN 資料助手"}>
        <span aria-hidden="true">{open ? "×" : "問"}</span>
        <small>{open ? "關閉" : "資料助手"}</small>
      </button>
    </div>
  );
}
