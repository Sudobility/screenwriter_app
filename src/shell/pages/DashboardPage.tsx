import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useLocalization } from "../localization/localization";
import {
  DOCUMENT_KINDS,
  type DocumentKind,
} from "@sudobility/screenwriter_types";
import {
  useDocuments,
  useProjects,
  useTemplates,
} from "@sudobility/screenwriter_lib";
import { Cog6ToothIcon } from "@heroicons/react/24/outline";
import { FormModal } from "@sudobility/components";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@sudobility/components";
import { useLang } from "../index";
import { useSetBreadcrumbs } from "../hooks/useBreadcrumbs";
import { dashboardCrumb, homeCrumb, projectsCrumb } from "../index";
import { ImportScript, ProjectStyleSettings } from "@sudobility/screenwriter_ui";
import { useAppConfig } from "../config/app-config";
import { UserDashboardPage } from "./UserDashboardPage";

const btn =
  "border border-neutral-300 rounded px-3 py-1 text-sm hover:bg-neutral-100 disabled:opacity-50";
const primary =
  "bg-neutral-900 text-white rounded px-3 py-1 text-sm disabled:opacity-50";
// `SelectTrigger` (from mail_box_components) is a fixed `h-9`; the title input and submit button match
// it exactly (same height as the two selects, per an explicit user requirement) instead of each control
// following its own padding/font-size.
const fieldClass =
  "h-9 border border-neutral-300 rounded px-3 text-sm text-neutral-900";
/**
 * "Trash" asks first (per an explicit user requirement): a `FormModal` (the same component the import results and
 * export loss reports use) naming what is about to be trashed, with "Move to trash" as its action. Trash is
 * reversible from the trash view, so the copy says so rather than warning of loss.
 */
function TrashConfirm({
  target,
  kind,
  onConfirm,
  onClose,
}: {
  target: { id: string; name: string } | null;
  kind: "project" | "document";
  onConfirm(id: string): void;
  onClose(): void;
}) {
  const { t } = useLocalization();
  return (
    <FormModal
      open={!!target}
      title={
        kind === "project"
          ? t("dashboard.trashProjectTitle")
          : t("dashboard.trashDocumentTitle")
      }
      onClose={onClose}
      // Only the confirming action: the modal's own top-bar close button is already labelled "Cancel".
      actions={
        target
          ? [
              {
                label: t("dashboard.trashConfirm"),
                onClick: () => onConfirm(target.id),
              },
            ]
          : []
      }
    >
      {target && (
        <p className="text-sm">
          {kind === "project"
            ? t("dashboard.trashProjectBody", { name: target.name })
            : t("dashboard.trashDocumentBody", { name: target.name })}
        </p>
      )}
    </FormModal>
  );
}

const primaryField =
  "h-9 inline-flex items-center justify-center bg-neutral-900 text-white rounded px-3 text-sm disabled:opacity-50";

export function DashboardPage() {
  const { projectId } = useParams();
  return <UserDashboardPage projectId={projectId} />;
}

