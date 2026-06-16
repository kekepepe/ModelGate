"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Boxes,
  Bot,
  KeyRound,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { getData } from "@/lib/api";
import type { Provider } from "@/types/model";
import { RuntimeBadge, StatusPill, tones, type Tone } from "./surface";

export const SIDEBAR_STORAGE_KEY = "modelgate.sidebar.collapsed";
export const SIDEBAR_EXPANDED_WIDTH = 276;
export const SIDEBAR_COLLAPSED_WIDTH = 72;

export type ScreenId =
  | "overview"
  | "playground"
  | "models"
  | "usage"
  | "activity"
  | "projects"
  | "api-keys"
  | "settings";

const navItems: Array<{ id: ScreenId; href: string; label: string; icon: LucideIcon }> = [
  { id: "overview", href: "/", label: "Overview", icon: LayoutDashboard },
  { id: "playground", href: "/workspace?taskType=chat", label: "Playground", icon: Play },
  { id: "models", href: "/models", label: "Models", icon: Boxes },
  { id: "usage", href: "/usage", label: "Usage", icon: BarChart3 },
  { id: "activity", href: "/activity", label: "Activity", icon: Activity },
  { id: "projects", href: "/projects", label: "Projects", icon: Bot },
  { id: "api-keys", href: "/api-keys", label: "API Keys", icon: KeyRound },
  { id: "settings", href: "/settings", label: "Settings", icon: Settings },
];

const screenCopy: Record<ScreenId, { title: string; subtitle: string }> = {
  overview: {
    title: "Command Overview",
    subtitle: "Provider readiness, model capacity, and recent operational signals.",
  },
  playground: {
    title: "Neural Playground",
    subtitle: "Chat, code review, document analysis, parameters, templates, and model comparison.",
  },
  models: {
    title: "Model Registry",
    subtitle: "Compare provider models, runtime capabilities, context windows, and availability.",
  },
  usage: {
    title: "Usage Telemetry",
    subtitle: "API usage, cost, token pressure, provider distribution, and request-level drill-down.",
  },
  activity: {
    title: "Operations Center",
    subtitle: "Unified activity, request logs, provider credentials, and troubleshooting actions.",
  },
  projects: {
    title: "Project Mode Control",
    subtitle: "Multi-agent orchestration with approval, patch review, verifier rounds, and budgets.",
  },
  "api-keys": {
    title: "Provider Credentials",
    subtitle: "Encrypted local key management with low-risk connection probes.",
  },
  settings: {
    title: "Workspace Governance",
    subtitle: "Export, retention, and local data controls for ModelGate.",
  },
};

const topbarConfig: Record<
  ScreenId,
  { search: string; status: string; action: { label: string; tone: Tone } }
> = {
  overview: { search: "Search models, runs, logs...", status: "Local", action: { label: "New Run", tone: "signal" } },
  playground: { search: "Search chats, prompts, templates...", status: "Draft", action: { label: "New Chat", tone: "execute" } },
  models: { search: "Search providers, models, capabilities...", status: "Registry", action: { label: "Compare Models", tone: "review" } },
  usage: { search: "Search usage, costs, request IDs...", status: "7 days", action: { label: "Export Report", tone: "warning" } },
  activity: { search: "Search logs, errors, request IDs...", status: "Live", action: { label: "Filter Logs", tone: "signal" } },
  projects: { search: "Search projects, agents, patches...", status: "Control", action: { label: "New Project", tone: "execute" } },
  "api-keys": { search: "Search providers and key status...", status: "Encrypted", action: { label: "Add Key", tone: "signal" } },
  settings: { search: "Search settings, retention, exports...", status: "Local", action: { label: "Save Changes", tone: "execute" } },
};

function pathToScreenId(pathname: string): ScreenId | null {
  const base = pathname.split("?")[0];
  if (base === "/") return "overview";
  if (base.startsWith("/workspace")) return "playground";
  if (base === "/models") return "models";
  if (base === "/usage") return "usage";
  if (base === "/activity") return "activity";
  if (base === "/projects" || base.startsWith("/projects/")) return "projects";
  if (base === "/api-keys") return "api-keys";
  if (base === "/settings") return "settings";
  return null;
}

export interface RedesignShellProps {
  children: ReactNode;
  /**
   * Optional click handler for the topbar action button. When omitted the
   * button is rendered as a non-functional label (matches prototype visual).
   */
  onTopbarAction?: () => void;
}

