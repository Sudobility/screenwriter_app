import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  BuildingOffice2Icon,
  MusicalNoteIcon,
  UsersIcon,
  EnvelopeIcon,
  WalletIcon,
  ClockIcon,
  TicketIcon,
  TagIcon,
  KeyIcon,
} from "@heroicons/react/24/outline";
import { MasterDetailLayout, MasterListItem } from "@sudobility/components";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@sudobility/components";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalization } from "../localization/localization";
import {
  useCreateEntity,
  useUpdateEntity,
  useMembers,
  useMyInvitations,
  useInviteMember,
  useEntityInvitations,
  useManagedEntities,
  useMe,
  useUpdateMemberRole,
  useRemoveMember,
  useAcceptMyInvitation,
  useDeclineInvitation,
  useCancelInvitation,
  queryKeys,
} from "@sudobility/screenwriter_client";
import { refreshConsumablesBalance } from "@sudobility/consumables_client";
import {
  CreditStorePage,
  CreditHistoryPage,
  ManageCreditCouponsPage,
  RedeemCreditCouponPage,
  creditCheckoutProps,
  useCheckoutRequest,
  type CheckoutRequest,
} from "@sudobility/consumables_pages";
import { useScreenwriter, useSelectedEntity } from "@sudobility/screenwriter_lib";
import { useAppConfig } from "../config/app-config";
import { ProjectList, ProjectView } from "./DashboardPage";
import { KeysPage } from "./KeysPage";
import { useCreditStore } from "../index";
import { CreditBadge } from "../index";
import { useSetBreadcrumbs } from "../hooks/useBreadcrumbs";
import { dashboardCrumb, homeCrumb } from "../index";
import { useSetPageConfig } from "../hooks/usePageConfig";
import { useLang } from "../index";
import { useHostServices } from "../config/host-services";
import { dashboardSectionFromSearch, type DashboardSection } from "./dashboard-section";

type Section = DashboardSection;
const button =
  "rounded border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50 disabled:opacity-50";
const primary =
  "rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50";

