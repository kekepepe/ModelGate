"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  BarChart3,
  Bot,
  Boxes,
  Check,
  Code2,
  Database,
  FileText,
  GitCompare,
  KeyRound,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ScreenId =
  | "overview"
  | "playground"
  | "models"
  | "usage"
  | "activity"
  | "projects"
  | "api-keys"
  | "settings";

type Tone = "signal" | "execute" | "review" | "warning" | "failure" | "muted";

type TopbarAction = {
  label: string;
  icon: LucideIcon;
  tone: Tone;
};

const SIDEBAR_STORAGE_KEY = "modelgate.sidebar.collapsed";
const SIDEBAR_EXPANDED_WIDTH = 276;
const SIDEBAR_COLLAPSED_WIDTH = 72;

const tones: Record<Tone, { text: string; bg: string; border: string; dot: string }> = {
  signal: {
    text: "text-[#3f7f87]",
    bg: "bg-[#6fafb9]/12",
    border: "border-[#6fafb9]/45",
    dot: "bg-[#6fafb9]",
  },
  execute: {
    text: "text-[#5f8970]",
    bg: "bg-[#86ae95]/14",
    border: "border-[#86ae95]/45",
    dot: "bg-[#86ae95]",
  },
  review: {
    text: "text-[#766b8f]",
    bg: "bg-[#a89cbd]/16",
    border: "border-[#a89cbd]/45",
    dot: "bg-[#a89cbd]",
  },
  warning: {
    text: "text-[#927746]",
    bg: "bg-[#c9a86a]/16",
    border: "border-[#c9a86a]/45",
    dot: "bg-[#c9a86a]",
  },
  failure: {
    text: "text-[#9c5f67]",
    bg: "bg-[#c9828a]/16",
    border: "border-[#c9828a]/45",
    dot: "bg-[#c9828a]",
  },
  muted: {
    text: "text-[#667785]",
    bg: "bg-[#e9eef4]",
    border: "border-[#d7e0ea]",
    dot: "bg-[#9aa7b4]",
  },
};

const navItems: Array<{ id: ScreenId; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "playground", label: "Playground", icon: Play },
  { id: "models", label: "Models", icon: Boxes },
  { id: "usage", label: "Usage", icon: BarChart3 },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "projects", label: "Projects", icon: Bot },
  { id: "api-keys", label: "API Keys", icon: KeyRound },
  { id: "settings", label: "Settings", icon: Settings },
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
  {
    search: string;
    status: string;
    action: TopbarAction;
  }
> = {
  overview: {
    search: "Search models, runs, logs...",
    status: "Local",
    action: { label: "New Run", icon: Play, tone: "signal" },
  },
  playground: {
    search: "Search chats, prompts, templates...",
    status: "Draft",
    action: { label: "New Chat", icon: MessageSquare, tone: "execute" },
  },
  models: {
    search: "Search providers, models, capabilities...",
    status: "Registry",
    action: { label: "Compare Models", icon: GitCompare, tone: "review" },
  },
  usage: {
    search: "Search usage, costs, request IDs...",
    status: "7 days",
    action: { label: "Export Report", icon: FileText, tone: "warning" },
  },
  activity: {
    search: "Search logs, errors, request IDs...",
    status: "Live",
    action: { label: "Filter Logs", icon: SlidersHorizontal, tone: "signal" },
  },
  projects: {
    search: "Search projects, agents, patches...",
    status: "Control",
    action: { label: "New Project", icon: Bot, tone: "execute" },
  },
  "api-keys": {
    search: "Search providers and key status...",
    status: "Encrypted",
    action: { label: "Add Key", icon: KeyRound, tone: "signal" },
  },
  settings: {
    search: "Search settings, retention, exports...",
    status: "Local",
    action: { label: "Save Changes", icon: ShieldCheck, tone: "execute" },
  },
};

// ---------------------------------------------------------------------------
// API Keys page (ccswitch-style preset + custom provider catalog)
// ---------------------------------------------------------------------------

type Adapter = "openai_compatible" | "anthropic_compatible";

type PresetCategory = "international" | "domestic" | "tokenplan";

type PresetProvider = {
  id: string;
  name: string;
  category: PresetCategory;
  adapter: Adapter;
  baseUrl: string;
  defaultModels: string[];
  iconHint: string;
};

type ProviderEntry = {
  id: string;
  source: "preset" | "custom";
  presetId?: string;
  name: string;
  adapter: Adapter;
  baseUrl: string;
  modelIds: string[];
  hasKey: boolean;
  testStatus?: "ok" | "auth_failed" | "rate_limited" | null;
  testedAt?: number;
};

const PROVIDERS_STORAGE_KEY = "modelgate.ui-redesign.providers";

