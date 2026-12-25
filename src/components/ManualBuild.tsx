import { useMemo, useState } from "react";
import ArmorPicker from "./ArmorPicker";
import DriftPicker from "./DriftPicker";
import ImageImportModal from "./ImageImportModal";
import SavedDrawer from "./SavedDrawer";
import { PublishBuildModal } from "./CommunityBuilds";
import StatsPanel from "./StatsPanel";
import WeaponPicker from "./WeaponPicker";
import {
  armorGradeOf,
  computeStats,
  emptyBuild,
  indexData,
  loadSavedBuilds,
  PARTS,
  persistSavedBuilds,
  weaponGradeOf,
} from "../lib/game";
import { canSelectStyle, styleDisplayName, stylesForType } from "../lib/styles";
import { useI18n } from "../lib/i18n";
import { seriesIcon, thumb } from "../lib/ui";
import type { ArmorSelection, Build, GameData, SavedBuild } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onChange: (build: Build) => void;
  notify: (message: string) => void;
  onPublished?: (id: string) => void;
}

export default function ManualBuild({ data, build, onChange, notify, onPublished }: Props) {
  const { locale, t } = useI18n();
  const [weaponOpen, setWeaponOpen] = useState(false);
  const [armorPart, setArmorPart] = useState<string | null>(null);
  const [driftTarget, setDriftTarget] = useState<{ part: string; slot: number } | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const [publishBuild, setPublishBuild] = useState<Build | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>(() => loadSavedBuilds());

  const indexes = useMemo(() => indexData(data), [data]);
  const stats = useMemo(() => computeStats(data, build), [data, build]);
  const skillName = (id: string) => indexes.skills.get(id)?.name ?? id;
  const partName = (part: string) => data.armorParts.find((entry) => entry.id === part)?.name ?? part;

  const weapon = build.weapon ? indexes.weapons.get(build.weapon.id) ?? null : null;
  const weaponGrade = weapon && build.weapon ? weaponGradeOf(weapon, build.weapon.grade) : null;

  const selectWeapon = (id: string) => {
    setWeaponOpen(false);
    if (build.weapon?.id === id) return;
    const found = indexes.weapons.get(id);
    if (!found) return;
    const top = found.grades[found.grades.length - 1];
    onChange({ ...build, weapon: { id, grade: top.g, level: top.levels.length, style: null } });
  };

  const setWeaponGrade = (grade: number) => {
    if (!weapon || !build.weapon) return;
    onChange({
      ...build,
      weapon: {
        ...build.weapon,
        grade,
        style: canSelectStyle(weapon, grade) ? build.weapon.style : null,
      },
    });
  };

  const setArmor = (part: string, selection: ArmorSelection | null) => {
    onChange({ ...build, armor: { ...build.armor, [part]: selection } });
  };

  const selectArmor = (part: string, id: string) => {
    setArmorPart(null);
    const piece = indexes.armor.get(id);
    if (!piece) return;
    const top = piece.grades[piece.grades.length - 1];
    const previous = build.armor[part];
    setArmor(part, {
      id,
      grade: top.g,
      level: top.def.length,
      drifts: (previous?.drifts ?? []).slice(0, top.slots),
    });
  };

  const updateArmor = (part: string, patch: Partial<ArmorSelection>) => {
    const current = build.armor[part];
    if (!current) return;
    const next = { ...current, ...patch };
    const piece = indexes.armor.get(next.id);
    if (piece) {
      const slots = armorGradeOf(piece, next.grade).slots;
      next.drifts = next.drifts.slice(0, slots);
    }
    setArmor(part, next);
  };

  const setDrift = (skillId: string | null) => {
    if (!driftTarget) return;
    const { part, slot } = driftTarget;
    const current = build.armor[part];
    const piece = current ? indexes.armor.get(current.id) : undefined;
    setDriftTarget(null);
    if (!current || !piece) return;
    const slots = armorGradeOf(piece, current.grade).slots;
    const drifts = Array.from({ length: slots }, (_, index) => current.drifts[index] ?? "");
    drifts[slot] = skillId ?? "";
    updateArmor(part, { drifts });
  };

  const saveBuild = (name: string) => {
    const entry: SavedBuild = {
      ...build,
      name: name.trim() || t("manual.untitled"),
      savedId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      updatedAt: Date.now(),
    };
    const next = [entry, ...savedBuilds];
    setSavedBuilds(next);
    persistSavedBuilds(next);
    onChange({ ...build, name: entry.name });
    notify(t("manual.saved"));
  };

  const loadBuild = (entry: SavedBuild) => {
    const { savedId: _savedId, updatedAt: _updatedAt, ...rest } = entry;
    onChange(rest);
    setSavedOpen(false);
    notify(t("manual.loaded"));
  };

  const deleteBuild = (savedId: string) => {
    const next = savedBuilds.filter((entry) => entry.savedId !== savedId);
    setSavedBuilds(next);
    persistSavedBuilds(next);
  };

  const driftPiece = driftTarget ? build.armor[driftTarget.part] : null;
  const driftArmor = driftPiece ? indexes.armor.get(driftPiece.id) : undefined;

  return (
    <div className="manual-build">
      <section className="panel">
        <div className="panel-head">
          <h3>{t("manual.title")}</h3>
          <span className="manual-head-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setImportOpen(true)}>
              {t("import.button")}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => (build.weapon ? setPublishBuild(build) : notify(t("community.needWeapon")))}
            >
              {t("community.publish")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSavedOpen(true)}>
              {savedBuilds.length ? t("manual.myBuildsCount", { count: savedBuilds.length }) : t("manual.myBuilds")}
            </button>
          </span>
        </div>

        <div className="manual-row">
          {weapon && weaponGrade && build.weapon ? (
            <>
              <img className="manual-row-image" src={thumb(weapon.image, 120)} alt={weapon.name} />
              <div className="manual-row-main">
                <div className="manual-row-title">
                  <span className="manual-part-label">{t("common.weapon")}</span>
                  <strong>{weaponGrade.name}</strong>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWeaponOpen(true)}>
                    {t("common.change")}
                  </button>
                </div>
                <div className="manual-chips">
                  {weaponGrade.skills.map(([id, level]) => (
                    <span className="chip skill" key={id}>
                      {skillName(id)} Lv{level}
                    </span>
                  ))}
                </div>
                <div className="manual-controls">
                  <label>
                    Grade
                    <select
                      value={build.weapon.grade}
                      onChange={(event) => setWeaponGrade(Number(event.target.value))}
                      aria-label={t("manual.weaponGradeAria")}
                    >
                      {weapon.grades.map((grade) => (
                        <option key={grade.g} value={grade.g}>
                          G{grade.g}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="level-stepper" role="group" aria-label={t("manual.weaponLevelAria")}>
                    <button
                      type="button"
                      disabled={build.weapon.level <= 1}
                      onClick={() =>
                        onChange({ ...build, weapon: { ...build.weapon!, level: build.weapon!.level - 1 } })
                      }
                      aria-label={t("manual.weaponLevelDown")}
                    >
                      −
                    </button>
                    <b>Lv{build.weapon.level}</b>
                    <button
                      type="button"
                      disabled={build.weapon.level >= weaponGrade.levels.length}
                      onClick={() =>
                        onChange({ ...build, weapon: { ...build.weapon!, level: build.weapon!.level + 1 } })
                      }
                      aria-label={t("manual.weaponLevelUp")}
                    >
                      ＋
                    </button>
                  </span>
                </div>
                {canSelectStyle(weapon, build.weapon.grade) && (
                  <div className="style-segmented manual-style" role="group" aria-label={t("search.chooseStyleAria")}>
                    {[{ id: "", name: t("search.noStyle") }, ...stylesForType(weapon.type).map((style) => ({ id: style.id, name: styleDisplayName(style, locale) }))].map((style) => (
                      <button
                        key={style.id || "none"}
                        type="button"
                        className={(build.weapon!.style ?? "") === style.id ? "on" : ""}
                        aria-pressed={(build.weapon!.style ?? "") === style.id}
                        onClick={() =>
                          onChange({ ...build, weapon: { ...build.weapon!, style: style.id || null } })
                        }
                      >
                        {style.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="manual-row-main">
              <div className="manual-row-title">
                <span className="manual-part-label">{t("common.weapon")}</span>
                <strong>{t("manual.notSelected")}</strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWeaponOpen(true)}>
                  {t("common.select")}
                </button>
              </div>
            </div>
          )}
        </div>

        {PARTS.map((part) => {
          const selection = build.armor[part];
          const piece = selection ? indexes.armor.get(selection.id) : undefined;
          const grade = piece && selection ? armorGradeOf(piece, selection.grade) : null;
          return (
            <div className="manual-row" key={part}>
              {piece && selection && grade ? (
                <>
                  <img className="manual-row-image" src={thumb(seriesIcon(indexes.monsters, piece.series, piece.image), 120)} alt={piece.name} />
                  <div className="manual-row-main">
                    <div className="manual-row-title">
                      <span className="manual-part-label">{partName(part)}</span>
                      <strong>{piece.name}</strong>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setArmorPart(part)}>
                        {t("common.change")}
                      </button>
                    </div>
                    <div className="manual-chips">
                      {grade.skills.length ? (
                        grade.skills.map(([id, level]) => (
                          <span className="chip skill" key={id}>
                            {skillName(id)} Lv{level}
                          </span>
                        ))
                      ) : (
                        <span className="chip muted">{t("common.noSkill")}</span>
                      )}
                    </div>
                    <div className="manual-controls">
                      <label>
                        Grade
                        <select
                          value={selection.grade}
                          onChange={(event) => updateArmor(part, { grade: Number(event.target.value) })}
                          aria-label={t("manual.partGradeAria", { part: partName(part) })}
                        >
                          {piece.grades.map((entry) => (
                            <option key={entry.g} value={entry.g}>
                              G{entry.g}
                            </option>
                          ))}
                        </select>
                      </label>
                      <span className="level-stepper" role="group" aria-label={t("manual.partLevelAria", { part: partName(part) })}>
                        <button
                          type="button"
                          disabled={selection.level <= 1}
                          onClick={() => updateArmor(part, { level: selection.level - 1 })}
                          aria-label={t("common.levelDown")}
                        >
                          −
                        </button>
                        <b>Lv{selection.level}</b>
                        <button
                          type="button"
                          disabled={selection.level >= grade.def.length}
                          onClick={() => updateArmor(part, { level: selection.level + 1 })}
                          aria-label={t("common.levelUp")}
                        >
                          ＋
                        </button>
                      </span>
                    </div>
                    {grade.slots > 0 && (
                      <div className="manual-drifts">
                        <span className="manual-drift-label">{t("manual.driftstone")}</span>
                        {Array.from({ length: grade.slots }, (_, slot) => {
                          const drift = selection.drifts[slot];
                          return (
                            <button
                              key={slot}
                              type="button"
                              className={`manual-drift-slot${drift ? " filled" : ""}`}
                              onClick={() => setDriftTarget({ part, slot })}
                            >
                              {drift ? skillName(drift) : t("manual.emptySlot")}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="manual-row-main">
                  <div className="manual-row-title">
                    <span className="manual-part-label">{partName(part)}</span>
                    <strong>{t("manual.notSelected")}</strong>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setArmorPart(part)}>
                      {t("common.select")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <StatsPanel
        data={data}
        stats={stats}
        build={build}
        onName={(name) => onChange({ ...build, name })}
        onSave={saveBuild}
        onClear={() => {
          onChange(emptyBuild());
          notify(t("manual.cleared"));
        }}
      />

      {weaponOpen && (
        <WeaponPicker
          data={data}
          currentId={build.weapon?.id ?? null}
          onSelect={selectWeapon}
          onClose={() => setWeaponOpen(false)}
        />
      )}
      {armorPart && (
        <ArmorPicker
          data={data}
          part={armorPart}
          currentId={build.armor[armorPart]?.id ?? null}
          onSelect={(id) => selectArmor(armorPart, id)}
          onRemove={() => {
            setArmor(armorPart, null);
            setArmorPart(null);
          }}
          onClose={() => setArmorPart(null)}
        />
      )}
      {driftTarget && driftArmor && driftPiece && (
        <DriftPicker
          data={data}
          piece={driftArmor}
          slotIndex={driftTarget.slot}
          currentSkill={driftPiece.drifts[driftTarget.slot] || null}
          onSelect={setDrift}
          onClose={() => setDriftTarget(null)}
        />
      )}
      {savedOpen && (
        <SavedDrawer
          data={data}
          builds={savedBuilds}
          onClose={() => setSavedOpen(false)}
          onLoad={loadBuild}
          onDelete={deleteBuild}
          onPublish={(entry) => {
            const { savedId: _savedId, updatedAt: _updatedAt, ...rest } = entry;
            setSavedOpen(false);
            if (rest.weapon) setPublishBuild(rest);
            else notify(t("community.needWeapon"));
          }}
        />
      )}
      {importOpen && (
        <ImageImportModal
          data={data}
          build={build}
          notify={notify}
          onClose={() => setImportOpen(false)}
          onApply={onChange}
        />
      )}
      {publishBuild && (
        <PublishBuildModal
          data={data}
          build={publishBuild}
          notify={notify}
          onClose={() => setPublishBuild(null)}
          onPublished={(id) => {
            setPublishBuild(null);
            onPublished?.(id);
          }}
        />
      )}
    </div>
  );
}