export function UserDashboardPage({ projectId }: { projectId?: string }) {
  const { t } = useLocalization();
  const { showEntities } = useAppConfig();
  const { consumablesApiClient } = useHostServices();
  useSetPageConfig({
    layoutMode: "full",
    maxWidth: "full",
    contentPadding: "none",
    scrollable: false,
  });
  const lang = useLang();
  const me = useMe();
  const workspaceQuery = useManagedEntities({ enabled: showEntities });
  const entities = workspaceQuery.data?.data ?? [];
  const screenwriter = useScreenwriter();
  const qc = useQueryClient();
  // Selected entity lives in the lib store (persisted through an injected port) — no direct storage here.
  const { entityId: selectedEntityId, setEntityId: persistEntityId } = useSelectedEntity();
  const entityId = showEntities ? selectedEntityId ?? "" : "";
  // A link can open a section (`?section=credits`, how the Windows app sends a buyer to the credit store);
  // a project link keeps its project. On a phone the linked section is shown, not the menu.
  const [searchParams] = useSearchParams();
  const linkedSection = projectId ? null : dashboardSectionFromSearch(searchParams);
  const [section, setSection] = useState<Section>(linkedSection ?? "projects");
  const [mobileView, setMobileView] = useState<"navigation" | "content">(
    linkedSection ? "content" : "navigation",
  );
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    const personal = me.data?.personalEntityId;
    const valid = entities.some((w) => w.id === entityId);
    if (!entityId || (entities.length && !valid)) {
      const next =
        entities.find((w) => w.id === personal)?.id ??
        entities[0]?.id ??
        personal ??
        "";
      persistEntityId(next || null);
      if (next) void refreshConsumablesBalance().catch(() => undefined);
    }
  }, [me.data?.personalEntityId, entities, entityId, persistEntityId]);
  // A checkout link from the Windows app (`/:lang/checkout` -> here) names the workspace the credits are for:
  // it becomes the current one, once, if it is one of this account's. The package it names is marked in the store.
  const checkout = useCheckoutRequest(useLocation());
  const checkoutWorkspace = showEntities && !projectId ? checkout?.workspaceId : undefined;
  const appliedCheckoutWorkspace = useRef<string | null>(null);
  useEffect(() => {
    if (!checkoutWorkspace || appliedCheckoutWorkspace.current === checkoutWorkspace) return;
    if (!entities.some((w) => w.id === checkoutWorkspace)) return;
    appliedCheckoutWorkspace.current = checkoutWorkspace;
    if (checkoutWorkspace !== entityId) changeWorkspace(checkoutWorkspace);
  }, [checkoutWorkspace, entities, entityId]);
  useEffect(() => {
    void consumablesApiClient
      .listCreditCoupons()
      .then(() => setAdmin(true))
      .catch(() => setAdmin(false));
  }, []);
  useEffect(() => {
    if (projectId) setSection("projects");
  }, [projectId]);
  useEffect(() => {
    if (section === "projects")
      void screenwriter.stores.projects.getState().load();
  }, [section, entityId, screenwriter]);

  const changeWorkspace = (id: string) => {
    persistEntityId(id || null);
    void refreshConsumablesBalance().catch(() => undefined);
    void qc.invalidateQueries({ queryKey: queryKeys.creditsBalances() });
    void qc.invalidateQueries({ queryKey: queryKeys.sharing() });
    void screenwriter.stores.projects.getState().load();
  };
  const choose = (next: Section) => {
    setSection(next);
    setMobileView("content");
  };
  const all: {
    id: Section;
    label: string;
    description: string;
    icon: typeof MusicalNoteIcon;
  }[] = [
    {
      id: "entities",
      label: t("dashboard.entities", "Workspaces"),
      description: t("dashboard.workspaceDesc", "Manage your entities"),
      icon: BuildingOffice2Icon,
    },
    {
      id: "members",
      label: t("dashboard.members", "Members"),
      description: t("dashboard.membersDesc", "Manage workspace members"),
      icon: UsersIcon,
    },
    {
      id: "invitations",
      label: t("dashboard.invitations", "Invitations"),
      description: t(
        "dashboard.invitationsDesc",
        "Manage and respond to invitations",
      ),
      icon: EnvelopeIcon,
    },
    {
      id: "projects",
      label: t("dashboard.projects", "Projects"),
      description: t("dashboard.projectsDesc", "Browse your projects"),
      icon: MusicalNoteIcon,
    },
    {
      id: "api-keys",
      label: t("dashboard.apiKeys", "API keys"),
      description: t("dashboard.apiKeysDesc", "Manage keys for scripts and integrations"),
      icon: KeyIcon,
    },
    {
      id: "credits",
      label: t("dashboard.creditPacks", "Credits"),
      description: t("dashboard.creditPacksDesc", "Purchase credit packs"),
      icon: WalletIcon,
    },
    {
      id: "history",
      label: t("dashboard.creditHistory", "Credit history"),
      description: t("dashboard.creditHistoryDesc", "Review credit activity"),
      icon: ClockIcon,
    },
    {
      id: "redeem",
      label: t("dashboard.redeemCoupon", "Redeem coupon"),
      description: t("dashboard.redeemCouponDesc", "Add credits with a coupon"),
      icon: TicketIcon,
    },
    ...(admin
      ? [
          {
            id: "manage-coupons" as const,
            label: t("dashboard.manageCoupons", "Manage Coupons"),
            description: t(
              "dashboard.manageCouponsDesc",
              "Create coupons and review redemptions",
            ),
            icon: TagIcon,
          },
        ]
      : []),
  ];
  const sections = showEntities
    ? all
    : all.filter(
        (x) => !["entities", "members", "invitations"].includes(x.id),
      );
  const selected = sections.find((x) => x.id === section) ?? sections[0]!;
  const currentName =
    entities.find((w) => w.id === entityId)?.name ?? "Personal workspace";
  const detail = projectId && section === "projects" ? (
    <ProjectView projectId={projectId} />
  ) : section === "projects" ? (
    <ProjectList />
  ) : section === "api-keys" ? (
    <KeysPage />
  ) : section === "entities" && showEntities ? (
    <WorkspacesView
      rows={entities}
      selectedId={entityId}
      onSelect={changeWorkspace}
    />
  ) : section === "members" && showEntities ? (
    <MembersView
      entityId={entityId}
      canManage={["owner", "manager"].includes(
        entities.find((w) => w.id === entityId)?.role ?? "",
      )}
    />
  ) : section === "invitations" && showEntities ? (
    <InvitationsView
      entityId={entityId}
      canManage={["owner", "manager"].includes(
        entities.find((w) => w.id === entityId)?.role ?? "",
      )}
    />
  ) : section === "credits" ? (
    <CreditStore checkout={checkout} />
  ) : section === "history" ? (
    <CreditHistory onPurchase={() => choose("credits")} />
  ) : section === "redeem" ? (
    <RedeemCoupon entityId={entityId} workspaceName={currentName} />
  ) : section === "manage-coupons" && admin ? (
    <ManageCoupons />
  ) : (
    <ProjectList />
  );

  useSetBreadcrumbs([
    homeCrumb(lang, t("nav.home", "Home")),
    dashboardCrumb(lang, t("dashboard.title", "Dashboard")),
    { label: selected.label, current: true },
  ]);
  return (
    <div className="h-full min-h-0 w-full min-w-0 flex-1">
      <MasterDetailLayout
        masterTitle={t("dashboard.title", "Your dashboard")}
        backButtonText={t("dashboard.title", "Dashboard")}
        masterContent={
          <div className="space-y-4 p-3">
            {showEntities && (
              <div>
                <label
                  htmlFor="dashboard-workspace"
                  className="mb-1.5 block text-xs font-medium text-neutral-600"
                >
                  {t("dashboard.workspace", "Workspace")}
                </label>
                <Select value={entityId} onValueChange={changeWorkspace}>
                  <SelectTrigger id="dashboard-workspace" className="w-full">
                    <SelectValue
                      placeholder={t(
                        "dashboard.selectWorkspace",
                        "Select workspace",
                      )}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {entities.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <nav aria-label="Dashboard navigation" className="space-y-1">
              {sections.map((item) => (
                <MasterListItem
                  key={item.id}
                  isSelected={section === item.id}
                  onClick={() => choose(item.id)}
                  icon={item.icon}
                  label={item.label}
                  description={item.description}
                />
              ))}
            </nav>
          </div>
        }
        detailContent={<div className="min-h-[400px]">{detail}</div>}
        detailTitle={selected.label}
        masterClassName="min-h-0 overflow-y-auto overscroll-contain"
        detailClassName="min-h-0 overflow-y-auto overscroll-contain"
        detailMaxWidth={1024}
        detailPadding
        masterWidth={280}
        stickyTopOffset={80}
        mobileView={mobileView}
        onBackToNavigation={() => setMobileView("navigation")}
        contentKey={`${section}:${entityId}:${projectId ?? ""}`}
      />
    </div>
  );
}

function WorkspacesView({
  rows,
  selectedId,
  onSelect,
}: {
  rows: { id: string; kind: string; name: string; role: string }[];
  selectedId: string;
  onSelect(id: string): void;
}) {
  const create = useCreateEntity();
  const update = useUpdateEntity(selectedId);
  const selected = rows.find((w) => w.id === selectedId);
  const [name, setName] = useState("");
  const [workspaceName, setWorkspaceName] = useState(selected?.name ?? "");
  useEffect(() => setWorkspaceName(selected?.name ?? ""), [selected?.name]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const created = await create.mutateAsync({ name });
    setName("");
    onSelect(created.id);
  }
  return (
    <main className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="text-2xl font-semibold">Workspaces</h1>
        <p className="mt-1 text-neutral-600">
          Choose a workspace or create one for your organization.
        </p>
      </header>
      {create.error && (
        <p role="alert" className="text-sm text-red-700">
          {create.error.message}
        </p>
      )}
      {update.error && (
        <p role="alert" className="text-sm text-red-700">
          {update.error.message}
        </p>
      )}
      <form onSubmit={(e) => void submit(e)} className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded border border-neutral-300 px-3 py-2"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Organization name"
        />
        <button className={primary} disabled={create.isPending}>
          Create workspace
        </button>
      </form>
      <ul className="divide-y divide-neutral-200 rounded border">
        {rows.map((w) => (
          <li key={w.id}>
            <button
              onClick={() => onSelect(w.id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
              <span className="font-medium">{w.name}</span>
              <span className="text-sm text-neutral-500">
                {w.kind} · {w.role}
              </span>
              {w.id === selectedId && (
                <span className="ml-auto text-sm">Selected</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {selected?.kind === "organization" &&
        ["owner", "manager"].includes(selected.role) && (
          <section className="rounded border p-5">
            <h2 className="text-lg font-medium">Workspace settings</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void update.mutateAsync({ name: workspaceName });
              }}
              className="mt-3 flex gap-2"
            >
              <input
                className="min-w-0 flex-1 rounded border border-neutral-300 px-3 py-2"
                required
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                aria-label="Workspace name"
              />
              <button
                className={button}
                disabled={update.isPending || workspaceName === selected.name}
              >
                Save name
              </button>
            </form>
          </section>
        )}
    </main>
  );
}
function MembersView({
  entityId,
  canManage,
}: {
  entityId: string;
  canManage: boolean;
}) {
  const members = useMembers(entityId);
  const invite = useInviteMember();
  const updateRole = useUpdateMemberRole(entityId);
  const remove = useRemoveMember(entityId);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await invite.mutateAsync({
        target: { type: "entity", id: entityId },
        body: { email, role: "member" },
      });
      setEmail("");
      setNotice("Invitation sent.");
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Could not invite this member.",
      );
    }
  }
  return (
    <main className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-2xl font-semibold">Members</h1>
      {canManage && (
        <form onSubmit={(e) => void submit(e)} className="flex gap-2">
          <input
            className="min-w-0 flex-1 rounded border border-neutral-300 px-3 py-2"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
          />
          <button className={primary} disabled={invite.isPending}>
            Invite member
          </button>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
      <ul className="divide-y divide-neutral-200 rounded border">
        {members.data?.data?.map((m) => (
          <li
            key={m.userId}
            className="flex flex-wrap items-center gap-3 px-4 py-3"
          >
            <span className="min-w-0 flex-1">
              {m.displayName ?? m.email ?? m.userId}
            </span>
            {canManage && m.role !== "owner" ? (
              <>
                <Select
                  value={m.role}
                  onValueChange={(role) =>
                    void updateRole.mutateAsync({
                      uid: m.userId,
                      role: role as "manager" | "member",
                    })
                  }
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                  </SelectContent>
                </Select>
                <button
                  className={button}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Remove ${m.email ?? m.userId} from this workspace?`,
                      )
                    )
                      void remove.mutateAsync(m.userId);
                  }}
                >
                  Remove
                </button>
              </>
            ) : (
              <span className="text-sm text-neutral-500">{m.role}</span>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
function InvitationsView({
  entityId,
  canManage,
}: {
  entityId: string;
  canManage: boolean;
}) {
  const workspace = useEntityInvitations(entityId);
  const mine = useMyInvitations();
  const accept = useAcceptMyInvitation();
  const decline = useDeclineInvitation();
  const cancel = useCancelInvitation();
  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold">Invitations</h1>
      <section>
        <h2 className="mb-2 text-lg font-medium">Workspace invitations</h2>
        {workspace.data?.data?.length ? (
          <ul className="divide-y rounded border">
            {workspace.data.data.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 p-3">
                <span className="flex-1">
                  {i.email} · {i.role} · {i.status}
                </span>
                {canManage && i.status === "pending" && (
                  <button
                    className={button}
                    onClick={() => void cancel.mutateAsync(i.id)}
                  >
                    Cancel
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">No workspace invitations.</p>
        )}
      </section>
      <section>
        <h2 className="mb-2 text-lg font-medium">Invitations to you</h2>
        {mine.data?.length ? (
          <ul className="divide-y rounded border">
            {mine.data.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 p-3">
                <span className="flex-1">
                  {i.targetName ?? i.entityId} · {i.role} · {i.status}
                </span>
                {i.status === "pending" && (
                  <>
                    <button
                      className={primary}
                      onClick={() => void accept.mutateAsync(i.id)}
                    >
                      Accept
                    </button>
                    <button
                      className={button}
                      onClick={() => void decline.mutateAsync(i.id)}
                    >
                      Decline
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">No invitations to you.</p>
        )}
      </section>
    </main>
  );
}
function CreditStore({ checkout }: { checkout: CheckoutRequest | null }) {
  // Data, copy and callbacks come from the shared hook, so the store page and
  // the paywall modal cannot drift apart. The dashboard section supplies its
  // own heading, so the store's own title is suppressed.
  const props = useCreditStore();
  // A checkout link marks the package it names; the buyer still presses Buy.
  return (
    <CreditStorePage
      {...props}
      {...creditCheckoutProps(checkout)}
      labels={{ ...props.labels, title: "" }}
    />
  );
}

function CreditHistory({ onPurchase }: { onPurchase(): void }) {
  const { t } = useLocalization();
  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  };
  const sourceLabels: Record<string, string> = {
    web: t("history.sourceWeb", "Web"),
    apple: t("history.sourceApple", "Apple"),
    google: t("history.sourceGoogle", "Google"),
    free: t("history.sourceFree", "Free"),
  };
  return <main className="mx-auto max-w-4xl space-y-5">
    <h1 className="flex items-center gap-3 text-2xl font-semibold">
      {t("credits.historyTitle", "Credit history")}
      <CreditBadge />
      <button className={`${primary} ml-auto`} onClick={onPurchase}>{t("credits.purchaseCredits", "Purchase credits")}</button>
    </h1>
    <CreditHistoryPage
      purchaseLabels={{ title: t("history.purchasesTitle", "Purchases"), columnDate: t("history.date", "Date"), columnCredits: t("credits.title", "Credits"), columnSource: t("history.source", "Source"), columnProduct: t("history.package", "Product"), columnAmount: t("history.amount", "Amount"), noRecords: t("history.noPurchases", "No purchases yet."), loadMore: t("history.loadMore", "Load more") }}
      purchaseFormatters={{ formatDate, formatAmount: (cents, currency) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100), formatSource: source => sourceLabels[source] ?? source }}
      usageLabels={{ title: t("history.usageTitle", "Usage"), columnDate: t("history.date", "Date"), columnFilename: t("history.generation", "Activity"), columnCredits: t("credits.title", "Credits"), noRecords: t("history.noUsage", "No usage yet."), loadMore: t("history.loadMore", "Load more") }}
      usageFormatters={{ formatDate }}
    />
  </main>;
}

function RedeemCoupon({ entityId, workspaceName }: { entityId: string; workspaceName: string }) {
  const { consumablesApiClient } = useHostServices();
  const qc = useQueryClient();
  return <RedeemCreditCouponPage
    client={consumablesApiClient}
    entityId={entityId}
    entityName={workspaceName}
    onRedeemed={() => qc.invalidateQueries({ queryKey: queryKeys.creditsBalance(entityId) })}
  />;
}

function ManageCoupons() {
  const { consumablesApiClient } = useHostServices();
  return <ManageCreditCouponsPage client={consumablesApiClient} isAdmin />;
}