const PRESET_PROVIDERS: PresetProvider[] = [
  // International official APIs
  {
    id: "openai",
    name: "OpenAI",
    category: "international",
    adapter: "openai_compatible",
    baseUrl: "https://api.openai.com/v1",
    defaultModels: ["gpt-4o", "gpt-4o-mini", "gpt-4.1", "o4-mini"],
    iconHint: "OA",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    category: "international",
    adapter: "anthropic_compatible",
    baseUrl: "https://api.anthropic.com",
    defaultModels: [
      "claude-opus-4-7",
      "claude-sonnet-4-6",
      "claude-haiku-4-5-20251001",
    ],
    iconHint: "AN",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    category: "international",
    adapter: "openai_compatible",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModels: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"],
    iconHint: "GE",
  },
  {
    id: "xai",
    name: "xAI Grok",
    category: "international",
    adapter: "openai_compatible",
    baseUrl: "https://api.x.ai/v1",
    defaultModels: ["grok-4", "grok-3", "grok-3-mini"],
    iconHint: "XA",
  },
  {
    id: "mistral",
    name: "Mistral",
    category: "international",
    adapter: "openai_compatible",
    baseUrl: "https://api.mistral.ai/v1",
    defaultModels: ["mistral-large-latest", "mistral-small-latest", "codestral-latest"],
    iconHint: "MS",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    category: "international",
    adapter: "openai_compatible",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModels: ["deepseek-chat", "deepseek-reasoner"],
    iconHint: "DS",
  },
  {
    id: "together",
    name: "Together AI",
    category: "international",
    adapter: "openai_compatible",
    baseUrl: "https://api.together.xyz/v1",
    defaultModels: [
      "meta-llama/Llama-3.3-70B-Instruct-Turbo",
      "Qwen/Qwen2.5-72B-Instruct-Turbo",
    ],
    iconHint: "TG",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    category: "international",
    adapter: "openai_compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModels: [
      "openai/gpt-4o",
      "anthropic/claude-sonnet-4.5",
      "google/gemini-2.5-pro",
    ],
    iconHint: "OR",
  },
  // Domestic official APIs
  {
    id: "zhipu",
    name: "智谱 GLM",
    category: "domestic",
    adapter: "openai_compatible",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    defaultModels: ["glm-4.6", "glm-4.5", "glm-4-plus", "glm-4-flash"],
    iconHint: "GL",
  },
  {
    id: "moonshot",
    name: "月之暗面 Kimi",
    category: "domestic",
    adapter: "openai_compatible",
    baseUrl: "https://api.moonshot.cn/v1",
    defaultModels: [
      "kimi-k2-0905-preview",
      "moonshot-v1-128k",
      "moonshot-v1-32k",
    ],
    iconHint: "KM",
  },
  {
    id: "dashscope",
    name: "阿里通义千问 DashScope",
    category: "domestic",
    adapter: "openai_compatible",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    defaultModels: ["qwen3-max", "qwen3-coder-plus", "qwen-max", "qwen-plus"],
    iconHint: "QW",
  },
  {
    id: "doubao",
    name: "字节豆包/方舟",
    category: "domestic",
    adapter: "openai_compatible",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    defaultModels: ["doubao-seed-1.6", "doubao-1.5-pro-32k", "doubao-1.5-thinking-pro"],
    iconHint: "DB",
  },
  {
    id: "ernie",
    name: "百度文心",
    category: "domestic",
    adapter: "openai_compatible",
    baseUrl: "https://qianfan.baidubce.com/v2",
    defaultModels: ["ernie-4.5-turbo-128k", "ernie-x1-turbo-32k", "ernie-speed-128k"],
    iconHint: "WX",
  },
  {
    id: "yi",
    name: "零一万物 Yi",
    category: "domestic",
    adapter: "openai_compatible",
    baseUrl: "https://api.lingyiwanwu.com/v1",
    defaultModels: ["yi-lightning", "yi-large", "yi-medium-200k"],
    iconHint: "YI",
  },
  {
    id: "minimax",
    name: "MiniMax",
    category: "domestic",
    adapter: "anthropic_compatible",
    baseUrl: "https://api.minimaxi.com/anthropic",
    defaultModels: ["MiniMax-M2", "abab6.5s-chat"],
    iconHint: "MM",
  },
  {
    id: "stepfun",
    name: "阶跃星辰 Step",
    category: "domestic",
    adapter: "openai_compatible",
    baseUrl: "https://api.stepfun.com/v1",
    defaultModels: ["step-2-16k", "step-1v-32k", "step-1-flash"],
    iconHint: "ST",
  },
  // TokenPlan / 中转
  {
    id: "mimo",
    name: "小米 MiMo",
    category: "tokenplan",
    adapter: "openai_compatible",
    baseUrl: "https://token-plan-cn.xiaomimimo.com/v1",
    defaultModels: ["mimo-pro", "mimo-base"],
    iconHint: "MI",
  },
  {
    id: "volcengine_coding",
    name: "火山引擎 Coding Plan",
    category: "tokenplan",
    adapter: "anthropic_compatible",
    baseUrl: "https://ark.cn-beijing.volces.com/api/coding",
    defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1"],
    iconHint: "VC",
  },
  {
    id: "anyrouter",
    name: "AnyRouter",
    category: "tokenplan",
    adapter: "anthropic_compatible",
    baseUrl: "https://anyrouter.top",
    defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1", "claude-haiku-4-5"],
    iconHint: "AR",
  },
  {
    id: "packycode",
    name: "PackyCode",
    category: "tokenplan",
    adapter: "anthropic_compatible",
    baseUrl: "https://www.packycode.com",
    defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1"],
    iconHint: "PK",
  },
  {
    id: "ccswitch_relay",
    name: "CCSwitch Relay",
    category: "tokenplan",
    adapter: "anthropic_compatible",
    baseUrl: "https://relay.ccswitch.dev",
    defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1"],
    iconHint: "CS",
  },
];

const CATEGORY_LABEL: Record<PresetCategory, string> = {
  international: "International",
  domestic: "Domestic",
  tokenplan: "TokenPlan",
};

type FilterKey = "all" | PresetCategory | "custom";

const FILTER_OPTIONS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "international", label: "International" },
  { key: "domestic", label: "Domestic" },
  { key: "tokenplan", label: "TokenPlan" },
  { key: "custom", label: "Custom" },
];

function loadProviderEntries(): Record<string, ProviderEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PROVIDERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ProviderEntry>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveProviderEntries(value: Record<string, ProviderEntry>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROVIDERS_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // ignore quota errors — prototype only
  }
}

function makeCustomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `custom-${crypto.randomUUID()}`;
  }
  return `custom-${Math.random().toString(36).slice(2, 10)}`;
}

function entryFromPreset(preset: PresetProvider): ProviderEntry {
  return {
    id: preset.id,
    source: "preset",
    presetId: preset.id,
    name: preset.name,
    adapter: preset.adapter,
    baseUrl: preset.baseUrl,
    modelIds: [...preset.defaultModels],
    hasKey: false,
    testStatus: null,
  };
}

export function ModelGateRedesignPrototype() {
  const [active, setActive] = useState<ScreenId>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);
  const copy = screenCopy[active];
  const sidebarWidth = sidebarCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  useEffect(() => {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === "true" || saved === "false") {
      setSidebarCollapsed(saved === "true");
    } else {
      setSidebarCollapsed(window.matchMedia("(max-width: 1023px)").matches);
    }
    setSidebarReady(true);
  }, []);

  useEffect(() => {
    if (sidebarReady) {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    }
  }, [sidebarCollapsed, sidebarReady]);

  const handleSelect = (screen: ScreenId) => {
    setActive(screen);
    setMobileOpen(false);
  };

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
              onSelect={handleSelect}
              onToggle={() => setMobileOpen(false)}
            />
          </div>
        ) : null}

        <div className="hidden md:block">
          <PrototypeSidebar
            active={active}
            collapsed={sidebarCollapsed}
            onSelect={handleSelect}
            onToggle={() => setSidebarCollapsed((value) => !value)}
          />
        </div>

        <main
          className={cn(
            "relative z-[1] flex min-w-0 flex-1 flex-col px-4 pb-6 pt-20 transition-[margin-left] duration-200 md:py-7 md:pl-6 md:pr-6 lg:px-8",
            sidebarWidth === SIDEBAR_COLLAPSED_WIDTH ? "md:ml-[72px]" : "md:ml-[276px]",
          )}
        >
          <PrototypeTopbar active={active} title={copy.title} subtitle={copy.subtitle} />
          <div className="min-h-0 flex-1 overflow-y-auto pb-8 pt-7">
            <Screen active={active} />
          </div>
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
  onSelect: (screen: ScreenId) => void;
  onToggle: () => void;
}) {
  const [tooltip, setTooltip] = useState<null | { label: string; y: number }>(null);
  const showCollapsedTooltip = collapsed && !mobile;

  const handleTooltipEnter = (event: React.MouseEvent<HTMLButtonElement>, label: string) => {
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
              <button
                key={item.id}
                type="button"
                title={showCollapsedTooltip ? item.label : undefined}
                onClick={() => onSelect(item.id)}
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
              </button>
            );
          })}
        </nav>

        <div className={cn("border-t border-[#d7e0ea]", collapsed && !mobile ? "p-3" : "p-5")}>
          {collapsed && !mobile ? (
            <div className="flex flex-col items-center gap-3">
              {[
                ["OpenAI", "execute"],
                ["MiniMax", "warning"],
                ["No Key", "failure"],
                ["Local", "muted"],
              ].map(([label, tone]) => (
                <span
                  key={label}
                  title={label}
                  className={cn("h-2.5 w-2.5 rounded-full ring-4 ring-white", tones[tone as Tone].dot)}
                />
              ))}
            </div>
          ) : (
            <>
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
                Providers
              </div>
              <div className="grid grid-cols-2 gap-2">
                <StatusPill label="OpenAI" tone="execute" />
                <StatusPill label="MiniMax" tone="warning" />
                <StatusPill label="No Key" tone="failure" />
                <StatusPill label="Local" tone="muted" />
              </div>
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
}: {
  active: ScreenId;
  title: string;
  subtitle: string;
}) {
  const config = topbarConfig[active];
  const actionTone = tones[config.action.tone];
  const ActionIcon = config.action.icon;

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
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-[0_10px_30px_rgba(76,93,112,0.12)] transition hover:-translate-y-0.5",
            actionTone.bg,
            actionTone.border,
            actionTone.text,
          )}
        >
          <ActionIcon className="h-4 w-4" />
          {config.action.label}
        </button>
      </div>
    </header>
  );
}

