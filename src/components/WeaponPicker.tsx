import { useMemo, useState } from "react";
import Modal from "./Modal";
import { compareReleaseOrder, elementIcon, monsterSearchText, thumb, weaponTypeIcon } from "../lib/ui";
import { stylesForType } from "../lib/styles";
import type { GameData } from "../types";
import { useI18n } from "../lib/i18n";

interface Props {
  data: GameData;
  currentId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export default function WeaponPicker({ data, currentId, onSelect, onClose }: Props) {
  const { t } = useI18n();
  const [type, setType] = useState("ALL");
  const [query, setQuery] = useState("");
  const [element, setElement] = useState("ALL");
  const [attackType, setAttackType] = useState("ALL");
  const [parameterType, setParameterType] = useState("ALL");
  const [attackAttribute, setAttackAttribute] = useState("ALL");
  const [bonusKind, setBonusKind] = useState("ALL");
  const [styleOnly, setStyleOnly] = useState(false);
  const skillName = (id: string) => data.skills.find((skill) => skill.id === id)?.name ?? id;
  const monsters = useMemo(() => new Map(data.monsters.map((monster) => [monster.id, monster])), [data.monsters]);

  const insectGlaives = useMemo(() => data.weapons.filter((weapon) => weapon.type === "INSECT_GLAIVE" && weapon.insectGlaiveSpec), [data.weapons]);
  const insectAttackTypes = useMemo(() => [...new Set(insectGlaives.map((weapon) => weapon.insectGlaiveSpec!.attackType))], [insectGlaives]);
  const insectParameterTypes = useMemo(() => [...new Set(insectGlaives.map((weapon) => weapon.insectGlaiveSpec!.parameterType))], [insectGlaives]);
  const insectAttackAttributes = useMemo(() => [...new Set(insectGlaives.map((weapon) => weapon.insectGlaiveSpec!.attackAttribute))], [insectGlaives]);
  const insectBonusKinds = useMemo(() => [...new Set(insectGlaives.map((weapon) => weapon.insectGlaiveSpec!.bonusKind))], [insectGlaives]);

  const attackTypeNames: Record<string, string> = { PIERCE: "飛翔型", POWDER: "粉塵型", SMASH: "共鬥型" };
  const parameterTypeNames: Record<string, string> = {
    PARAMETER_TYPE_POWER: "力量",
    PARAMETER_TYPE_QUICK: "迅速",
    PARAMETER_TYPE_STAMINA: "耐力",
  };
  const attackAttributeNames: Record<string, string> = {
    ATTACK_ATTRIBUTE_CUT: "切斷",
    ATTACK_ATTRIBUTE_BLUNT: "打擊",
  };
  // Official spec terms; a locale overlay (data.terms) overrides the zh names.
  const term = (key: string, fallback: string) => data.terms?.[key] ?? fallback;
  const bonusKindNames: Record<string, string> = {
    PIERCE_TYPE_1: "追擊頻率UP",
    PIERCE_TYPE_2: "制空",
    SMASH_TYPE_1: "昏厥威力UP",
    SMASH_TYPE_2: "全力共鬥攻擊",
    SMASH_TYPE_3: "強化時屬性值UP",
    POWDER_TYPE_1: "強化時最大耐力UP",
    POWDER_TYPE_2: "強爆粉塵",
    POWDER_TYPE_3: "連爆粉塵",
    ENHANCEMENT_HARVEST_UP: "解除採集限制",
    EXTEND_ENHANCEMENT: "善於採集",
  };
  const attackTypeName = (value: string) => term(`ATTACK_TYPE_${value}`, attackTypeNames[value] ?? value);
  const parameterTypeName = (value: string) => term(value, parameterTypeNames[value] ?? value);
  const attackAttributeName = (value: string) => term(value, attackAttributeNames[value] ?? value);
  const bonusKindName = (value: string) => term(`BONUS_${value}`, bonusKindNames[value] ?? value);

  const selectType = (nextType: string) => {
    setType(nextType);
    if (nextType !== "INSECT_GLAIVE") {
      setAttackType("ALL");
      setParameterType("ALL");
      setAttackAttribute("ALL");
      setBonusKind("ALL");
    }
  };

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.weapons.filter((weapon) => {
      if (type !== "ALL" && weapon.type !== type) return false;
      if (element !== "ALL" && weapon.element !== element) return false;
      if (styleOnly && !weapon.customizationSpec?.styleSelectable) return false;
      if (type === "INSECT_GLAIVE" && weapon.insectGlaiveSpec) {
        if (attackType !== "ALL" && weapon.insectGlaiveSpec.attackType !== attackType) return false;
        if (parameterType !== "ALL" && weapon.insectGlaiveSpec.parameterType !== parameterType) return false;
        if (attackAttribute !== "ALL" && weapon.insectGlaiveSpec.attackAttribute !== attackAttribute) return false;
        if (bonusKind !== "ALL" && weapon.insectGlaiveSpec.bonusKind !== bonusKind) return false;
      }
      if (!needle) return true;
      return (
        weapon.name.toLowerCase().includes(needle) ||
        weapon.seriesName.toLowerCase().includes(needle) ||
        monsterSearchText(monsters, weapon.series).includes(needle) ||
        (weapon.aliases ?? "").toLowerCase().includes(needle) ||
        weapon.grades.some((grade) => grade.name.toLowerCase().includes(needle)) ||
        stylesForType(weapon.type).some(
          (style) =>
            style.name.includes(needle) ||
            style.nameEn.toLowerCase().includes(needle) ||
            style.nameJa.includes(needle),
        )
      );
    }).sort(compareReleaseOrder);
  }, [attackAttribute, attackType, bonusKind, data.weapons, element, monsters, parameterType, query, styleOnly, type]);

  return (
    <Modal title={t("weaponPicker.title")} onClose={onClose}>
      <div className="tabs weapon-picker-tabs">
        <button className={type === "ALL" ? "active" : ""} onClick={() => selectType("ALL")}>
          {t("common.all")}
        </button>
        {data.weaponTypes.map((entry) => (
          <button key={entry.id} className={type === entry.id ? "active" : ""} onClick={() => selectType(entry.id)}>
            <img className="weapon-type-icon" src={weaponTypeIcon(entry.id)} alt="" aria-hidden="true" />
            {entry.name}
          </button>
        ))}
      </div>

      <div className="filters weapon-picker-filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder={t("weaponPicker.placeholder")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select value={element} onChange={(event) => setElement(event.target.value)}>
          <option value="ALL">{t("weaponPicker.allElements")}</option>
          {Object.entries(data.elements).map(([code, info]) => (
            <option key={code} value={code}>
              {info.name}
            </option>
          ))}
        </select>
        <label className="check-label">
          <input type="checkbox" checked={styleOnly} onChange={(event) => setStyleOnly(event.target.checked)} />
          <span>{t("weaponPicker.styleSelectable")}</span>
        </label>
        {type === "INSECT_GLAIVE" && (
          <>
            <select aria-label={t("weaponPicker.kinsectTypeAria")} value={attackType} onChange={(event) => setAttackType(event.target.value)}>
              <option value="ALL">{t("weaponPicker.allKinsectTypes")}</option>
              {insectAttackTypes.map((value) => <option key={value} value={value}>{attackTypeName(value)}</option>)}
            </select>
            <select aria-label={t("weaponPicker.performanceAria")} value={parameterType} onChange={(event) => setParameterType(event.target.value)}>
              <option value="ALL">{t("weaponPicker.allPerformance")}</option>
              {insectParameterTypes.map((value) => <option key={value} value={value}>{parameterTypeName(value)}</option>)}
            </select>
            <select aria-label={t("weaponPicker.attackSystemAria")} value={attackAttribute} onChange={(event) => setAttackAttribute(event.target.value)}>
              <option value="ALL">{t("weaponPicker.allAttackSystems")}</option>
              {insectAttackAttributes.map((value) => <option key={value} value={value}>{attackAttributeName(value)}</option>)}
            </select>
            <select aria-label={t("weaponPicker.bonusAria")} value={bonusKind} onChange={(event) => setBonusKind(event.target.value)}>
              <option value="ALL">{t("weaponPicker.allBonuses")}</option>
              {Object.keys(bonusKindNames).filter((value) => insectBonusKinds.includes(value)).map((value) => <option key={value} value={value}>{bonusKindName(value)}</option>)}
            </select>
          </>
        )}
      </div>

      <div className="result-count">{t("weaponPicker.count", { count: results.length })}</div>

      <div className="pick-grid weapon-picker-grid">
        {results.map((weapon) => {
          const elementInfo = data.elements[weapon.element];
          const highestGrade = weapon.grades[weapon.grades.length - 1];
          return (
            <button
              key={weapon.id}
              className={`pick-item ${currentId === weapon.id ? "selected" : ""}`}
              onClick={() => onSelect(weapon.id)}
            >
              <img src={thumb(weapon.image, 120)} alt="" loading="lazy" />
              <span style={{ minWidth: 0 }}>
                <span className="pick-name">{weapon.name}</span>
                <span className="pick-meta">
                  {weapon.element !== "NO_ELEMENT" && (
                    <span className="weapon-element-icon" title={elementInfo.name} aria-label={elementInfo.name}>
                      <img src={elementIcon(weapon.element)} alt={elementInfo.name} />
                    </span>
                  )}
                  {weapon.customizationSpec?.styleSelectable && <span className="chip muted">{t("weaponPicker.styleSelectable")}</span>}
                  {weapon.insectGlaiveSpec && <span className="chip muted">{bonusKindName(weapon.insectGlaiveSpec.bonusKind)}</span>}
                  {highestGrade.skills.map(([id, level]) => (
                    <span className="chip" key={id}>
                      {skillName(id)} Lv{level}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {results.length === 0 && <div className="empty-hint">{t("weaponPicker.empty")}</div>}
    </Modal>
  );
}