export function ProjectList() {
  const { t } = useLocalization();
  const lang = useLang();
  const {
    projects,
    showingTrash,
    loading,
    error,
    load,
    create,
    trash,
    restore,
  } = useProjects();
  const [name, setName] = useState("");
  const [trashing, setTrashing] = useState<{ id: string; name: string } | null>(
    null,
  );
  const navigate = useNavigate();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const created = await create({ name });
    if (created) {
      setName("");
      navigate(`/${lang}/p/${created.id}`);
    }
  };

  return (
    <section>
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-xl font-semibold">
          {showingTrash
            ? t("dashboard.trashedProjects")
            : t("dashboard.projects")}
        </h2>
        <button
          className={`${btn} ml-auto`}
          onClick={() => void load({ trashed: !showingTrash })}
        >
          {showingTrash
            ? t("dashboard.backToProjects")
            : t("dashboard.showTrash")}
        </button>
      </div>
      {!showingTrash && (
        <form onSubmit={(e) => void submit(e)} className="flex gap-2 mb-4">
          <input
            spellCheck={true}
            autoCorrect="off"
            aria-label={t("dashboard.newProjectNameLabel")}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("dashboard.newProjectNameLabel")}
            className="flex-1 border border-neutral-300 rounded px-3 py-1.5"
          />
          <button type="submit" className={primary}>
            {t("dashboard.createProject")}
          </button>
        </form>
      )}
      {error && <p className="text-sm text-red-600 mb-2">{error}</p>}
      {loading && projects.length === 0 && (
        <p className="text-sm text-neutral-500">{t("common.loading")}</p>
      )}
      {!loading && projects.length === 0 && (
        <p className="text-sm text-neutral-500">
          {showingTrash ? t("dashboard.trashEmpty") : t("dashboard.noProjects")}
        </p>
      )}
      <ul className="space-y-2">
        {projects.map((p) => (
          <li
            key={p.id}
            className={`relative bg-white border border-neutral-200 rounded px-4 py-3 flex items-center gap-3 ${showingTrash ? "" : "hover:bg-neutral-50"}`}
            data-testid="project-row"
          >
            {/* Covers the whole row so clicking anywhere (not just the title) navigates — the visible title below
             * stays plain text; the Trash/Restore button sits above this via z-10 so its own click still wins. */}
            {!showingTrash && (
              <Link
                to={`/${lang}/p/${p.id}`}
                className="absolute inset-0 rounded"
                aria-label={p.name}
              />
            )}
            <span className="font-medium">{p.name}</span>
            <span className="text-xs text-neutral-500">
              {t("dashboard.documentCount", { count: p.documentCount })}
            </span>
            <button
              className={`${btn} ml-auto relative z-10`}
              onClick={() =>
                showingTrash
                  ? void restore(p.id)
                  : setTrashing({ id: p.id, name: p.name })
              }
            >
              {showingTrash ? t("dashboard.restore") : t("dashboard.trash")}
            </button>
          </li>
        ))}
      </ul>
      <TrashConfirm
        target={trashing}
        kind="project"
        onClose={() => setTrashing(null)}
        onConfirm={(id) => {
          setTrashing(null);
          void trash(id);
        }}
      />
    </section>
  );
}

export function ProjectView({ projectId }: { projectId: string }) {
  const { t } = useLocalization();
  const { apiUrl, appName } = useAppConfig();
  const lang = useLang();
  const { documents, showingTrash, loading, error, load, trash, restore } =
    useDocuments(projectId);
  const { projects } = useProjects();
  const project = projects.find((p) => p.id === projectId);
  const [trashing, setTrashing] = useState<{ id: string; name: string } | null>(
    null,
  );
  // Open straight on the settings view when linked with ?settings=1 (e.g. from the editor's image panels,
  // where a storyboard/entity needs the project image style set before it can generate).
  const [searchParams, setSearchParams] = useSearchParams();
  const [showSettings, setShowSettings] = useState(searchParams.get("settings") === "1");

  // The real breadcrumbs system (building_blocks' AppBreadcrumbs, via ScreenContainer's BreadcrumbContext),
  // not a hand-rolled "Projects / name" line — matches music_app's own per-page useSetBreadcrumbs usage.
  useSetBreadcrumbs([
    homeCrumb(lang, t("nav.home", "Home")),
    dashboardCrumb(lang, t("dashboard.title", "Dashboard")),
    projectsCrumb(lang, t("dashboard.projects", "Projects")),
    { label: project?.name ?? projectId, current: true },
  ]);

  if (showSettings) {
    return (
      <ProjectStyleSettings
        projectId={projectId}
        apiBaseUrl={apiUrl}
        confirm={message => Promise.resolve(window.confirm(message))}
        onClose={() => {
          setShowSettings(false);
          if (searchParams.has("settings")) {
            searchParams.delete("settings");
            setSearchParams(searchParams, { replace: true });
          }
        }}
      />
    );
  }

  return (
    <section>
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-xl font-semibold">
          {showingTrash
            ? t("dashboard.trashedDocuments")
            : t("dashboard.documents")}
        </h2>
        <button
          className="ml-auto inline-flex items-center gap-1.5 rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-neutral-100"
          onClick={() => setShowSettings(true)}
          data-testid="project-settings-button"
        >
          <Cog6ToothIcon className="h-4 w-4" aria-hidden="true" />
          Project settings
        </button>
        <button
          className={btn}
          onClick={() => void load({ trashed: !showingTrash })}
        >
          {showingTrash
            ? t("dashboard.backToDocuments")
            : t("dashboard.showTrash")}
        </button>
      </div>
      {!showingTrash && <NewDocumentForm projectId={projectId} />}
      <ImportScript projectId={projectId} appName={appName}>
        {error && <p className="text-sm text-red-600 mb-2">{error}</p>}
        {loading && documents.length === 0 && (
          <p className="text-sm text-neutral-500">{t("common.loading")}</p>
        )}
        {!loading && documents.length === 0 && (
          <p className="text-sm text-neutral-500">
            {showingTrash
              ? t("dashboard.trashEmpty")
              : t("dashboard.noDocuments")}
          </p>
        )}
        <ul className="space-y-2">
          {documents.map((d) => (
            <li
              key={d.id}
              className={`relative bg-white border border-neutral-200 rounded px-4 py-3 flex items-center gap-3 ${showingTrash ? "" : "hover:bg-neutral-50"}`}
              data-testid="document-row"
            >
              {/* Covers the whole row so clicking anywhere (not just the title) navigates — see the matching
               * comment on the project row above. */}
              {!showingTrash && (
                <Link
                  to={`/${lang}/d/${d.id}`}
                  className="absolute inset-0 rounded"
                  aria-label={d.title}
                />
              )}
              <span className="font-medium">{d.title}</span>
              <span className="text-xs text-neutral-500">
                {t("dashboard.documentMeta", {
                  kind: d.kind,
                  words: d.wordCount,
                  edited: new Date(
                    d.lastEditedAt ?? d.updatedAt,
                  ).toLocaleString(),
                })}
              </span>
              <button
                className={`${btn} ml-auto relative z-10`}
                onClick={() =>
                  showingTrash
                    ? void restore(d.id)
                    : setTrashing({ id: d.id, name: d.title })
                }
              >
                {showingTrash ? t("dashboard.restore") : t("dashboard.trash")}
              </button>
            </li>
          ))}
        </ul>
        <TrashConfirm
          target={trashing}
          kind="document"
          onClose={() => setTrashing(null)}
          onConfirm={(id) => {
            setTrashing(null);
            void trash(id);
          }}
        />
      </ImportScript>
    </section>
  );
}