function Screen({ active }: { active: ScreenId }) {
  switch (active) {
    case "playground":
      return <PlaygroundScreen />;
    case "models":
      return <ModelsScreen />;
    case "usage":
      return <UsageScreen />;
    case "activity":
      return <ActivityScreen />;
    case "projects":
      return <ProjectScreen />;
    case "api-keys":
      return <ApiKeysScreen />;
    case "settings":
      return <SettingsScreen />;
    default:
      return <OverviewScreen />;
  }
}

function OverviewScreen() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-4">
        <MetricCard label="Providers" value="6" sub="4 configured / 2 need keys" tone="signal" />
        <MetricCard label="Models" value="28" sub="21 enabled for chat tasks" tone="execute" />
        <MetricCard label="Total Runs" value="1.42K" sub="312 completed this week" tone="review" />
        <MetricCard label="Failure Rate" value="3.8%" sub="down 1.2% from last range" tone="warning" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
        <Surface className="p-5">
          <SectionHeader label="Capabilities" tone="signal" />
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[
              ["Chat", "Multi-turn reasoning", MessageSquare, "signal"],
              ["Coding", "Generation and debug", Code2, "execute"],
              ["Document Analysis", "Files and extraction", FileText, "muted"],
              ["Prompt Optimize", "Rewrite and refine", Sparkles, "review"],
              ["Generation", "Image/video queued", Zap, "warning"],
              ["Video Understanding", "Disabled module", Activity, "failure"],
            ].map(([title, sub, Icon, tone]) => (
              <CapabilityCard
                key={String(title)}
                title={String(title)}
                sub={String(sub)}
                icon={Icon as LucideIcon}
                tone={tone as Tone}
              />
            ))}
          </div>
        </Surface>

        <Surface className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Provider Matrix</h2>
            <Network className="h-4 w-4 text-[#6fafb9]" />
          </div>
          <div className="space-y-4">
            {[
              ["OpenAI", "Ready", "execute"],
              ["Anthropic", "Ready", "execute"],
              ["MiniMax", "Rate limit", "warning"],
              ["Seedance", "No Key", "failure"],
              ["Local", "Idle", "muted"],
            ].map(([provider, status, tone]) => (
              <div key={provider} className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">{provider}</span>
                <StatusPill label={status} tone={tone as Tone} />
              </div>
            ))}
          </div>
        </Surface>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Surface className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Telemetry trend</h2>
            <StatusPill label="Live" tone="signal" />
          </div>
          <BarMock />
        </Surface>
        <Surface className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Recent Runs</h2>
          <DataTable
            headers={["Run", "Task", "Model", "Status"]}
            rows={[
              ["run_84fa", "chat", "gpt-4.1", "completed"],
              ["run_31c2", "coding", "claude", "completed"],
              ["run_77aa", "review", "minimax", "failed"],
              ["run_90bd", "docs", "gpt-4.1", "running"],
            ]}
          />
        </Surface>
      </div>
    </div>
  );
}