export function RedesignShell({ children, onTopbarAction }: RedesignShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === "true" || saved === "false") {
      setCollapsed(saved === "true");
    } else {
      setCollapsed(window.matchMedia("(max-width: 1023px)").matches);
    }
    setSidebarReady(true);
  }, []);

  useEffect(() => {
    if (sidebarReady) {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    }
  }, [collapsed, sidebarReady]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const { data: providers } = useQuery({
    queryKey: ["providers"],
    queryFn: () => getData<Provider[]>("/providers"),
    refetchInterval: 30000,
  });

  const active: ScreenId = pathToScreenId(pathname) ?? "overview";
  const copy = screenCopy[active];
  const sidebarWidth = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;
  const providerStatus = providers?.map((p) => ({
    id: p.id,
    name: p.name,
    configured: p.configured ?? false,
  }));

  return (
    <div className="min-h-screen overflow-hidden bg-[#f7f9fc] text-[#17212b]">
      <div className="pointer-events-none fixed inset-0 opacity-80">
        <div className="absolute inset-0 bg-[linear-gradient(#d7e0ea_1px,transparent_1px),linear-gradient(90deg,#d7e0ea_1px,transparent_1px)] bg-[size:80px_80px] opacity-35" />
        <div className="absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-[#eef3f7] to-transparent" />
        <div className="absolute right-20 top-24 h-40 w-40 rounded-full bg-[#6fafb9]/10 blur-3xl" />
        <div className="absolute left-96 bottom-20 h-48 w-48 rounded-full bg-[#a89cbd]/12 blur-3xl" />
      </div>

      <div className="relative flex h-screen">
        <button
          type="button"
          aria-label="Open sidebar"
          onClick={() => setMobileOpen(true)}
          className="fixed left-4 top-4 z-40 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#c5d2dd] bg-white/88 text-[#667785] shadow-[0_12px_32px_rgba(76,93,112,0.14)] backdrop-blur transition hover:border-[#6fafb9]/45 hover:text-[#3f7f87] md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {mobileOpen ? (
          <div className="fixed inset-0 z-50 md:hidden">
            <button
              type="button"
              aria-label="Close sidebar overlay"
              className="absolute inset-0 bg-[#17212b]/18 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <PrototypeSidebar
              active={active}
              collapsed={false}
              mobile
              onSelect={() => setMobileOpen(false)}
              onToggle={() => setMobileOpen(false)}
              providerStatus={providerStatus}
            />
          </div>
        ) : null}

        <div className="hidden md:block">
          <PrototypeSidebar
            active={active}
            collapsed={collapsed}
            onSelect={() => {
              /* navigation handled by Link */
            }}
            onToggle={() => setCollapsed((value) => !value)}
            providerStatus={providerStatus}
          />
        </div>

        <main
          className={cn(
            "relative z-[1] flex min-w-0 flex-1 flex-col px-4 pb-6 pt-20 transition-[margin-left] duration-200 md:py-7 md:pl-6 md:pr-6 lg:px-8",
            sidebarWidth === SIDEBAR_COLLAPSED_WIDTH ? "md:ml-[72px]" : "md:ml-[276px]",
          )}
        >
          <PrototypeTopbar
            active={active}
            title={copy.title}
            subtitle={copy.subtitle}
            onAction={onTopbarAction}
          />
          <div className="min-h-0 flex-1 overflow-y-auto pb-8 pt-7">{children}</div>
        </main>
      </div>
    </div>
  );
}

type ProviderStatus = { id: string; name: string; configured: boolean };