function NewDocumentForm({ projectId }: { projectId: string }) {
  const { t } = useLocalization();
  const lang = useLang();
  const { create } = useDocuments(projectId);
  // Built-ins are filtered to the app's current UI language (screenwriter_lib's business logic; see useTemplates'
  // own doc comment) — a user in English shouldn't see the catalogue's zh-Hans/zh-Hant/ja/ko/es/fr/de variants.
  const { templates } = useTemplates(lang);
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<DocumentKind>("script");
  const [templateId, setTemplateId] = useState("");
  const [busy, setBusy] = useState(false);

  // Default template: the standard screenplay one.
  useEffect(() => {
    if (templateId || templates.length === 0) return;
    const def =
      templates.find((t) => t.builtinKey === "screenplay-standard") ??
      templates.find((t) => /screenplay/i.test(t.name)) ??
      templates[0];
    if (def) setTemplateId(def.id);
  }, [templates, templateId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const doc = await create({
        title,
        kind,
        ...(templateId ? { templateId } : {}),
      });
      if (doc) {
        setTitle("");
        navigate(`/${lang}/d/${doc.id}`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="bg-white border border-neutral-200 rounded p-3 mb-4 flex flex-wrap gap-2 items-end"
      aria-label={t("dashboard.newDocumentFormLabel")}
    >
      <label className="flex flex-col text-xs text-neutral-500 flex-1 min-w-40">
        {t("dashboard.titleLabel")}
        <input
          spellCheck={true}
          autoCorrect="off"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("dashboard.titlePlaceholder")}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col text-xs text-neutral-500">
        {t("dashboard.kindLabel")}
        <Select value={kind} onValueChange={(v) => setKind(v as DocumentKind)}>
          <SelectTrigger aria-label={t("dashboard.kindLabel")} className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DOCUMENT_KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {k}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      <label className="flex flex-col text-xs text-neutral-500">
        {t("dashboard.templateLabel")}
        <Select value={templateId} onValueChange={setTemplateId}>
          <SelectTrigger
            aria-label={t("dashboard.templateLabel")}
            className="w-48"
          >
            <SelectValue placeholder={t("dashboard.templateLabel")} />
          </SelectTrigger>
          <SelectContent>
            {templates.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      <button type="submit" disabled={busy} className={primaryField}>
        {t("dashboard.createDocument")}
      </button>
    </form>
  );
}