function PlaygroundScreen() {
  return (
    <div className="grid min-h-[760px] gap-5 xl:grid-cols-[240px_minmax(0,1fr)]">
      <Surface className="p-4">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
            Conversations
          </span>
          <button className="rounded-lg border border-[#d7e0ea] px-2 py-1 text-xs font-semibold text-[#667785]">
            New
          </button>
        </div>
        <div className="space-y-2">
          {["API key retry flow", "Patch review copy", "Cost model notes", "Prompt tune: planner", "Video adapter check"].map(
            (item, index) => (
              <div
                key={item}
                className={cn(
                  "rounded-xl border px-3 py-3 text-sm",
                  index === 0
                    ? "border-[#6fafb9]/40 bg-[#6fafb9]/12 font-semibold"
                    : "border-[#d7e0ea] bg-[#f2f6fa]/70 text-[#667785]",
                )}
              >
                {item}
              </div>
            ),
          )}
        </div>
      </Surface>

      <Surface className="flex min-h-0 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#d7e0ea] px-5 py-4">
          {["Chat", "Coding", "Review", "Docs", "Optimize"].map((item, index) => (
            <button
              key={item}
              className={cn(
                "h-8 rounded-lg border px-4 text-xs font-semibold",
                index === 0
                  ? "border-[#6fafb9]/45 bg-[#6fafb9]/14 text-[#3f7f87]"
                  : "border-[#d7e0ea] bg-white text-[#667785]",
              )}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-[#d7e0ea] bg-[#f2f6fa]/70 px-5 py-4">
          <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#9aa7b4]">
            Model
          </span>
          <span className="text-sm font-semibold">GPT-4.1 Command</span>
          <StatusPill label="Ready" tone="execute" />
          <StatusPill label="Best match" tone="signal" />
          <button className="ml-auto rounded-lg border border-[#a89cbd]/45 bg-white px-3 py-1.5 text-xs font-semibold text-[#766b8f]">
            Details
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-5 p-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-h-[460px] flex-col gap-5">
            <div className="ml-auto max-w-[560px] rounded-[18px] border border-[#6fafb9]/35 bg-[#6fafb9]/12 px-5 py-4 text-sm leading-6">
              Summarize provider failures and suggest a safer retry UX.
            </div>
            <div className="max-w-[620px] rounded-[18px] border border-[#d7e0ea] bg-white px-5 py-4 shadow-sm">
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3f7f87]">
                GPT-4.1 Command
              </div>
              <p className="text-sm leading-6 text-[#17212b]">
                Key changes: separate auth failures from quota pressure, add provider-specific
                action buttons, and keep requestId visible in both Activity and inline errors.
              </p>
              <div className="mt-4 rounded-lg border border-[#d7e0ea] bg-[#f2f6fa] px-3 py-2 font-mono text-xs text-[#5f8970]">
                statusTone(error.type) -&gt; action route
              </div>
            </div>
            <div className="mt-auto rounded-2xl border border-[#c5d2dd] bg-white shadow-[0_12px_50px_rgba(76,93,112,0.11)]">
              <div className="min-h-28 px-5 py-4 text-sm text-[#9aa7b4]">
                Message the model...
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d7e0ea] px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  <ToolButton icon={FileText} label="Templates" tone="review" />
                  <ToolButton icon={SlidersHorizontal} label="Params" tone="signal" />
                  <ToolButton icon={GitCompare} label="Compare" tone="warning" />
                </div>
                <button className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#86ae95]/40 bg-[#86ae95]/18 px-4 text-sm font-semibold text-[#5f8970]">
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </div>
            </div>
          </div>

          <ComparePreview />
        </div>
      </Surface>
    </div>
  );
}

function ProjectScreen() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 xl:grid-cols-4">
        <MetricCard label="Status" value="Awaiting" sub="planner proposal ready" tone="warning" />
        <MetricCard label="Tokens" value="84.2K" sub="42% of budget" tone="signal" />
        <MetricCard label="Agents" value="5 / 6" sub="intake to integrator" tone="execute" />
        <MetricCard label="Round" value="2 / 3" sub="controlled auto" tone="review" />
      </div>
      <div className="grid min-h-[620px] gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Surface className="relative overflow-hidden p-5">
          <div className="mb-4 flex items-center gap-3">
            <h2 className="text-sm font-semibold">Agent Board</h2>
            <StatusPill label="Round 2" tone="review" />
          </div>
          <AgentBoardMock />
        </Surface>
        <Surface className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Agent Inspector</h2>
            <StatusPill label="running" tone="warning" />
          </div>
          <h3 className="text-xl font-bold">Frontend Worker</h3>
          <p className="mt-2 text-sm leading-6 text-[#667785]">
            Implements approved UI patch with scoped file access.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <MiniStat label="Model" value="claude-3.7" />
            <MiniStat label="Latency" value="8.4s" />
            <MiniStat label="Input" value="18.2k" />
            <MiniStat label="Output" value="4.1k" />
          </div>
          <SectionHeader label="Patch Queue" tone="execute" className="mt-7" />
          <div className="mt-4 space-y-2">
            {[
              ["apps/web/src/components/workspace/composer.tsx", "muted"],
              ["apps/web/src/components/layout/sidebar.tsx", "muted"],
              ["apps/web/src/app/globals.css", "warning"],
            ].map(([file, tone]) => (
              <div
                key={file}
                className={cn(
                  "truncate rounded-lg border px-3 py-2 font-mono text-xs",
                  tone === "warning"
                    ? "border-[#c9a86a]/45 bg-[#c9a86a]/12 text-[#927746]"
                    : "border-[#d7e0ea] bg-[#f2f6fa] text-[#667785]",
                )}
              >
                {file}
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <ActionButton label="Apply" tone="execute" />
            <ActionButton label="Reject" tone="failure" />
            <ActionButton label="Regenerate" tone="review" />
          </div>
        </Surface>
      </div>
      <Surface className="p-5">
        <h2 className="mb-4 text-sm font-semibold">Debug and Cost Analysis</h2>
        <DataTable
          headers={["Agent", "Model", "Status", "Tokens", "Cost"]}
          rows={[["Frontend", "Claude", "running", "22.3k", "$0.42"]]}
        />
      </Surface>
    </div>
  );
}

function UsageScreen() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 xl:grid-cols-5">
        <MetricCard label="Requests" value="12.8K" sub="last 7 days" tone="signal" />
        <MetricCard label="Tokens" value="8.7M" sub="input/output tracked" tone="execute" />
        <MetricCard label="Cost" value="$183" sub="estimated USD" tone="warning" />
        <MetricCard label="Success" value="96.2%" sub="491 failures" tone="review" />
        <MetricCard label="Latency" value="1.9s" sub="median response" tone="muted" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(360px,0.9fr)]">
        <Surface className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Telemetry trend</h2>
          <BarMock />
        </Surface>
        <Surface className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Provider x Model heatmap</h2>
          <Heatmap />
        </Surface>
      </div>

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Surface className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Provider Distribution</h2>
          <div className="flex items-center justify-center py-3">
            <div className="relative flex h-40 w-40 items-center justify-center rounded-full border-[18px] border-[#6fafb9]/45 bg-white shadow-[0_12px_40px_rgba(111,175,185,0.18)]">
              <div className="absolute inset-4 rounded-full border-[16px] border-[#a89cbd]/35" />
              <span className="relative text-2xl font-bold">42%</span>
            </div>
          </div>
        </Surface>
        <Surface className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Model Usage Ranking</h2>
          <DataTable
            headers={["Model", "Provider", "Req", "Tokens", "Latency"]}
            rows={[
              ["gpt-4.1", "OpenAI", "4.8K", "3.1M", "1.2s"],
              ["claude", "Anthropic", "2.9K", "2.4M", "2.0s"],
              ["minimax", "MiniMax", "1.1K", "900K", "2.7s"],
              ["seedance", "ByteDance", "420", "--", "async"],
            ]}
          />
        </Surface>
      </div>
    </div>
  );
}

function ModelsScreen() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 xl:grid-cols-3">
        <MetricCard label="Enabled Models" value="21" sub="from 6 providers" tone="signal" />
        <MetricCard label="Large Context" value="9" sub="32k tokens or above" tone="execute" />
        <MetricCard label="Compare Slots" value="3" sub="side-by-side specs" tone="review" />
      </div>
      <Surface className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Model Registry</h2>
          <ActionButton label="Compare" tone="review" />
        </div>
        <DataTable
          headers={["Model", "Provider", "Runtime", "Context", "Status"]}
          rows={[
            ["GPT-4.1 Command", "OpenAI", "chat", "128K", "Enabled"],
            ["Claude Workbench", "Anthropic", "chat", "200K", "Enabled"],
            ["MiniMax M2.7", "MiniMax", "chat", "32K", "Rate limit"],
            ["Seedance Video", "ByteDance", "generation", "--", "No key"],
          ]}
        />
      </Surface>
      <Surface className="p-5">
        <h2 className="mb-4 text-sm font-semibold">Comparison Surface</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {["GPT-4.1", "Claude", "MiniMax"].map((model, index) => (
            <div key={model} className="rounded-2xl border border-[#d7e0ea] bg-[#f2f6fa]/70 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{model}</h3>
                <StatusPill label={index === 2 ? "warn" : "ready"} tone={index === 2 ? "warning" : "execute"} />
              </div>
              <div className="mt-4 space-y-2 text-sm text-[#667785]">
                <div>Runtime: chat</div>
                <div>Inputs: text, file</div>
                <div>Outputs: text</div>
                <div>Async: No</div>
              </div>
            </div>
          ))}
        </div>
      </Surface>
    </div>
  );
}

