import { useMemo, useState } from "react";
import ArmorPicker from "./ArmorPicker";
import DriftPicker from "./DriftPicker";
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
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>(() => loadSavedBuilds());

  const indexes = useMemo(() => indexData(data), [data]);
  const stats = useMemo(() => computeStats(data, build), [data, build]);
  const skillName = (id: string) => indexes.skills.get(id)?.name ?? id;
  const skillsLine = (skills: [string, number][]) =>
    skills.map(([id, level]) => `${skillName(id)}${level}`).join("・");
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

        <div className="manual-compact-row">
          {weapon && weaponGrade && build.weapon ? (
            <>
              <button type="button" className="manual-compact-main" onClick={() => setWeaponOpen(true)}>
                <img className="manual-compact-image" src={thumb(weapon.image, 120)} alt={weapon.name} />
                <span className="manual-part-label">{t("common.weapon")}</span>
                <strong title={weaponGrade.name}>{weaponGrade.name}</strong>
              </button>
              {canSelectStyle(weapon, build.weapon.grade) && (
                <button
                  type="button"
                  className={`manual-style-chip${build.weapon.style ? " on" : ""}`}
                  aria-label={t("search.chooseStyleAria")}
                  onClick={() => {
                    const options = [null, ...stylesForType(weapon.type).map((style) => style.id)];
                    const next = options[(options.indexOf(build.weapon!.style ?? null) + 1) % options.length];
                    onChange({ ...build, weapon: { ...build.weapon!, style: next } });
                  }}
                >
                  {build.weapon.style
                    ? styleDisplayName(stylesForType(weapon.type).find((style) => style.id === build.weapon!.style)!, locale)
                    : t("search.noStyle")}
                </button>
              )}
              {weaponGrade.skills.length > 0 && (
                <div className="manual-piece-skills">{skillsLine(weaponGrade.skills)}</div>
              )}
            </>
          ) : (
            <button type="button" className="manual-compact-main" onClick={() => setWeaponOpen(true)}>
              <span className="manual-part-label">{t("common.weapon")}</span>
              <strong className="muted-text">{t("manual.notSelected")}</strong>
              <small>{t("common.select")}</small>
            </button>
          )}
        </div>

        {PARTS.map((part) => {
          const selection = build.armor[part];
          const piece = selection ? indexes.armor.get(selection.id) : undefined;
          const grade = piece && selection ? armorGradeOf(piece, selection.grade) : null;
          return (
            <div className="manual-compact-row" key={part}>
              {piece && selection && grade ? (
                <>
                  <button type="button" className="manual-compact-main" onClick={() => setArmorPart(part)}>
                    <img className="manual-compact-image" src={thumb(seriesIcon(indexes.monsters, piece.series, piece.image), 120)} alt={piece.name} />
                    <span className="manual-part-label">{partName(part)}</span>
                    <strong title={piece.name}>{piece.name}</strong>
                  </button>
                  {Array.from({ length: grade.slots }, (_, slot) => {
                    const drift = selection.drifts[slot];
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`manual-drift-chip${drift ? " filled" : ""}`}
                        aria-label={t("manual.driftstone")}
                        onClick={() => setDriftTarget({ part, slot })}
                      >
                        {drift ? skillName(drift) : t("manual.addDrift")}
                      </button>
                    );
                  })}
                  {grade.skills.length > 0 && (
                    <div className="manual-piece-skills">{skillsLine(grade.skills)}</div>
                  )}
                </>
              ) : (
                <button type="button" className="manual-compact-main" onClick={() => setArmorPart(part)}>
                  <span className="manual-part-label">{partName(part)}</span>
                  <strong className="muted-text">{t("manual.notSelected")}</strong>
                  <small>{t("common.select")}</small>
                </button>
              )}
            </div>
          );
        })}
      </section>

      <StatsPanel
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
