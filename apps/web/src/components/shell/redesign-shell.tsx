"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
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
  Settings,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { usePreferencesStore } from "@/stores/preferences-store";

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
  overview: { title: "title.overview", subtitle: "subtitle.overview" },
  playground: { title: "title.playground", subtitle: "subtitle.playground" },
  models: { title: "title.models", subtitle: "subtitle.models" },
  usage: { title: "title.usage", subtitle: "subtitle.usage" },
  activity: { title: "title.activity", subtitle: "subtitle.activity" },
  projects: { title: "title.projects", subtitle: "subtitle.projects" },
  "api-keys": { title: "title.api-keys", subtitle: "subtitle.api-keys" },
  settings: { title: "title.settings", subtitle: "subtitle.settings" },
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
}

export function RedesignShell({ children }: RedesignShellProps) {
  const pathname = usePathname();
  const theme = usePreferencesStore((state) => state.theme);
  const language = usePreferencesStore((state) => state.language);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
    root.dataset.lang = language;
    root.lang = language === "zh" ? "zh-CN" : "en";
  }, [theme, language]);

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

  const active: ScreenId = pathToScreenId(pathname) ?? "overview";
  const copy = screenCopy[active];
  const sidebarWidth = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  return (
    <div className="min-h-screen overflow-hidden bg-page-bg text-page-text">
      <div className="pointer-events-none fixed inset-0 opacity-80">
        <div className="absolute inset-0 bg-[linear-gradient(var(--grid-line)_1px,transparent_1px),linear-gradient(90deg,var(--grid-line)_1px,transparent_1px)] bg-[size:80px_80px] opacity-35" />
        <div className="absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-[var(--grid-fade)] to-transparent" />
        <div className="absolute right-20 top-24 h-40 w-40 rounded-full bg-[#6fafb9]/10 blur-3xl" />
        <div className="absolute left-96 bottom-20 h-48 w-48 rounded-full bg-[#a89cbd]/12 blur-3xl" />
      </div>

      <div className="relative flex h-screen">
        <button
          type="button"
          aria-label="Open sidebar"
          onClick={() => setMobileOpen(true)}
          className="fixed left-4 top-4 z-40 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-page-border-strong bg-surface-bg/88 text-page-text-muted shadow-[0_12px_32px_var(--shadow-deep)] backdrop-blur transition hover:border-[#6fafb9]/45 hover:text-[#3f7f87] md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {mobileOpen ? (
          <div className="fixed inset-0 z-50 md:hidden">
            <button
              type="button"
              aria-label="Close sidebar overlay"
              className="absolute inset-0 bg-[var(--overlay-scrim)] backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <PrototypeSidebar
              active={active}
              collapsed={false}
              mobile
              onSelect={() => setMobileOpen(false)}
              onToggle={() => setMobileOpen(false)}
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
          />
        </div>

        <main
          className={cn(
            "relative z-[1] flex min-w-0 flex-1 flex-col px-4 pb-6 pt-20 transition-[margin-left] duration-200 md:py-7 md:pl-6 md:pr-6 lg:px-8",
            sidebarWidth === SIDEBAR_COLLAPSED_WIDTH ? "md:ml-[72px]" : "md:ml-[276px]",
          )}
        >
          <PrototypeTopbar
            title={t(copy.title)}
            subtitle={t(copy.subtitle)}
          />
          <div className="min-h-0 flex-1 overflow-y-auto pb-8 pt-7">{children}</div>
        </main>
      </div>
    </div>
  );
}

function PrototypeSidebar({
  active,
  collapsed,
  mobile = false,
  onSelect,
  onToggle,
}: {
  active: ScreenId;
  collapsed: boolean;
  mobile?: boolean;
  onSelect: () => void;
  onToggle: () => void;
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

  return (
    <>
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-screen shrink-0 flex-col overflow-visible border-r border-page-border bg-sidebar-bg/92 backdrop-blur transition-all duration-200",
          mobile ? "z-50 w-[276px]" : "",
          collapsed && !mobile ? "w-[72px]" : "w-[276px]",
        )}
      >
        <div
          className={cn(
            "flex h-20 items-center border-b border-page-border",
            collapsed && !mobile ? "flex-col justify-center gap-2 px-3" : "gap-3 px-5",
          )}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#6fafb9]/55 bg-[#6fafb9]/12 text-sm font-bold text-[#3f7f87] shadow-[0_0_22px_rgba(111,175,185,0.22)]">
            MG
          </div>
          <div className={cn("min-w-0 flex-1", collapsed && !mobile && "hidden")}>
            <div className="text-sm font-semibold tracking-tight">{t("app.brand")}</div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-page-text-subtle">
              {t("app.tagline")}
            </div>
          </div>
          <button
            type="button"
            aria-label={collapsed && !mobile ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed && !mobile ? "Expand sidebar" : "Collapse sidebar"}
            onClick={onToggle}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-page-border bg-surface-bg/70 text-page-text-muted transition hover:border-[#6fafb9]/45 hover:bg-surface-stripe hover:text-[#3f7f87]"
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
                title={showCollapsedTooltip ? t(`nav.${item.id}`) : undefined}
                onClick={onSelect}
                onMouseEnter={(event) => handleTooltipEnter(event, t(`nav.${item.id}`))}
                onMouseLeave={() => setTooltip(null)}
                className={cn(
                  "group relative flex h-10 w-full items-center rounded-[10px] text-left text-sm font-medium transition",
                  collapsed && !mobile ? "justify-center px-0" : "gap-3 px-3",
                  selected
                    ? "border border-[#6fafb9]/35 bg-[#6fafb9]/12 text-page-text shadow-[inset_3px_0_0_#6fafb9]"
                    : "text-page-text-muted hover:bg-surface-stripe hover:text-page-text",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    selected ? "text-[#3f7f87]" : "text-page-text-subtle group-hover:text-page-text-muted",
                  )}
                />
                <span className={cn(collapsed && !mobile && "hidden")}>{t(`nav.${item.id}`)}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      {showCollapsedTooltip && tooltip
        ? createPortal(
            <div
              className="fixed z-[80] -translate-y-1/2 whitespace-nowrap rounded-lg border border-page-border bg-surface-bg/95 px-2.5 py-1.5 text-xs font-semibold text-page-text-muted shadow-[0_10px_28px_var(--shadow-deep)] backdrop-blur"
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
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <header>
      <div className="mb-1 flex items-center gap-3">
        <span className="h-0.5 w-16 rounded-full bg-[#6fafb9]" />
      </div>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-3xl text-sm text-page-text-muted">{subtitle}</p>
    </header>
  );
}
