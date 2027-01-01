import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Modal from "./Modal";
import SkillDetailSheet from "./SkillDetailSheet";
import { computeStats, decodeBuild, indexData, PARTS, sortSkillTotals, type SkillTotal } from "../lib/game";
import { styleName } from "../lib/styles";
import { useI18n } from "../lib/i18n";
import { trackEvent } from "../lib/analytics";
import { seriesIcon, thumb } from "../lib/ui";
import {
  adminDeleteCommunityBuild,
  clearAdminToken,
  CommunityApiError,
  deleteCommunityBuild,
  likeCommunityBuild,
  listCommunityBuilds,
  loadAdminToken,
  loadAuthorName,
  loadDeleteTokens,
  loadLikedIds,
  loadReportedIds,
  publishCommunityBuild,
  removeDeleteToken,
  reportCommunityBuild,
  saveAdminToken,
  saveAuthorName,
  saveDeleteToken,
  saveLikedId,
  saveReportedId,
  type CommunityBuild,
} from "../lib/community";
import type { Build, GameData } from "../types";

interface PublishProps {
  data: GameData;
  build: Build;
  onClose: () => void;
  onPublished: (id: string) => void;
  notify: (message: string) => void;
}

/** Publish dialog shared by Manual Build and My Builds. */
export function PublishBuildModal({ data, build, onClose, onPublished, notify }: PublishProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState(build.name ?? "");
  const [author, setAuthor] = useState(() => loadAuthorName());
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!build.weapon) {
      notify(t("community.needWeapon"));
      return;
    }
    setBusy(true);
    try {
      const { build: published, deleteToken } = await publishCommunityBuild(
        data,
        build,
        title.trim() || t("manual.untitled"),
        author,
      );
      saveAuthorName(author.trim());
      saveDeleteToken(published.id, deleteToken);
      notify(t("community.published"));
      onClose();
      onPublished(published.id);
    } catch (error) {
      notify(
        error instanceof CommunityApiError && error.code === "rate_limited"
          ? t("community.rateLimited")
          : t("community.publishFailed"),
      );
      setBusy(false);
    }
  };

  return (
    <Modal title={t("community.publishTitle")} onClose={onClose}>
      <div className="community-publish-form">
        <label>
          {t("community.titleLabel")}
          <input
            className="search-input"
            value={title}
            maxLength={60}
            placeholder={t("community.titlePlaceholder")}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          {t("community.authorLabel")}
          <input
            className="search-input"
            value={author}
            maxLength={24}
            placeholder={t("community.authorPlaceholder")}
            onChange={(event) => setAuthor(event.target.value)}
          />
        </label>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={submit}>
          {busy ? t("community.publishing") : t("community.publishSubmit")}
        </button>
      </div>
    </Modal>
  );
}

interface Props {
  data: GameData;
  highlightId: string | null;
  onApply: (build: Build) => void;
  notify: (message: string) => void;
}

const PAGE_SIZE = 20;