function ActivityScreen() {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-5">
        <Surface className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[280px] flex-1 rounded-xl border border-[#d7e0ea] bg-white px-4 py-2 text-sm text-[#9aa7b4]">
              Search id / provider / model / requestId
            </div>
            <ActionButton label="All Types" tone="signal" />
            <ActionButton label="Failed" tone="failure" />
            <ActionButton label="Clear" tone="muted" />
          </div>
        </Surface>
        <Surface className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Activity Log</h2>
          <DataTable
            headers={["Time", "Type", "Provider", "Model", "Status"]}
            rows={[
              ["10:24", "run", "OpenAI", "gpt-4.1", "completed"],
              ["10:18", "request", "MiniMax", "m2.7", "failed"],
              ["09:52", "run", "Anthropic", "claude", "completed"],
              ["09:30", "request", "Seedance", "video", "no key"],
              ["09:10", "run", "OpenAI", "gpt-4.1", "completed"],
              ["08:42", "request", "Local", "llama", "queued"],
            ]}
          />
        </Surface>
      </div>

      <div className="space-y-5">
        <Surface className="border-[#c9828a]/35 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Request Log</h2>
            <StatusPill label="Auth failed" tone="failure" />
          </div>
          <div className="mt-6 space-y-5 text-sm">
            <InfoRow label="requestId" value="req_9b4812a7" />
            <InfoRow
              label="Recommended action"
              value="Open provider credentials, test the key, then rerun with preserved params."
            />
          </div>
          <div className="mt-6 flex gap-2">
            <ActionButton label="Open API Key" tone="signal" />
            <ActionButton label="Rerun" tone="execute" />
          </div>
        </Surface>

        <Surface className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Latency Window</h2>
            <StatusPill label="60 min" tone="signal" />
          </div>
          <BarMock />
          <div className="mt-4 grid grid-cols-3 gap-3">
            <MiniStat label="P50" value="412 ms" />
            <MiniStat label="P95" value="1.86 s" />
            <MiniStat label="Errors" value="3.8 %" />
          </div>
        </Surface>
      </div>
    </div>
  );
}

