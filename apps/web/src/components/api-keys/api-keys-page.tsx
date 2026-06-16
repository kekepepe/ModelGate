"use client";

import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound, Plus, Search, Trash2, X, Zap } from "lucide-react";

import {
  ApiError,
  deleteData,
  getData,
  postData,
  putData,
  providerApi,
  type CreateCustomModelInput,
  type CreateProviderBody,
  type UpdateProviderBody,
} from "@/lib/api";
import type { ModelInfo, Provider } from "@/types/model";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusPill, Surface, type Tone } from "@/components/shell/surface";

// ── Preset picker (static seed of well-known providers) ─────────────────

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

const PRESET_PROVIDERS: PresetProvider[] = [
  // International
  { id: "openai", name: "OpenAI", category: "international", adapter: "openai_compatible", baseUrl: "https://api.openai.com/v1", defaultModels: ["gpt-4o", "gpt-4o-mini", "gpt-4.1", "o4-mini"], iconHint: "OA" },
  { id: "anthropic", name: "Anthropic", category: "international", adapter: "anthropic_compatible", baseUrl: "https://api.anthropic.com", defaultModels: ["claude-opus-4-7", "claude-sonnet-4-6", "claude-haiku-4-5-20251001"], iconHint: "AN" },
  { id: "gemini", name: "Google Gemini", category: "international", adapter: "openai_compatible", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", defaultModels: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"], iconHint: "GE" },
  { id: "xai", name: "xAI Grok", category: "international", adapter: "openai_compatible", baseUrl: "https://api.x.ai/v1", defaultModels: ["grok-4", "grok-3", "grok-3-mini"], iconHint: "XA" },
  { id: "mistral", name: "Mistral", category: "international", adapter: "openai_compatible", baseUrl: "https://api.mistral.ai/v1", defaultModels: ["mistral-large-latest", "mistral-small-latest", "codestral-latest"], iconHint: "MS" },
  { id: "deepseek", name: "DeepSeek", category: "international", adapter: "openai_compatible", baseUrl: "https://api.deepseek.com/v1", defaultModels: ["deepseek-chat", "deepseek-reasoner"], iconHint: "DS" },
  { id: "together", name: "Together AI", category: "international", adapter: "openai_compatible", baseUrl: "https://api.together.xyz/v1", defaultModels: ["meta-llama/Llama-3.3-70B-Instruct-Turbo", "Qwen/Qwen2.5-72B-Instruct-Turbo"], iconHint: "TG" },
  { id: "openrouter", name: "OpenRouter", category: "international", adapter: "openai_compatible", baseUrl: "https://openrouter.ai/api/v1", defaultModels: ["openai/gpt-4o", "anthropic/claude-sonnet-4.5", "google/gemini-2.5-pro"], iconHint: "OR" },
  // Domestic
  { id: "zhipu", name: "智谱 GLM", category: "domestic", adapter: "openai_compatible", baseUrl: "https://open.bigmodel.cn/api/paas/v4", defaultModels: ["glm-4.6", "glm-4.5", "glm-4-plus", "glm-4-flash"], iconHint: "GL" },
  { id: "moonshot", name: "月之暗面 Kimi", category: "domestic", adapter: "openai_compatible", baseUrl: "https://api.moonshot.cn/v1", defaultModels: ["kimi-k2-0905-preview", "moonshot-v1-128k", "moonshot-v1-32k"], iconHint: "KM" },
  { id: "dashscope", name: "阿里通义千问 DashScope", category: "domestic", adapter: "openai_compatible", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", defaultModels: ["qwen3-max", "qwen3-coder-plus", "qwen-max", "qwen-plus"], iconHint: "QW" },
  { id: "doubao", name: "字节豆包/方舟", category: "domestic", adapter: "openai_compatible", baseUrl: "https://ark.cn-beijing.volces.com/api/v3", defaultModels: ["doubao-seed-1.6", "doubao-1.5-pro-32k", "doubao-1.5-thinking-pro"], iconHint: "DB" },
  { id: "ernie", name: "百度文心", category: "domestic", adapter: "openai_compatible", baseUrl: "https://qianfan.baidubce.com/v2", defaultModels: ["ernie-4.5-turbo-128k", "ernie-x1-turbo-32k", "ernie-speed-128k"], iconHint: "WX" },
  { id: "yi", name: "零一万物 Yi", category: "domestic", adapter: "openai_compatible", baseUrl: "https://api.lingyiwanwu.com/v1", defaultModels: ["yi-lightning", "yi-large", "yi-medium-200k"], iconHint: "YI" },
  { id: "minimax", name: "MiniMax", category: "domestic", adapter: "anthropic_compatible", baseUrl: "https://api.minimaxi.com/anthropic", defaultModels: ["MiniMax-M2", "abab6.5s-chat"], iconHint: "MM" },
  { id: "stepfun", name: "阶跃星辰 Step", category: "domestic", adapter: "openai_compatible", baseUrl: "https://api.stepfun.com/v1", defaultModels: ["step-2-16k", "step-1v-32k", "step-1-flash"], iconHint: "ST" },
  // TokenPlan / relay
  { id: "mimo", name: "小米 MiMo", category: "tokenplan", adapter: "openai_compatible", baseUrl: "https://token-plan-cn.xiaomimimo.com/v1", defaultModels: ["mimo-pro", "mimo-base"], iconHint: "MI" },
  { id: "volcengine_coding", name: "火山引擎 Coding Plan", category: "tokenplan", adapter: "anthropic_compatible", baseUrl: "https://ark.cn-beijing.volces.com/api/coding", defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1"], iconHint: "VC" },
  { id: "anyrouter", name: "AnyRouter", category: "tokenplan", adapter: "anthropic_compatible", baseUrl: "https://anyrouter.top", defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1", "claude-haiku-4-5"], iconHint: "AR" },
  { id: "packycode", name: "PackyCode", category: "tokenplan", adapter: "anthropic_compatible", baseUrl: "https://www.packycode.com", defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1"], iconHint: "PK" },
  { id: "ccswitch_relay", name: "CCSwitch Relay", category: "tokenplan", adapter: "anthropic_compatible", baseUrl: "https://relay.ccswitch.dev", defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1"], iconHint: "CS" },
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

// ── Test status display (mirrors `test_status` enum from providers.test) ─

type TestStatus =
  | "ok"
  | "missing_key"
  | "auth_failed"
  | "rate_limited"
  | "timeout"
  | "unreachable"
  | "forbidden"
  | "bad_request"
  | "server_error"
  | "request_error"
  | "no_chat_model"
  | "config_error"
  | "error";

interface ProviderTestResult {
  providerId: string;
  status: TestStatus;
  errorType?: string;
  message?: string;
  modelId?: string;
  testedAt: number;
}

const TEST_STATUS_TONE: Record<TestStatus, Tone> = {
  ok: "execute",
  missing_key: "warning",
  no_chat_model: "warning",
  config_error: "warning",
  auth_failed: "failure",
  rate_limited: "warning",
  timeout: "failure",
  unreachable: "failure",
  forbidden: "failure",
  bad_request: "failure",
  server_error: "failure",
  request_error: "failure",
  error: "failure",
};

const TEST_STATUS_LABEL: Record<TestStatus, string> = {
  ok: "Connected",
  missing_key: "No key",
  no_chat_model: "No chat model",
  config_error: "Config error",
  auth_failed: "Auth failed",
  rate_limited: "Rate limited",
  timeout: "Timeout",
  unreachable: "Unreachable",
  forbidden: "Forbidden",
  bad_request: "Bad request",
  server_error: "Server error",
  request_error: "Request error",
  error: "Error",
};

const TEST_CACHE_KEY = "modelgate:provider-test-results";

function loadTestCache(): Record<string, ProviderTestResult> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(TEST_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ProviderTestResult>;
  } catch {
    return {};
  }
}

function saveTestCache(value: Record<string, ProviderTestResult>) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(TEST_CACHE_KEY, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

// ── Drawer state shapes ─────────────────────────────────────────────────

type ProviderDraft = {
  name: string;
  adapter: Adapter;
  baseUrl: string;
  apiKey: string;
  modelIds: string[];
};

type DrawerState =
  | { kind: "preset"; preset: PresetProvider }
  | { kind: "custom-new" }
  | { kind: "edit"; provider: Provider; existingKey: boolean }
  | { kind: "key-only"; provider: Provider; existingKey: boolean };

type AddModelsState = { provider: Provider };

// ── API keys page ───────────────────────────────────────────────────────

export function ApiKeysPage() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const highlightProvider = searchParams.get("provider");
  const highlightRef = useRef<HTMLElement | null>(null);

  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [addModels, setAddModels] = useState<AddModelsState | null>(null);
  const [testResults, setTestResults] = useState<Record<string, ProviderTestResult>>({});
  const [testingId, setTestingId] = useState<string | null>(null);

  useEffect(() => {
    setTestResults(loadTestCache());
  }, []);

  const providersQuery = useQuery({
    queryKey: ["providers"],
    queryFn: () => getData<Provider[]>("/providers"),
  });
  const modelsQuery = useQuery({
    queryKey: ["models"],
    queryFn: () => getData<ModelInfo[]>("/models"),
  });

  const providers = useMemo(() => providersQuery.data ?? [], [providersQuery.data]);
  const models = useMemo(() => modelsQuery.data ?? [], [modelsQuery.data]);

  useEffect(() => {
    if (!highlightProvider || !providers.length) return;
    if (!highlightRef.current) return;
    highlightRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightProvider, providers.length]);

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["providers"] });
    queryClient.invalidateQueries({ queryKey: ["models"] });
    queryClient.invalidateQueries({ queryKey: ["model-recommendations"] });
  }

  const saveKeyMutation = useMutation({
    mutationFn: ({ providerId, apiKey }: { providerId: string; apiKey: string }) =>
      putData<Provider>(`/providers/${providerId}/key`, { apiKey }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["providers"] }),
  });

  const clearKeyMutation = useMutation({
    mutationFn: (providerId: string) =>
      deleteData<Provider>(`/providers/${providerId}/key`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["providers"] }),
  });

  const createProviderMutation = useMutation({
    mutationFn: (body: CreateProviderBody) => providerApi.create(body),
    onSuccess: () => invalidateAll(),
  });

  const updateProviderMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateProviderBody }) =>
      providerApi.update(id, body),
    onSuccess: () => invalidateAll(),
  });

  const deleteProviderMutation = useMutation({
    mutationFn: (id: string) => providerApi.delete(id),
    onSuccess: () => invalidateAll(),
  });

  const addModelsMutation = useMutation({
    mutationFn: ({ id, models }: { id: string; models: CreateCustomModelInput[] }) =>
      providerApi.createModels(id, models),
    onSuccess: () => invalidateAll(),
  });

  async function handleTest(provider: Provider) {
    if (!provider.configured) return;
    setTestingId(provider.id);
    try {
      const result = await postData<ProviderTestResult>(`/providers/${provider.id}/test`, {});
      const enriched: ProviderTestResult = { ...result, testedAt: Date.now() };
      setTestResults((current) => {
        const next = { ...current, [provider.id]: enriched };
        saveTestCache(next);
        return next;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Test failed";
      const fallback: ProviderTestResult = {
        providerId: provider.id,
        status: "error",
        errorType: error instanceof ApiError ? error.type : "NetworkError",
        message,
        testedAt: Date.now(),
      };
      setTestResults((current) => {
        const next = { ...current, [provider.id]: fallback };
        saveTestCache(next);
        return next;
      });
    } finally {
      setTestingId(null);
    }
  }

  // Build a flat list of provider cards. User providers come after presets to
  // keep the grid stable; search + filter apply on top.
  type CardEntry =
    | { kind: "preset"; provider: PresetProvider; seeded: boolean }
    | { kind: "custom"; provider: Provider };

  const items: CardEntry[] = useMemo(() => {
    const presets: CardEntry[] = PRESET_PROVIDERS.map((preset) => ({
      kind: "preset",
      provider: preset,
      // Mark a preset as "seeded" if a real provider with matching id exists.
      seeded: providers.some((p) => p.id === preset.id),
    }));
    const customs: CardEntry[] = providers
      .filter((p) => p.source === "user")
      .map((p) => ({ kind: "custom", provider: p }));
    return [...presets, ...customs];
  }, [providers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "custom" && item.kind !== "custom") return false;
      if (filter !== "all" && filter !== "custom" && item.kind === "preset") {
        if (item.provider.category !== filter) return false;
      }
      if (filter !== "all" && filter !== "custom" && item.kind === "custom") return false;
      if (!q) return true;
      const haystack =
        item.kind === "preset"
          ? [item.provider.name, item.provider.baseUrl, ...item.provider.defaultModels].join(" ").toLowerCase()
          : [item.provider.name, item.provider.baseUrl ?? "", item.provider.id].join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [items, filter, query]);

  // For each provider id, find the matching real Provider row (if any) to
  // attach configured / modelCount / source. Preset cards show seed badge +
  // configured state via this lookup.
  function resolveProviderState(id: string): { real: Provider | null; modelCount: number } {
    const real = providers.find((p) => p.id === id) ?? null;
    const modelCount = models.filter((m) => m.provider === id).length;
    return { real, modelCount };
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
            onClick={() => setDrawer({ kind: "custom-new" })}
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
              className={
                "inline-flex h-8 items-center rounded-full border px-3 text-xs font-semibold transition " +
                (filter === option.key
                  ? "border-[#6fafb9]/55 bg-[#6fafb9]/15 text-[#3f7f87]"
                  : "border-[#d7e0ea] bg-white text-[#667785] hover:border-[#6fafb9]/35 hover:text-[#3f7f87]")
              }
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
            const isPreset = item.kind === "preset";
            const preset = isPreset ? item.provider : null;
            const realProvider = isPreset ? resolveProviderState(preset!.id).real : item.provider;
            const modelCount = isPreset
              ? resolveProviderState(preset!.id).modelCount
              : models.filter((m) => m.provider === item.provider.id).length;
            return (
              <ProviderCard
                key={(isPreset ? `preset-${preset!.id}` : `custom-${item.provider.id}`)}
                ref={realProvider?.id === highlightProvider ? highlightRef : undefined}
                entry={
                  isPreset
                    ? {
                        kind: "preset",
                        preset: preset!,
                        seeded: item.seeded,
                        configured: realProvider?.configured ?? false,
                        keySource: realProvider?.keySource ?? null,
                        modelCount,
                      }
                    : {
                        kind: "custom",
                        provider: item.provider,
                        modelCount,
                      }
                }
                testingId={testingId}
                testResult={realProvider ? testResults[realProvider.id] : undefined}
                onConfigure={() => {
                  if (!realProvider) {
                    setDrawer({ kind: "preset", preset: preset! });
                    return;
                  }
                  if (realProvider.source === "user") {
                    setDrawer({ kind: "edit", provider: realProvider, existingKey: realProvider.configured ?? false });
                  } else {
                    setDrawer({ kind: "key-only", provider: realProvider, existingKey: realProvider.configured ?? false });
                  }
                }}
                onTest={() => realProvider && handleTest(realProvider)}
                onClearKey={() => realProvider && clearKeyMutation.mutate(realProvider.id)}
                onDelete={() => {
                  if (realProvider) {
                    if (window.confirm(`Delete custom provider "${realProvider.name}"? Existing logs and runs are preserved.`)) {
                      deleteProviderMutation.mutate(realProvider.id);
                    }
                  }
                }}
                onAddModels={() => realProvider && setAddModels({ provider: realProvider })}
              />
            );
          })}
        </div>
      )}

      <ProviderDrawer
        state={drawer}
        onClose={() => setDrawer(null)}
        onSavePreset={(preset, draft) => {
          // Presets that already exist on the server are updated; new ones are created.
          if (providers.some((p) => p.id === preset.id)) {
            updateProviderMutation.mutate(
              { id: preset.id, body: { adapter: draft.adapter, baseUrl: draft.baseUrl.trim() } },
              { onSuccess: () => setDrawer(null) },
            );
            if (draft.apiKey.trim()) {
              saveKeyMutation.mutate(
                { providerId: preset.id, apiKey: draft.apiKey.trim() },
                { onSuccess: () => setDrawer(null) },
              );
            } else {
              setDrawer(null);
            }
            return;
          }
          // Otherwise create a new user provider using preset as template.
          createProviderMutation.mutate(
            {
              name: preset.name,
              baseUrl: draft.baseUrl.trim(),
              adapter: draft.adapter,
              models: draft.modelIds.map((m) => ({
                displayName: m,
                providerModelName: m,
              })),
            },
            { onSuccess: () => setDrawer(null) },
          );
        }}
        onSaveCustom={(draft) => {
          createProviderMutation.mutate(
            {
              name: draft.name.trim() || "Custom Provider",
              baseUrl: draft.baseUrl.trim(),
              adapter: draft.adapter,
              models: draft.modelIds.map((m) => ({
                displayName: m,
                providerModelName: m,
              })),
            },
            { onSuccess: () => setDrawer(null) },
          );
        }}
        onSaveEdit={(providerId, body) => {
          updateProviderMutation.mutate(
            { id: providerId, body },
            { onSuccess: () => setDrawer(null) },
          );
        }}
        onSaveKey={(providerId, apiKey) => {
          saveKeyMutation.mutate(
            { providerId, apiKey },
            { onSuccess: () => setDrawer(null) },
          );
        }}
      />

      <ModelsDrawer
        state={addModels}
        onClose={() => setAddModels(null)}
        onAdd={(providerId, models) =>
          addModelsMutation.mutate(
            { id: providerId, models },
            { onSuccess: () => setAddModels(null) },
          )
        }
      />
    </div>
  );
}