export default function CommunityBuilds({ data, highlightId, onApply, notify }: Props) {
  const { locale, t } = useI18n();
  const [weaponType, setWeaponType] = useState("");
  const [keyword, setKeyword] = useState("");
  const [sort, setSort] = useState<"newest" | "likes">("newest");
  const [builds, setBuilds] = useState<CommunityBuild[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [liked, setLiked] = useState<string[]>(() => loadLikedIds());
  const [reported, setReported] = useState<string[]>(() => loadReportedIds());
  const [tokens, setTokens] = useState<Record<string, string>>(() => loadDeleteTokens());
  const [adminToken, setAdminToken] = useState<string>(() => loadAdminToken());
  const [adminModal, setAdminModal] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [detailTotal, setDetailTotal] = useState<SkillTotal | null>(null);
  const requestSeq = useRef(0);
  const adminMode = adminToken.length > 0;

  const indexes = useMemo(() => indexData(data), [data]);

  const load = useCallback(
    async (offset: number) => {
      const seq = ++requestSeq.current;
      if (offset === 0) setState("loading");
      else setLoadingMore(true);
      try {
        const result = await listCommunityBuilds({
          weaponType,
          q: keyword.trim(),
          sort,
          limit: PAGE_SIZE,
          offset,
        });
        if (seq !== requestSeq.current) return;
        setBuilds((previous) => (offset === 0 ? result.builds : [...previous, ...result.builds]));
        setTotal(result.total);
        setState("ready");
      } catch {
        if (seq !== requestSeq.current) return;
        if (offset === 0) setState("error");
        else notify(t("community.loadFailed"));
      } finally {
        if (seq === requestSeq.current) setLoadingMore(false);
      }
    },
    [weaponType, keyword, sort, notify, t],
  );

  // Debounce keyword typing; filter/sort changes reload immediately.
  useEffect(() => {
    const timer = window.setTimeout(() => void load(0), keyword ? 350 : 0);
    return () => window.clearTimeout(timer);
  }, [load, keyword]);

  const like = async (entry: CommunityBuild) => {
    if (liked.includes(entry.id)) return;
    try {
      const result = await likeCommunityBuild(entry.id);
      if (result.liked) trackEvent("like_build", "community", locale);
      saveLikedId(entry.id);
      setLiked(loadLikedIds());
      setBuilds((previous) =>
        previous.map((item) => (item.id === entry.id ? { ...item, likes: result.likes } : item)),
      );
    } catch {
      notify(t("community.actionFailed"));
    }
  };

  const report = async (entry: CommunityBuild) => {
    if (reported.includes(entry.id)) return;
    try {
      const result = await reportCommunityBuild(entry.id);
      saveReportedId(entry.id);
      setReported(loadReportedIds());
      notify(t("community.reportDone"));
      if (result.hidden) {
        setBuilds((previous) => previous.filter((item) => item.id !== entry.id));
        setTotal((previous) => Math.max(0, previous - 1));
      }
    } catch {
      notify(t("community.actionFailed"));
    }
  };

  const remove = async (entry: CommunityBuild) => {
    const token = tokens[entry.id];
    if (!token || !window.confirm(t("community.deleteConfirm"))) return;
    try {
      await deleteCommunityBuild(entry.id, token);
      removeDeleteToken(entry.id);
      setTokens(loadDeleteTokens());
      setBuilds((previous) => previous.filter((item) => item.id !== entry.id));
      setTotal((previous) => Math.max(0, previous - 1));
      notify(t("community.deleted"));
    } catch {
      notify(t("community.actionFailed"));
    }
  };

  const enterAdminMode = () => {
    const token = tokenInput.trim();
    if (!token) return;
    saveAdminToken(token);
    setAdminToken(token);
    setTokenInput("");
    setAdminModal(false);
    notify(t("community.adminModeOn"));
  };

  const exitAdminMode = () => {
    clearAdminToken();
    setAdminToken("");
    notify(t("community.adminExit"));
  };

  const adminRemove = async (entry: CommunityBuild) => {
    if (!adminMode) return;
    if (!window.confirm(t("community.adminDeleteConfirm", { title: entry.title }))) return;
    try {
      await adminDeleteCommunityBuild(entry.id, adminToken);
      removeDeleteToken(entry.id);
      setTokens(loadDeleteTokens());
      setBuilds((previous) => previous.filter((item) => item.id !== entry.id));
      setTotal((previous) => Math.max(0, previous - 1));
      notify(t("community.deleted"));
    } catch (error) {
      if (error instanceof CommunityApiError && error.status === 403) {
        clearAdminToken();
        setAdminToken("");
        notify(t("community.adminTokenWrong"));
      } else {
        notify(t("community.actionFailed"));
      }
    }
  };

  const apply = (entry: CommunityBuild) => {
    const decoded = decodeBuild(entry.code);
    if (!decoded) {
      notify(t("community.actionFailed"));
      return;
    }
    onApply({ ...decoded, name: entry.title });
  };

  const dateText = (timestamp: number) =>
    new Date(timestamp).toLocaleDateString(
      locale === "en" ? "en-US" : locale === "ja" ? "ja-JP" : "zh-TW",
    );

  return (
    <div>
      <div className="page-intro">
        <h1>{t("community.title")}</h1>
        <p>{t("community.intro")}</p>
      </div>

      <div className="community-filters">
        <input
          className="search-input"
          value={keyword}
          placeholder={t("community.searchPlaceholder")}
          aria-label={t("community.searchPlaceholder")}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <div className="community-filter-row">
          <select
            value={weaponType}
            aria-label={t("community.allWeaponTypes")}
            onChange={(event) => setWeaponType(event.target.value)}
          >
            <option value="">{t("community.allWeaponTypes")}</option>
            {data.weaponTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <span className="style-segmented" role="group" aria-label={t("community.sortAria")}>
            <button
              type="button"
              className={sort === "newest" ? "on" : ""}
              aria-pressed={sort === "newest"}
              onClick={() => setSort("newest")}
            >
              {t("community.sortNewest")}
            </button>
            <button
              type="button"
              className={sort === "likes" ? "on" : ""}
              aria-pressed={sort === "likes"}
              onClick={() => setSort("likes")}
            >
              {t("community.sortLikes")}
            </button>
          </span>
          <button
            type="button"
            className={`community-admin-toggle${adminMode ? " on" : ""}`}
            aria-label={adminMode ? t("community.adminExit") : t("community.admin")}
            title={adminMode ? t("community.adminExit") : t("community.admin")}
            onClick={adminMode ? exitAdminMode : () => setAdminModal(true)}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
      </div>

      {adminModal && (
        <Modal title={t("community.adminTitle")} onClose={() => setAdminModal(false)}>
          <form
            className="community-publish-form"
            onSubmit={(event) => {
              event.preventDefault();
              enterAdminMode();
            }}
          >
            <label>
              {t("community.adminTokenLabel")}
              <input
                className="search-input"
                type="password"
                autoComplete="current-password"
                value={tokenInput}
                placeholder={t("community.adminTokenPlaceholder")}
                onChange={(event) => setTokenInput(event.target.value)}
              />
            </label>
            <p className="community-admin-hint">{t("community.adminTokenHint")}</p>
            <button type="submit" className="btn btn-primary" disabled={!tokenInput.trim()}>
              {t("community.adminEnter")}
            </button>
          </form>
        </Modal>
      )}

      {state === "loading" && <div className="empty-hint">{t("community.loading")}</div>}
      {state === "error" && (
        <div className="empty-hint">
          {t("community.loadFailed")}
          <br />
          <button type="button" className="btn btn-sm" onClick={() => void load(0)}>
            {t("community.retry")}
          </button>
        </div>
      )}
      {state === "ready" && builds.length === 0 && (
        <div className="empty-hint">
          {t("community.empty")}
          <br />
          {t("community.emptyHint")}
        </div>
      )}

      {state === "ready" && builds.length > 0 && (
        <>
          <div className="community-count">{t("community.count", { count: total })}</div>
          <div className="community-list">
            {builds.map((entry) => {
              const decoded = decodeBuild(entry.code);
              const stats = decoded ? computeStats(data, decoded) : null;
              const weapon = stats?.weapon ?? indexes.weapons.get(entry.weaponId) ?? null;
              const style = weapon ? styleName(weapon.type, entry.style, locale) : "";
              const mine = Boolean(tokens[entry.id]);
              return (
                <article
                  key={entry.id}
                  className={`panel community-card${entry.id === highlightId ? " highlight" : ""}`}
                >
                  <div className="community-card-head">
                    <strong>{entry.title}</strong>
                    {mine && <span className="chip muted">{t("community.mine")}</span>}
                  </div>
                  <div className="community-meta">
                    {entry.sourceUrl ? (
                      <a
                        className="community-source-link"
                        href={entry.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t("community.sourceFb")}
                      </a>
                    ) : (
                      entry.author || t("community.anonymous")
                    )}
                    ・{dateText(entry.createdAt)}
                  </div>
                  {weapon && (
                    <div className="community-weapon">
                      <img src={thumb(weapon.image, 120)} alt={weapon.name} />
                      <div>
                        <strong>{stats?.weaponGrade?.name ?? weapon.name}</strong>
                        <span>
                          {data.weaponTypes.find((type) => type.id === weapon.type)?.name ?? weapon.type}
                          {style ? `・${style}` : ""}
                        </span>
                      </div>
                    </div>
                  )}
                  {stats && (
                    <div className="community-armor">
                      {PARTS.map((part, index) => {
                        const equipped = stats.armor[index];
                        return (
                          <span className="community-armor-item" key={part}>
                            {equipped ? (
                              <>
                                <img
                                  src={thumb(
                                    seriesIcon(indexes.monsters, equipped.piece.series, equipped.piece.image),
                                    80,
                                  )}
                                  alt={equipped.piece.name}
                                />
                                <span>{equipped.piece.name}</span>
                              </>
                            ) : (
                              <span className="muted-text">—</span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {stats && stats.skills.length > 0 && (
                    <div className="community-skills">
                      {sortSkillTotals(stats.skills).map((totalSkill) => {
                        const max = totalSkill.skill.max;
                        const equipment = Math.min(totalSkill.level - totalSkill.driftLevel, max);
                        const drift = Math.min(totalSkill.driftLevel, max - equipment);
                        return (
                          <button
                            type="button"
                            className="result-skill-row result-skill-button"
                            key={totalSkill.skill.id}
                            onClick={() => setDetailTotal(totalSkill)}
                            aria-label={t("stats.skillDetailAria", { name: totalSkill.skill.name })}
                            title={totalSkill.skill.name}
                          >
                            <span className="result-skill-name">{totalSkill.skill.name}</span>
                            <span className="skill-segments" aria-hidden="true">
                              {Array.from({ length: max }, (_, index) => (
                                <i
                                  key={index}
                                  className={index < equipment ? "eq" : index < equipment + drift ? "dr" : ""}
                                />
                              ))}
                            </span>
                            <span className="result-skill-level">
                              {Math.min(totalSkill.level, max)}/{max}
                            </span>
                            <span className="result-skill-chevron" aria-hidden="true">›</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="community-actions">
                    <button
                      type="button"
                      className={`btn btn-sm${liked.includes(entry.id) ? " btn-primary" : ""}`}
                      disabled={liked.includes(entry.id)}
                      onClick={() => void like(entry)}
                    >
                      ♥ {entry.likes}
                      <span className="community-action-label">
                        {liked.includes(entry.id) ? t("community.liked") : t("community.like")}
                      </span>
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => apply(entry)}>
                      {t("community.apply")}
                    </button>
                    {mine ? (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => void remove(entry)}>
                        {t("community.delete")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={reported.includes(entry.id)}
                        onClick={() => void report(entry)}
                      >
                        {reported.includes(entry.id) ? t("community.reported") : t("community.report")}
                      </button>
                    )}
                    {adminMode && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm community-admin-delete"
                        onClick={() => void adminRemove(entry)}
                      >
                        {t("community.adminDelete")}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {builds.length < total && (
            <button
              type="button"
              className="btn community-load-more"
              disabled={loadingMore}
              onClick={() => void load(builds.length)}
            >
              {loadingMore ? t("community.loading") : t("community.loadMore")}
            </button>
          )}
        </>
      )}

      {detailTotal && <SkillDetailSheet total={detailTotal} onClose={() => setDetailTotal(null)} />}
    </div>
  );
}