function ApiKeysScreen() {
  const [entries, setEntries] = useState<Record<string, ProviderEntry>>({});
  const [hydrated, setHydrated] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<
    | { mode: "preset"; preset: PresetProvider; entry: ProviderEntry }
    | { mode: "custom-new" }
    | { mode: "custom-edit"; entry: ProviderEntry }
    | null
  >(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  useEffect(() => {
    setEntries(loadProviderEntries());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveProviderEntries(entries);
  }, [entries, hydrated]);

  const customEntries = useMemo(
    () => Object.values(entries).filter((entry) => entry.source === "custom"),
    [entries],
  );

  type CardItem =
    | { kind: "preset"; preset: PresetProvider; entry: ProviderEntry }
    | { kind: "custom"; entry: ProviderEntry };

  const items: CardItem[] = useMemo(() => {
    const base: CardItem[] = PRESET_PROVIDERS.map((preset) => ({
      kind: "preset",
      preset,
      entry: entries[preset.id] ?? entryFromPreset(preset),
    }));
    const customs: CardItem[] = customEntries.map((entry) => ({ kind: "custom", entry }));
    return [...base, ...customs];
  }, [entries, customEntries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "custom" && item.kind !== "custom") return false;
      if (filter !== "all" && filter !== "custom" && item.kind === "preset") {
        if (item.preset.category !== filter) return false;
      }
      if (filter !== "all" && filter !== "custom" && item.kind === "custom") return false;
      if (!q) return true;
      const haystack = [
        item.entry.name,
        item.entry.baseUrl,
        item.entry.adapter,
        ...item.entry.modelIds,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, filter, query]);

  function handleSavePreset(preset: PresetProvider, draft: ProviderConfigDraft) {
    setEntries((current) => {
      const prev = current[preset.id];
      const next: ProviderEntry = {
        id: preset.id,
        source: "preset",
        presetId: preset.id,
        name: preset.name,
        adapter: draft.adapter,
        baseUrl: draft.baseUrl.trim(),
        modelIds: draft.modelIds,
        hasKey: draft.apiKey ? true : prev?.hasKey ?? false,
        testStatus: prev?.testStatus ?? null,
        testedAt: prev?.testedAt,
      };
      return { ...current, [preset.id]: next };
    });
  }

  function handleSaveCustom(draft: ProviderConfigDraft, existingId?: string) {
    setEntries((current) => {
      const id = existingId ?? makeCustomId();
      const prev = existingId ? current[existingId] : undefined;
      const next: ProviderEntry = {
        id,
        source: "custom",
        name: draft.name.trim() || "Custom Provider",
        adapter: draft.adapter,
        baseUrl: draft.baseUrl.trim(),
        modelIds: draft.modelIds,
        hasKey: draft.apiKey ? true : prev?.hasKey ?? false,
        testStatus: prev?.testStatus ?? null,
        testedAt: prev?.testedAt,
      };
      return { ...current, [id]: next };
    });
  }

  function handleClearKey(id: string) {
    setEntries((current) => {
      const entry = current[id];
      if (!entry) return current;
      return { ...current, [id]: { ...entry, hasKey: false, testStatus: null } };
    });
  }

  function handleDeleteCustom(id: string) {
    setEntries((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function handleTest(entry: ProviderEntry) {
    if (!entry.hasKey || !entry.baseUrl) return;
    setTestingId(entry.id);
    const outcomes: Array<NonNullable<ProviderEntry["testStatus"]>> = [
      "ok",
      "ok",
      "auth_failed",
      "rate_limited",
    ];
    const pick = outcomes[Math.floor(Math.random() * outcomes.length)];
    window.setTimeout(() => {
      setEntries((current) => {
        const existing = current[entry.id];
        if (!existing) return current;
        return {
          ...current,
          [entry.id]: { ...existing, testStatus: pick, testedAt: Date.now() },
        };
      });
      setTestingId((id) => (id === entry.id ? null : id));
    }, 600);
  }

  return (
    <div className="space-y-5">
      <Surface className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[260px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa7b4]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search providers, base URLs, model ids…"
              className="h-10 w-full rounded-xl border border-[#d7e0ea] bg-white pl-9 pr-3 text-sm text-[#17212b] placeholder:text-[#9aa7b4] focus:border-[#6fafb9]/55 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setEditing({ mode: "custom-new" })}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#6fafb9]/45 bg-[#6fafb9]/12 px-4 text-sm font-semibold text-[#3f7f87] shadow-[0_10px_30px_rgba(76,93,112,0.12)] transition hover:-translate-y-0.5"
          >
            <Plus className="h-4 w-4" />
            Add Custom Provider
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setFilter(option.key)}
              className={cn(
                "inline-flex h-8 items-center rounded-full border px-3 text-xs font-semibold transition",
                filter === option.key
                  ? "border-[#6fafb9]/55 bg-[#6fafb9]/15 text-[#3f7f87]"
                  : "border-[#d7e0ea] bg-white text-[#667785] hover:border-[#6fafb9]/35 hover:text-[#3f7f87]",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Surface>

      {filtered.length === 0 ? (
        <Surface className="p-10 text-center text-sm text-[#667785]">
          No providers match your search. Try clearing filters or adding a custom provider.
        </Surface>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            if (item.kind === "preset") {
              return (
                <ProviderCard
                  key={`preset-${item.preset.id}`}
                  entry={item.entry}
                  presetCategory={item.preset.category}
                  iconHint={item.preset.iconHint}
                  testing={testingId === item.entry.id}
                  onConfigure={() =>
                    setEditing({
                      mode: "preset",
                      preset: item.preset,
                      entry: item.entry,
                    })
                  }
                  onTest={() => handleTest(item.entry)}
                  onClearKey={() => handleClearKey(item.entry.id)}
                />
              );
            }
            return (
              <ProviderCard
                key={`custom-${item.entry.id}`}
                entry={item.entry}
                presetCategory={null}
                iconHint={item.entry.name.slice(0, 2).toUpperCase()}
                testing={testingId === item.entry.id}
                onConfigure={() =>
                  setEditing({ mode: "custom-edit", entry: item.entry })
                }
                onTest={() => handleTest(item.entry)}
                onClearKey={() => handleClearKey(item.entry.id)}
                onDelete={() => handleDeleteCustom(item.entry.id)}
              />
            );
          })}
        </div>
      )}

      <ProviderConfigSheet
        editing={editing}
        onClose={() => setEditing(null)}
        onSavePreset={(preset, draft) => {
          handleSavePreset(preset, draft);
          setEditing(null);
        }}
        onSaveCustom={(draft, id) => {
          handleSaveCustom(draft, id);
          setEditing(null);
        }}
      />
    </div>
  );
}

type ProviderCardProps = {
  entry: ProviderEntry;
  presetCategory: PresetCategory | null;
  iconHint: string;
  testing: boolean;
  onConfigure: () => void;
  onTest: () => void;
  onClearKey: () => void;
  onDelete?: () => void;
};

function ProviderCard({
  entry,
  presetCategory,
  iconHint,
  testing,
  onConfigure,
  onTest,
  onClearKey,
  onDelete,
}: ProviderCardProps) {
  const statusTone: Tone = entry.hasKey ? "execute" : "warning";
  const statusLabel = entry.hasKey ? "Configured" : "No key";
  const visibleModels = entry.modelIds.slice(0, 4);
  const extraCount = Math.max(0, entry.modelIds.length - visibleModels.length);
  const categoryLabel =
    presetCategory != null ? CATEGORY_LABEL[presetCategory] : "Custom";

  return (
    <Surface
      className={cn(
        "flex flex-col gap-4 p-5",
        !entry.hasKey && "ring-1 ring-[#c9a86a]/35",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d7e0ea] bg-[#f2f6fa] text-xs font-bold text-[#3f7f87]">
            {iconHint}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{entry.name}</div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
              {categoryLabel} ·{" "}
              {entry.adapter === "openai_compatible" ? "OpenAI compat" : "Anthropic compat"}
            </div>
          </div>
        </div>
        <StatusPill label={statusLabel} tone={statusTone} />
      </div>

      <div
        className="truncate rounded-lg border border-[#d7e0ea] bg-[#f2f6fa]/70 px-3 py-2 font-mono text-xs text-[#667785]"
        title={entry.baseUrl}
      >
        {entry.baseUrl || "No base URL"}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {visibleModels.length === 0 ? (
          <span className="text-xs text-[#9aa7b4]">No models configured</span>
        ) : (
          visibleModels.map((modelId) => (
            <span
              key={modelId}
              className="inline-flex h-6 items-center rounded-full border border-[#d7e0ea] bg-white px-2 font-mono text-[10px] text-[#667785]"
            >
              {modelId}
            </span>
          ))
        )}
        {extraCount > 0 ? (
          <span className="inline-flex h-6 items-center rounded-full border border-[#d7e0ea] bg-[#f2f6fa] px-2 text-[10px] font-semibold text-[#667785]">
            +{extraCount} more
          </span>
        ) : null}
      </div>

      {entry.testStatus ? (
        <div className="text-xs">
          <StatusPill
            label={
              entry.testStatus === "ok"
                ? "Connected"
                : entry.testStatus === "rate_limited"
                  ? "Rate limited"
                  : "Auth failed"
            }
            tone={
              entry.testStatus === "ok"
                ? "execute"
                : entry.testStatus === "rate_limited"
                  ? "warning"
                  : "failure"
            }
          />
          {entry.testedAt ? (
            <span className="ml-2 text-[10px] text-[#9aa7b4]">
              {new Date(entry.testedAt).toLocaleTimeString()}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onConfigure}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#6fafb9]/45 bg-[#6fafb9]/12 px-3 text-xs font-semibold text-[#3f7f87]"
        >
          <KeyRound className="h-3.5 w-3.5" />
          {entry.hasKey ? "Edit" : "Configure"}
        </button>
        <button
          type="button"
          disabled={!entry.hasKey || testing}
          onClick={onTest}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#86ae95]/40 bg-[#86ae95]/14 px-3 text-xs font-semibold text-[#5f8970] disabled:cursor-not-allowed disabled:border-[#d7e0ea] disabled:bg-[#f2f6fa] disabled:text-[#9aa7b4]"
          title={entry.hasKey ? "Probe with a mock connection check" : "Configure a key first"}
        >
          <Zap className="h-3.5 w-3.5" />
          {testing ? "Testing…" : "Test"}
        </button>
        {entry.hasKey ? (
          <button
            type="button"
            onClick={onClearKey}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d7e0ea] bg-white px-2.5 text-xs font-semibold text-[#667785]"
            title="Forget the local key (mock)"
          >
            <X className="h-3.5 w-3.5" />
            Clear key
          </button>
        ) : null}
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#c9828a]/35 bg-[#c9828a]/12 text-[#9c5f67]"
            title="Delete custom provider"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </Surface>
  );
}

type ProviderConfigDraft = {
  name: string;
  adapter: Adapter;
  baseUrl: string;
  apiKey: string;
  modelIds: string[];
};

type ProviderConfigSheetProps = {
  editing:
    | { mode: "preset"; preset: PresetProvider; entry: ProviderEntry }
    | { mode: "custom-new" }
    | { mode: "custom-edit"; entry: ProviderEntry }
    | null;
  onClose: () => void;
  onSavePreset: (preset: PresetProvider, draft: ProviderConfigDraft) => void;
  onSaveCustom: (draft: ProviderConfigDraft, id?: string) => void;
};

function ProviderConfigSheet({
  editing,
  onClose,
  onSavePreset,
  onSaveCustom,
}: ProviderConfigSheetProps) {
  const open = editing != null;

  const initialDraft: ProviderConfigDraft = useMemo(() => {
    if (!editing) {
      return {
        name: "",
        adapter: "openai_compatible",
        baseUrl: "",
        apiKey: "",
        modelIds: [],
      };
    }
    if (editing.mode === "preset") {
      return {
        name: editing.entry.name,
        adapter: editing.entry.adapter,
        baseUrl: editing.entry.baseUrl,
        apiKey: "",
        modelIds: [...editing.entry.modelIds],
      };
    }
    if (editing.mode === "custom-edit") {
      return {
        name: editing.entry.name,
        adapter: editing.entry.adapter,
        baseUrl: editing.entry.baseUrl,
        apiKey: "",
        modelIds: [...editing.entry.modelIds],
      };
    }
    return {
      name: "",
      adapter: "openai_compatible",
      baseUrl: "",
      apiKey: "",
      modelIds: [],
    };
  }, [editing]);

  const [draft, setDraft] = useState<ProviderConfigDraft>(initialDraft);
  const [modelInput, setModelInput] = useState("");

  useEffect(() => {
    setDraft(initialDraft);
    setModelInput("");
  }, [initialDraft]);

  const isPreset = editing?.mode === "preset";
  const existingHasKey =
    editing?.mode === "preset"
      ? editing.entry.hasKey
      : editing?.mode === "custom-edit"
        ? editing.entry.hasKey
        : false;

  function commitModel(raw: string) {
    const trimmed = raw.trim().replace(/,$/, "");
    if (!trimmed) return;
    setDraft((current) =>
      current.modelIds.includes(trimmed)
        ? current
        : { ...current, modelIds: [...current.modelIds, trimmed] },
    );
    setModelInput("");
  }

  function removeModel(modelId: string) {
    setDraft((current) => ({
      ...current,
      modelIds: current.modelIds.filter((id) => id !== modelId),
    }));
  }

  function handleModelKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commitModel(modelInput);
    } else if (event.key === "Backspace" && !modelInput && draft.modelIds.length > 0) {
      removeModel(draft.modelIds[draft.modelIds.length - 1]);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    if (modelInput.trim()) commitModel(modelInput);
    if (editing.mode === "preset") {
      onSavePreset(editing.preset, draft);
    } else if (editing.mode === "custom-edit") {
      onSaveCustom(draft, editing.entry.id);
    } else {
      onSaveCustom(draft);
    }
  }

  return (
    <Sheet open={open} onOpenChange={(value) => (!value ? onClose() : undefined)}>
      <SheetContent
        side="right"
        className="flex h-full w-full flex-col gap-0 overflow-y-auto sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>
            {editing?.mode === "custom-new"
              ? "Add Custom Provider"
              : `Configure ${draft.name || "Provider"}`}
          </SheetTitle>
          <SheetDescription>
            {isPreset
              ? "Adjust the request endpoint, paste an API key, or add the model IDs you want to route through this provider."
              : "Define a fully custom provider: request endpoint, API key, and the model IDs to expose."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-1 flex-col gap-5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#667785]">
              Display Name
            </label>
            <Input
              value={draft.name}
              onChange={(event) =>
                setDraft((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="e.g. My Internal Gateway"
              disabled={isPreset}
              required={!isPreset}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#667785]">
              Adapter / Protocol
            </label>
            <Select
              value={draft.adapter}
              onValueChange={(value) =>
                setDraft((current) => ({ ...current, adapter: value as Adapter }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="openai_compatible">OpenAI compatible</SelectItem>
                <SelectItem value="anthropic_compatible">Anthropic compatible</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#667785]">
              Base URL
            </label>
            <Input
              value={draft.baseUrl}
              onChange={(event) =>
                setDraft((current) => ({ ...current, baseUrl: event.target.value }))
              }
              placeholder="https://api.example.com/v1"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#667785]">
              API Key
            </label>
            <Input
              type="password"
              value={draft.apiKey}
              onChange={(event) =>
                setDraft((current) => ({ ...current, apiKey: event.target.value }))
              }
              placeholder={existingHasKey ? "•••••••• (leave blank to keep)" : "sk-..."}
              autoComplete="off"
            />
            <p className="text-[10px] text-[#9aa7b4]">
              Prototype only — the key is not transmitted or persisted in plain text.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#667785]">
              Model IDs
            </label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5">
              {draft.modelIds.map((modelId) => (
                <span
                  key={modelId}
                  className="inline-flex h-6 items-center gap-1 rounded-full border border-[#d7e0ea] bg-[#f2f6fa] px-2 font-mono text-[10px] text-[#3f7f87]"
                >
                  {modelId}
                  <button
                    type="button"
                    onClick={() => removeModel(modelId)}
                    className="rounded-full text-[#9aa7b4] hover:text-[#9c5f67]"
                    aria-label={`Remove ${modelId}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                value={modelInput}
                onChange={(event) => setModelInput(event.target.value)}
                onKeyDown={handleModelKeyDown}
                onBlur={() => commitModel(modelInput)}
                placeholder={
                  draft.modelIds.length === 0 ? "gpt-4o, claude-sonnet-4-5…" : "Add model"
                }
                className="h-7 min-w-[140px] flex-1 bg-transparent text-sm text-[#17212b] placeholder:text-[#9aa7b4] focus:outline-none"
              />
            </div>
            <p className="text-[10px] text-[#9aa7b4]">
              Press Enter or comma to add. These are the IDs sent in `model` field of the upstream request.
            </p>
          </div>

          <SheetFooter className="mt-auto flex flex-row items-center justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-lg border border-[#d7e0ea] bg-white px-3 text-xs font-semibold text-[#667785]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6fafb9]/45 bg-[#6fafb9]/14 px-3 text-xs font-semibold text-[#3f7f87]"
            >
              <Check className="h-3.5 w-3.5" />
              Save provider
            </button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function SettingsScreen() {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Surface className="p-6">
        <div className="mb-4 flex items-center gap-3">
          <KeyRound className="h-5 w-5 text-[#6fafb9]" />
          <h2 className="text-base font-semibold">Provider API Keys</h2>
        </div>
        <p className="text-sm leading-6 text-[#667785]">
          Provider API key management stays in its own operational page. This keeps settings focused
          on workspace governance and keeps credential troubleshooting close to Activity.
        </p>
        <ActionButton label="Open API Keys" tone="signal" className="mt-5" />
      </Surface>
      <Surface className="p-6">
        <div className="mb-4 flex items-center gap-3">
          <Database className="h-5 w-5 text-[#a89cbd]" />
          <h2 className="text-base font-semibold">Privacy & Data</h2>
        </div>
        <p className="text-sm leading-6 text-[#667785]">
          Export masked logs or delete local data older than a selected threshold. API keys remain
          preserved and are never exported in plaintext.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ActionButton label="Export Data" tone="signal" />
          <ActionButton label="Delete Local Data" tone="failure" />
        </div>
      </Surface>
    </div>
  );
}

function Surface({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[18px] border border-[#d7e0ea] bg-white/88 shadow-[0_18px_60px_rgba(76,93,112,0.11)] backdrop-blur",
        className,
      )}
    >
      {children}
    </section>
  );
}

function StatusPill({ label, tone = "signal" }: { label: string; tone?: Tone }) {
  const t = tones[tone];
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-2 whitespace-nowrap rounded-full border px-3 text-[11px] font-semibold",
        t.bg,
        t.border,
        t.text,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} />
      {label}
    </span>
  );
}

function RuntimeBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex h-8 items-center gap-2 rounded-full border border-[#d7e0ea] bg-white/60 px-3 text-[11px] font-semibold text-[#667785]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#86ae95]" />
      {label}
    </span>
  );
}

function MetricCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: Tone;
}) {
  const t = tones[tone];
  return (
    <Surface className="p-5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#667785]">
        {label}
      </div>
      <div className="mt-3 text-3xl font-bold tracking-tight">{value}</div>
      <div className="mt-2 text-xs text-[#667785]">{sub}</div>
      <div className={cn("mt-4 h-0.5 w-full rounded-full", t.dot)} />
    </Surface>
  );
}

function CapabilityCard({
  title,
  sub,
  icon: Icon,
  tone,
}: {
  title: string;
  sub: string;
  icon: LucideIcon;
  tone: Tone;
}) {
  const t = tones[tone];
  return (
    <div className={cn("rounded-2xl border bg-[#f2f6fa]/70 p-4", t.border)}>
      <div className="flex items-center gap-3">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl border", t.bg, t.border)}>
          <Icon className={cn("h-4 w-4", t.text)} />
        </div>
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="mt-1 text-xs text-[#667785]">{sub}</div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({
  label,
  tone,
  className,
}: {
  label: string;
  tone: Tone;
  className?: string;
}) {
  const t = tones[tone];
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className={cn("h-0.5 w-7 rounded-full", t.dot)} />
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#667785]">
        {label}
      </span>
    </div>
  );
}

function BarMock() {
  const values = [60, 88, 45, 132, 98, 150, 122, 174, 142, 186, 168, 210];
  return (
    <div className="flex h-64 items-end gap-4 rounded-2xl border border-[#d7e0ea] bg-[#f2f6fa]/70 px-6 py-5">
      {values.map((value, index) => (
        <div
          key={`${value}-${index}`}
          className={cn(
            "w-full rounded-t-lg",
            index % 3 === 0 ? "bg-[#6fafb9]/70" : "bg-[#8ba3c7]/55",
          )}
          style={{ height: `${Math.max(18, value * 0.8)}px` }}
        />
      ))}
    </div>
  );
}

function Heatmap() {
  const providers = ["OpenAI", "Anthropic", "MiniMax", "Seedance", "Local"];
  const models = ["4.1", "Sonnet", "M2.7", "Video", "Vision", "Embed", "Lite", "Code"];
  return (
    <div className="overflow-hidden rounded-2xl border border-[#d7e0ea] bg-[#f2f6fa]/70 p-4">
      <div
        className="grid min-w-0 gap-1.5 text-xs"
        style={{ gridTemplateColumns: `72px repeat(${models.length}, minmax(0, 1fr))` }}
      >
        <div />
        {models.map((model) => (
          <div key={model} className="truncate text-center font-mono text-[10px] text-[#9aa7b4]">
            {model}
          </div>
        ))}
        {providers.map((provider, row) => (
          <div key={provider} className="contents">
            <div className="truncate py-1.5 text-xs font-semibold text-[#667785]">{provider}</div>
            {models.map((model, col) => {
              const opacity = 0.16 + (((row + col) % 5) + 1) * 0.1;
              return (
                <div
                  key={`${provider}-${model}`}
                  className="min-w-0 aspect-square rounded-md border border-white/70 bg-[#6fafb9]"
                  style={{ opacity }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#d7e0ea] bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-[#f2f6fa] text-[10px] uppercase tracking-[0.12em] text-[#9aa7b4]">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-4 py-3 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#d7e0ea]">
          {rows.map((row) => (
            <tr key={row.join("-")} className="odd:bg-white even:bg-[#f7f9fc]">
              {row.map((cell, index) => (
                <td
                  key={`${cell}-${index}`}
                  className={cn(
                    "px-4 py-3 text-xs",
                    index === 0 ? "font-semibold text-[#17212b]" : "text-[#667785]",
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ComparePreview() {
  return (
    <div className="rounded-[18px] border border-[#a89cbd]/40 bg-[#f7f9fc] p-5 shadow-[0_16px_50px_rgba(84,75,110,0.13)]">
      <div className="mb-5">
        <h2 className="text-sm font-semibold">Compare Run</h2>
        <p className="mt-1 text-xs text-[#667785]">3 models - shared prompt and params</p>
      </div>
      <div className="space-y-3">
        {[
          ["GPT-4.1", "OK", "signal"],
          ["Claude", "OK", "execute"],
          ["MiniMax", "Running", "warning"],
        ].map(([model, status, tone]) => (
          <div key={model} className="rounded-xl border border-[#d7e0ea] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{model}</span>
              <StatusPill label={status} tone={tone as Tone} />
            </div>
            <div className="mt-3 h-16 rounded-lg bg-[#f2f6fa]" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AgentBoardMock() {
  const agents = [
    ["Intake", "50%", "4%", "signal"],
    ["Planner", "50%", "22%", "review"],
    ["Backend", "26%", "46%", "execute"],
    ["Frontend", "50%", "46%", "execute"],
    ["Test", "74%", "46%", "warning"],
    ["Supervisor", "50%", "68%", "review"],
    ["Integrator", "50%", "88%", "signal"],
  ] as const;
  return (
    <div className="relative h-[540px] rounded-2xl border border-[#d7e0ea] bg-[#f2f6fa]/70">
      <div className="absolute inset-0 bg-[linear-gradient(#d7e0ea_1px,transparent_1px),linear-gradient(90deg,#d7e0ea_1px,transparent_1px)] bg-[size:48px_48px] opacity-35" />
      <div className="absolute left-1/2 top-[11%] h-[73%] w-0.5 -translate-x-1/2 bg-[#6fafb9]/35" />
      <div className="absolute left-[26%] top-[41%] h-0.5 w-[48%] bg-[#6fafb9]/35" />
      {agents.map(([label, left, top, tone]) => (
        <div
          key={label}
          className={cn(
            "absolute flex h-[62px] w-[150px] -translate-x-1/2 -translate-y-1/2 items-center justify-between rounded-2xl border bg-white px-4 shadow-sm",
            tones[tone].border,
          )}
          style={{ left, top }}
        >
          <span className="text-sm font-semibold">{label}</span>
          <span className={cn("h-2 w-2 rounded-full", tones[tone].dot)} />
        </div>
      ))}
    </div>
  );
}

function ToolButton({ icon: Icon, label, tone }: { icon: LucideIcon; label: string; tone: Tone }) {
  return (
    <button
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-xl border bg-white px-3 text-xs font-semibold",
        tones[tone].border,
        tones[tone].text,
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function ActionButton({
  label,
  tone,
  className,
}: {
  label: string;
  tone: Tone;
  className?: string;
}) {
  const t = tones[tone];
  return (
    <button
      className={cn(
        "inline-flex h-9 items-center rounded-xl border px-4 text-xs font-semibold",
        t.bg,
        t.border,
        t.text,
        className,
      )}
    >
      {label}
    </button>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#d7e0ea] bg-[#f2f6fa] p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
        {label}
      </div>
      <div className="mt-2 truncate font-mono text-xs font-semibold">{value}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
        {label}
      </div>
      <div className="mt-2 text-sm leading-6 text-[#17212b]">{value}</div>
    </div>
  );
}