function PrototypeSidebar({
  active,
  collapsed,
  mobile = false,
  onSelect,
  onToggle,
  providerStatus,
}: {
  active: ScreenId;
  collapsed: boolean;
  mobile?: boolean;
  onSelect: () => void;
  onToggle: () => void;
  providerStatus?: ProviderStatus[];
}) {
  const [tooltip, setTooltip] = useState<null | { label: string; y: number }>(null);
  const showCollapsedTooltip = collapsed && !mobile;

  const handleTooltipEnter = (event: React.MouseEvent<HTMLAnchorElement>, label: string) => {
    if (!showCollapsedTooltip) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({ label, y: rect.top + rect.height / 2 });
  };

  // Pick a small visual subset of providers for the footer chips; the
  // 4-quadrant layout is identical to the prototype.
  const footerProviders = (providerStatus ?? []).slice(0, 4);

  return (
    <>
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-screen shrink-0 flex-col overflow-visible border-r border-[#d7e0ea] bg-[#f3f7fa]/92 backdrop-blur transition-all duration-200",
          mobile ? "z-50 w-[276px]" : "",
          collapsed && !mobile ? "w-[72px]" : "w-[276px]",
        )}
      >
        <div
          className={cn(
            "flex h-20 items-center border-b border-[#d7e0ea]",
            collapsed && !mobile ? "flex-col justify-center gap-2 px-3" : "gap-3 px-5",
          )}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#6fafb9]/55 bg-[#6fafb9]/12 text-sm font-bold text-[#3f7f87] shadow-[0_0_22px_rgba(111,175,185,0.22)]">
            MG
          </div>
          <div className={cn("min-w-0 flex-1", collapsed && !mobile && "hidden")}>
            <div className="text-sm font-semibold tracking-tight">ModelGate</div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
              Local Command OS
            </div>
          </div>
          <button
            type="button"
            aria-label={collapsed && !mobile ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed && !mobile ? "Expand sidebar" : "Collapse sidebar"}
            onClick={onToggle}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#d7e0ea] bg-white/70 text-[#667785] transition hover:border-[#6fafb9]/45 hover:bg-[#f2f6fa] hover:text-[#3f7f87]"
          >
            {collapsed && !mobile ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const selected = active === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                title={showCollapsedTooltip ? item.label : undefined}
                onClick={onSelect}
                onMouseEnter={(event) => handleTooltipEnter(event, item.label)}
                onMouseLeave={() => setTooltip(null)}
                className={cn(
                  "group relative flex h-10 w-full items-center rounded-[10px] text-left text-sm font-medium transition",
                  collapsed && !mobile ? "justify-center px-0" : "gap-3 px-3",
                  selected
                    ? "border border-[#6fafb9]/35 bg-[#6fafb9]/12 text-[#17212b] shadow-[inset_3px_0_0_#6fafb9]"
                    : "text-[#667785] hover:bg-[#f2f6fa] hover:text-[#17212b]",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    selected ? "text-[#3f7f87]" : "text-[#9aa7b4] group-hover:text-[#667785]",
                  )}
                />
                <span className={cn(collapsed && !mobile && "hidden")}>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className={cn("border-t border-[#d7e0ea]", collapsed && !mobile ? "p-3" : "p-5")}>
          {collapsed && !mobile ? (
            <div className="flex flex-col items-center gap-3">
              {footerProviders.length === 0 ? (
                <span className="h-2.5 w-2.5 rounded-full ring-4 ring-white bg-[#9aa7b4]" title="No providers" />
              ) : (
                footerProviders.map((provider) => {
                  const tone: Tone = provider.configured ? "execute" : "warning";
                  return (
                    <span
                      key={provider.id}
                      title={`${provider.name} · ${provider.configured ? "Configured" : "No key"}`}
                      className={cn("h-2.5 w-2.5 rounded-full ring-4 ring-white", tones[tone].dot)}
                    />
                  );
                })
              )}
            </div>
          ) : (
            <>
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
                Providers
              </div>
              {footerProviders.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#d7e0ea] bg-white/60 px-3 py-3 text-center text-[11px] text-[#9aa7b4]">
                  No providers yet — visit API Keys.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {footerProviders.map((provider) => {
                    const tone: Tone = provider.configured ? "execute" : "warning";
                    return (
                      <StatusPill
                        key={provider.id}
                        label={provider.name}
                        tone={tone}
                      />
                    );
                  })}
                </div>
              )}
              <div className="mt-5 text-[10px] font-medium text-[#9aa7b4]">
                v2.0 / encrypted local mode
              </div>
            </>
          )}
        </div>
      </aside>
      {showCollapsedTooltip && tooltip
        ? createPortal(
            <div
              className="fixed z-[80] -translate-y-1/2 whitespace-nowrap rounded-lg border border-[#d7e0ea] bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-[#667785] shadow-[0_10px_28px_rgba(76,93,112,0.16)] backdrop-blur"
              style={{ left: SIDEBAR_COLLAPSED_WIDTH + 10, top: tooltip.y }}
            >
              {tooltip.label}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function PrototypeTopbar({
  active,
  title,
  subtitle,
  onAction,
}: {
  active: ScreenId;
  title: string;
  subtitle: string;
  onAction?: () => void;
}) {
  const config = topbarConfig[active];
  const actionTone = tones[config.action.tone];

  return (
    <header className="flex flex-col gap-5 xl:flex-row xl:items-center">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-3">
          <span className="h-0.5 w-16 rounded-full bg-[#6fafb9]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#667785]">
            Light Lab Theme
          </span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#667785]">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className="hidden h-10 w-[260px] items-center gap-2 rounded-xl border border-[#d7e0ea] bg-white/78 px-3 text-left text-sm text-[#9aa7b4] shadow-sm transition hover:border-[#6fafb9]/45 hover:bg-white lg:flex">
          <Search className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{config.search}</span>
          <span className="rounded-md border border-[#d7e0ea] bg-[#f2f6fa] px-1.5 py-0.5 font-mono text-[10px] text-[#667785]">
            ⌘K
          </span>
        </button>
        <RuntimeBadge label={config.status} />
        <button
          type="button"
          onClick={onAction}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-[0_10px_30px_rgba(76,93,112,0.12)] transition hover:-translate-y-0.5",
            actionTone.bg,
            actionTone.border,
            actionTone.text,
          )}
        >
          {config.action.label}
        </button>
      </div>
    </header>
  );
}