// ── Provider card ───────────────────────────────────────────────────────

type CardEntry =
  | { kind: "preset"; preset: PresetProvider; seeded: boolean; configured: boolean; keySource: Provider["keySource"]; modelCount: number }
  | { kind: "custom"; provider: Provider; modelCount: number };

type ProviderCardProps = {
  entry: CardEntry;
  testingId: string | null;
  testResult?: ProviderTestResult;
  onConfigure: () => void;
  onTest: () => void;
  onClearKey: () => void;
  onDelete: () => void;
  onAddModels: () => void;
};

const ProviderCard = forwardRef<HTMLElement, ProviderCardProps>(function ProviderCard(
  {
    entry,
    testingId,
    testResult,
    onConfigure,
    onTest,
    onClearKey,
    onDelete,
    onAddModels,
  },
  ref,
) {
  const isPreset = entry.kind === "preset";
  const name = isPreset ? entry.preset.name : entry.provider.name;
  const baseUrl = isPreset ? entry.preset.baseUrl : entry.provider.baseUrl ?? "";
  const adapter: Adapter = isPreset
    ? entry.preset.adapter
    : (entry.provider.adapter as Adapter);
  const configured = isPreset ? entry.configured : entry.provider.configured ?? false;
  const isCustom = !isPreset;
  const isSeedProtected = isPreset || (isCustom && entry.provider.source !== "user");
  const iconHint = isPreset
    ? entry.preset.iconHint
    : entry.provider.name.slice(0, 2).toUpperCase();
  const testing = isCustom && testingId === entry.provider.id;
  const modelCount = entry.modelCount;
  const testModelIds: string[] = isCustom
    ? [] // for custom cards, the onAddModels handles adding; we just show count
    : entry.preset.defaultModels;
  const visibleModels = testModelIds.slice(0, 4);
  const extraCount = Math.max(0, testModelIds.length - visibleModels.length);
  const categoryLabel = isPreset
    ? CATEGORY_LABEL[entry.preset.category]
    : "Custom";
  const testStatus = testResult?.status;
  const statusLabel = configured ? "Configured" : "No key";

  return (
    <Surface
      ref={ref}
      className={
        "flex flex-col gap-4 p-5 " + (!configured ? "ring-1 ring-[#c9a86a]/35" : "")
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d7e0ea] bg-[#f2f6fa] text-xs font-bold text-[#3f7f87]">
            {iconHint}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="truncate text-sm font-semibold" title={name}>
                {name}
              </div>
              {isCustom ? (
                <span
                  title="User-defined provider"
                  className="inline-flex h-5 items-center rounded-full border border-[#a89cbd]/45 bg-[#a89cbd]/16 px-2 text-[10px] font-semibold text-[#766b8f]"
                >
                  Custom
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
              {categoryLabel} · {adapter === "openai_compatible" ? "OpenAI compat" : "Anthropic compat"}
            </div>
          </div>
        </div>
        <StatusPill label={statusLabel} tone={configured ? "execute" : "warning"} />
      </div>

      <div
        className="truncate rounded-lg border border-[#d7e0ea] bg-[#f2f6fa]/70 px-3 py-2 font-mono text-xs text-[#667785]"
        title={baseUrl}
      >
        {baseUrl || "No base URL"}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {visibleModels.length === 0 ? (
          <span className="text-xs text-[#9aa7b4]">
            {modelCount === 0 ? "No models configured" : `${modelCount} models`}
          </span>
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

      {testStatus ? (
        <div className="flex items-center gap-2 text-xs">
          <StatusPill
            label={TEST_STATUS_LABEL[testStatus]}
            tone={TEST_STATUS_TONE[testStatus]}
          />
          <span className="text-[10px] text-[#9aa7b4]">
            {new Date(testResult!.testedAt).toLocaleTimeString()}
          </span>
        </div>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onConfigure}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#6fafb9]/45 bg-[#6fafb9]/12 px-3 text-xs font-semibold text-[#3f7f87]"
        >
          <KeyRound className="h-3.5 w-3.5" />
          {isCustom ? "Edit" : configured ? "Edit Key" : "Configure"}
        </button>
        <button
          type="button"
          disabled={!configured || testing}
          onClick={onTest}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#86ae95]/40 bg-[#86ae95]/14 px-3 text-xs font-semibold text-[#5f8970] disabled:cursor-not-allowed disabled:border-[#d7e0ea] disabled:bg-[#f2f6fa] disabled:text-[#9aa7b4]"
          title={configured ? "Probe with a 1-token chat request" : "Configure a key first"}
        >
          <Zap className="h-3.5 w-3.5" />
          {testing ? "Testing…" : "Test"}
        </button>
        {configured && !isSeedProtected ? (
          <button
            type="button"
            onClick={onClearKey}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d7e0ea] bg-white px-2.5 text-xs font-semibold text-[#667785]"
            title="Forget the local key"
          >
            <X className="h-3.5 w-3.5" />
            Clear key
          </button>
        ) : null}
        {isCustom ? (
          <>
            <button
              type="button"
              onClick={onAddModels}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#a89cbd]/45 bg-white px-2.5 text-xs font-semibold text-[#766b8f]"
              title="Add models to this provider"
            >
              <Plus className="h-3.5 w-3.5" />
              Models
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#c9828a]/35 bg-[#c9828a]/12 text-[#9c5f67]"
              title="Delete custom provider"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        ) : null}
      </div>
    </Surface>
  );
});

// ── Provider drawer (preset / custom-new / edit / key-only) ─────────────

function initialDraft(state: DrawerState | null): ProviderDraft {
  if (!state) {
    return { name: "", adapter: "openai_compatible", baseUrl: "", apiKey: "", modelIds: [] };
  }
  if (state.kind === "preset") {
    return {
      name: state.preset.name,
      adapter: state.preset.adapter,
      baseUrl: state.preset.baseUrl,
      apiKey: "",
      modelIds: [...state.preset.defaultModels],
    };
  }
  if (state.kind === "edit") {
    return {
      name: state.provider.name,
      adapter: state.provider.adapter as Adapter,
      baseUrl: state.provider.baseUrl ?? "",
      apiKey: "",
      modelIds: [],
    };
  }
  if (state.kind === "key-only") {
    return {
      name: state.provider.name,
      adapter: state.provider.adapter as Adapter,
      baseUrl: state.provider.baseUrl ?? "",
      apiKey: "",
      modelIds: [],
    };
  }
  return { name: "", adapter: "openai_compatible", baseUrl: "", apiKey: "", modelIds: [] };
}

function ProviderDrawer({
  state,
  onClose,
  onSavePreset,
  onSaveCustom,
  onSaveEdit,
  onSaveKey,
}: {
  state: DrawerState | null;
  onClose: () => void;
  onSavePreset: (preset: PresetProvider, draft: ProviderDraft) => void;
  onSaveCustom: (draft: ProviderDraft) => void;
  onSaveEdit: (providerId: string, body: UpdateProviderBody) => void;
  onSaveKey: (providerId: string, apiKey: string) => void;
}) {
  const open = state != null;
  const isPreset = state?.kind === "preset";
  const isKeyOnly = state?.kind === "key-only";

  const [draft, setDraft] = useState<ProviderDraft>(initialDraft(state));
  const [modelInput, setModelInput] = useState("");

  // Reset draft whenever the drawer state changes.
  useEffect(() => {
    setDraft(initialDraft(state));
    setModelInput("");
  }, [state]);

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
    if (!state) return;
    if (modelInput.trim()) commitModel(modelInput);
    if (state.kind === "preset") {
      onSavePreset(state.preset, draft);
    } else if (state.kind === "custom-new") {
      onSaveCustom(draft);
    } else if (state.kind === "edit") {
      onSaveEdit(state.provider.id, {
        name: draft.name,
        adapter: draft.adapter,
        baseUrl: draft.baseUrl.trim(),
      });
      if (draft.apiKey.trim()) {
        onSaveKey(state.provider.id, draft.apiKey.trim());
      }
    } else if (state.kind === "key-only") {
      if (draft.apiKey.trim()) {
        onSaveKey(state.provider.id, draft.apiKey.trim());
      } else {
        onClose();
      }
    }
  }

  const showNameField = !isKeyOnly;
  const showModelField = state?.kind === "preset" || state?.kind === "custom-new";
  const existingHasKey = state?.kind === "edit" || state?.kind === "key-only" ? state.existingKey : false;

  let title: string;
  let description: string;
  if (state?.kind === "preset") {
    title = `Configure ${state.preset.name}`;
    description = "Adjust the request endpoint, paste an API key, or add the model IDs you want to route through this provider.";
  } else if (state?.kind === "custom-new") {
    title = "Add Custom Provider";
    description = "Define a fully custom provider: request endpoint, API key, and the model IDs to expose.";
  } else if (state?.kind === "edit") {
    title = `Edit ${state.provider.name}`;
    description = "Update the provider's name, endpoint, or API key. Seed providers are not editable in this form.";
  } else if (state?.kind === "key-only") {
    title = `Configure ${state.provider.name}`;
    description = "Paste an API key for this provider. The name and endpoint are bundled with ModelGate and cannot be changed.";
  } else {
    title = "Provider";
    description = "";
  }

  return (
    <Sheet open={open} onOpenChange={(value) => (!value ? onClose() : undefined)}>
      <SheetContent
        side="right"
        className="flex h-full w-full flex-col gap-0 overflow-y-auto sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-1 flex-col gap-5">
          {showNameField ? (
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
          ) : null}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#667785]">
              Adapter / Protocol
            </label>
            <Select
              value={draft.adapter}
              onValueChange={(value) =>
                setDraft((current) => ({ ...current, adapter: value as Adapter }))
              }
              disabled={isPreset || isKeyOnly}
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
              disabled={isKeyOnly}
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
              Stored AES-256-GCM encrypted at rest. Never logged in plaintext.
            </p>
          </div>

          {showModelField ? (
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
                Press Enter or comma to add. These are the IDs sent in the upstream `model` field.
              </p>
            </div>
          ) : null}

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

// ── Models drawer (add models to an existing provider) ──────────────────

function ModelsDrawer({
  state,
  onClose,
  onAdd,
}: {
  state: { provider: Provider } | null;
  onClose: () => void;
  onAdd: (providerId: string, models: CreateCustomModelInput[]) => void;
}) {
  const open = state != null;
  const [modelIds, setModelIds] = useState<string[]>([]);
  const [input, setInput] = useState("");

  useEffect(() => {
    if (state) {
      setModelIds([]);
      setInput("");
    }
  }, [state]);

  function commit(raw: string) {
    const trimmed = raw.trim().replace(/,$/, "");
    if (!trimmed) return;
    setModelIds((current) =>
      current.includes(trimmed) ? current : [...current, trimmed],
    );
    setInput("");
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commit(input);
    } else if (event.key === "Backspace" && !input && modelIds.length > 0) {
      setModelIds((current) => current.slice(0, -1));
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!state) return;
    if (input.trim()) commit(input);
    if (modelIds.length === 0) return;
    onAdd(
      state.provider.id,
      modelIds.map((id) => ({ displayName: id, providerModelName: id })),
    );
  }

  return (
    <Sheet open={open} onOpenChange={(value) => (!value ? onClose() : undefined)}>
      <SheetContent
        side="right"
        className="flex h-full w-full flex-col gap-0 overflow-y-auto sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{state ? `Add models to ${state.provider.name}` : "Add models"}</SheetTitle>
          <SheetDescription>
            Each model becomes available in the Workspace selector and on the Models page.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-1 flex-col gap-5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#667785]">
              Model IDs
            </label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5">
              {modelIds.map((modelId) => (
                <span
                  key={modelId}
                  className="inline-flex h-6 items-center gap-1 rounded-full border border-[#d7e0ea] bg-[#f2f6fa] px-2 font-mono text-[10px] text-[#3f7f87]"
                >
                  {modelId}
                  <button
                    type="button"
                    onClick={() =>
                      setModelIds((current) => current.filter((id) => id !== modelId))
                    }
                    className="rounded-full text-[#9aa7b4] hover:text-[#9c5f67]"
                    aria-label={`Remove ${modelId}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => commit(input)}
                placeholder={modelIds.length === 0 ? "gpt-4o, claude-sonnet-4-5…" : "Add model"}
                className="h-7 min-w-[140px] flex-1 bg-transparent text-sm text-[#17212b] placeholder:text-[#9aa7b4] focus:outline-none"
              />
            </div>
            <p className="text-[10px] text-[#9aa7b4]">
              Press Enter or comma to add. Existing seed models cannot be removed from this drawer.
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
              disabled={modelIds.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6fafb9]/45 bg-[#6fafb9]/14 px-3 text-xs font-semibold text-[#3f7f87] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              Save models
            </button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
