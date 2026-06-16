"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Code2,
  FileText,
  MessageSquare,
  Sparkles,
  Video,
  WandSparkles,
  Play,
} from "lucide-react";
import Link from "next/link";

import { getData } from "@/lib/api";
import type { ModelInfo, Provider, RunRecord } from "@/types/model";
import {
  CapabilityCard,
  MetricCard,
  SectionHeader,
  StatusPill,
  Surface,
  type Tone,
} from "@/components/shell/surface";

const STATUS_TONE: Record<string, Tone> = {
  completed: "execute",
  running: "signal",
  failed: "failure",
  pending: "muted",
  cancelled: "muted",
  validation_failed: "review",
};

const CAPABILITY_TONES: Tone[] = ["signal", "execute", "review", "warning", "failure", "muted"];

export function OverviewPage() {
  const providersQuery = useQuery({
    queryKey: ["providers"],
    queryFn: () => getData<Provider[]>("/providers"),
  });
  const modelsQuery = useQuery({
    queryKey: ["models"],
    queryFn: () => getData<ModelInfo[]>("/models"),
  });
  const historyQuery = useQuery({
    queryKey: ["history-runs"],
    queryFn: () => getData<RunRecord[]>("/history/runs"),
  });

  const providers = providersQuery.data ?? [];
  const models = modelsQuery.data ?? [];
  const runs = historyQuery.data ?? [];

  const configuredProviders = providers.filter((p) => p.configured).length;
  const enabledModels = models.filter((m) => m.enabled).length;
  const recentRuns = runs.slice(0, 5);
  const completedRuns = runs.filter((r) => r.status === "completed").length;
  const failedRuns = runs.filter((r) => r.status === "failed").length;

  const capabilityCards = [
    {
      icon: MessageSquare,
      title: "Chat",
      desc: "Multi-turn conversation with AI models",
      href: "/workspace?taskType=chat",
    },
    {
      icon: Code2,
      title: "Coding",
      desc: "Code generation, review and debugging",
      href: "/workspace?taskType=coding",
    },
    {
      icon: FileText,
      title: "Document Analysis",
      desc: "Extract insights from documents and files",
      href: "/workspace?taskType=document_analysis",
    },
    {
      icon: Sparkles,
      title: "Prompt Optimize",
      desc: "Improve and refine your prompts",
      href: "/workspace?taskType=prompt_optimize",
    },
    {
      icon: WandSparkles,
      title: "Generation",
      desc: "Text-to-image and text-to-video generation",
      href: "/workspace?taskType=text_to_image",
    },
    {
      icon: Video,
      title: "Video Understanding",
      desc: "Analyze and understand video content",
      href: "/workspace?taskType=video_understanding",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader label="Workspace at a glance" tone="signal" />
        <Link
          href="/workspace?taskType=chat"
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#6fafb9]/45 bg-[#6fafb9]/14 px-4 text-xs font-semibold text-[#3f7f87]"
        >
          <Play className="h-3.5 w-3.5" />
          Open Playground
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Providers"
          value={String(providers.length)}
          sub={`${configuredProviders} configured`}
          tone="signal"
        />
        <MetricCard
          label="Models"
          value={String(enabledModels)}
          sub={`${models.length} total`}
          tone="execute"
        />
        <MetricCard
          label="Total Runs"
          value={String(runs.length)}
          sub={`${completedRuns} completed`}
          tone="review"
        />
        <MetricCard
          label="Failures"
          value={String(failedRuns)}
          sub={
            runs.length > 0
              ? `${((failedRuns / runs.length) * 100).toFixed(1)}% rate`
              : "0% rate"
          }
          tone={failedRuns > 0 ? "failure" : "muted"}
        />
      </div>

      <div>
        <div className="mb-3">
          <SectionHeader label="Capabilities" tone="execute" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {capabilityCards.map((card, index) => {
            const Icon = card.icon;
            const disabled = card.title === "Generation" || card.title === "Video Understanding";
            return (
              <Link
                key={card.title}
                href={disabled ? "#" : card.href}
                className={
                  "block transition " +
                  (disabled ? "cursor-not-allowed opacity-50" : "hover:-translate-y-0.5")
                }
                aria-disabled={disabled}
              >
                <CapabilityCard
                  title={card.title}
                  sub={card.desc}
                  icon={Icon}
                  tone={CAPABILITY_TONES[index % CAPABILITY_TONES.length]}
                />
              </Link>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Surface>
          <div className="flex items-center justify-between border-b border-[#d7e0ea] px-5 py-3">
            <h2 className="text-sm font-semibold">Provider Status</h2>
            <Link
              href="/api-keys"
              className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3f7f87]"
            >
              Manage →
            </Link>
          </div>
          <div className="divide-y divide-[#d7e0ea]">
            {providers.length > 0 ? (
              providers.slice(0, 8).map((provider) => {
                const tone: Tone = provider.configured
                  ? provider.keySource === "local"
                    ? "execute"
                    : "signal"
                  : "warning";
                const keyLabel = provider.configured
                  ? provider.keySource === "local"
                    ? "Local key"
                    : "Env var"
                  : "No key";
                return (
                  <div
                    key={provider.id}
                    className="flex items-center justify-between px-5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#d7e0ea] bg-[#f2f6fa] text-[10px] font-bold text-[#3f7f87]">
                        {provider.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold" title={provider.name}>
                          {provider.name}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] uppercase tracking-[0.12em] text-[#9aa7b4]">
                          {provider.adapter}
                        </div>
                      </div>
                    </div>
                    <StatusPill label={keyLabel} tone={tone} />
                  </div>
                );
              })
            ) : (
              <div className="p-5 text-sm text-[#667785]">No providers registered.</div>
            )}
          </div>
        </Surface>

        <Surface>
          <div className="flex items-center justify-between border-b border-[#d7e0ea] px-5 py-3">
            <h2 className="text-sm font-semibold">Recent Runs</h2>
            <Link
              href="/history"
              className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3f7f87]"
            >
              View all →
            </Link>
          </div>
          <div className="divide-y divide-[#d7e0ea]">
            {recentRuns.length > 0 ? (
              recentRuns.map((run) => {
                const statusTone: Tone =
                  STATUS_TONE[run.status] ?? "muted";
                return (
                  <div
                    key={run.id}
                    className="flex items-center justify-between px-5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs text-[#17212b]">{run.id}</div>
                      <div className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-[#9aa7b4]">
                        {run.taskType} · {run.modelId}
                      </div>
                    </div>
                    <StatusPill label={run.status} tone={statusTone} />
                  </div>
                );
              })
            ) : (
              <div className="p-5 text-sm text-[#667785]">
                No runs yet. Try the Playground!
              </div>
            )}
          </div>
        </Surface>
      </div>
    </div>
  );
}
