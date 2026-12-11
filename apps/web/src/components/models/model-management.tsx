"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getData } from "@/lib/api";
import type { ModelInfo, Provider } from "@/types/model";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActionButton, MetricCard, RuntimeBadge, SectionHeader, StatusPill, Surface } from "@/components/shell/surface";

export function ModelManagement() {
  const providersQuery = useQuery({
    queryKey: ["providers"],
    queryFn: () => getData<Provider[]>("/providers"),
  });
  const modelsQuery = useQuery({
    queryKey: ["models"],
    queryFn: () => getData<ModelInfo[]>("/models"),
  });
  const providers = providersQuery.data ?? [];
  const models = modelsQuery.data ?? [];

  const [compareMode, setCompareMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [compareOpen, setCompareOpen] = useState(false);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  };

  const selectedModels = models.filter((m) => selectedIds.has(m.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader
          label={`${models.length} models · ${providers.length} providers`}
          tone="signal"
        />
        {compareMode ? (
          <ActionButton
            label="Exit compare"
            tone="muted"
            onClick={() => {
              setCompareMode(false);
              setSelectedIds(new Set());
            }}
          />
        ) : (
          <ActionButton
            label="Compare models"
            tone="review"
            onClick={() => setCompareMode(true)}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total"
          value={String(models.length)}
          sub="All models"
          tone="signal"
        />
        <MetricCard
          label="Enabled"
          value={String(models.filter((m) => m.enabled).length)}
          sub="Available in workspace"
          tone="execute"
        />
        <MetricCard
          label="Large context"
          value={String(models.filter((m) => (m.contextWindow ?? 0) >= 100_000).length)}
          sub="≥ 100K tokens"
          tone="review"
        />
        <MetricCard
          label="Providers"
          value={String(providers.length)}
          sub={`${providers.filter((p) => p.configured).length} configured`}
          tone="muted"
        />
      </div>

      <Surface>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f2f6fa] text-[10px] uppercase tracking-[0.12em] text-[#9aa7b4]">
              <tr>
                {compareMode ? (
                  <th className="w-10 px-4 py-3 font-semibold">
                    <span className="sr-only">Select</span>
                  </th>
                ) : null}
                <th className="px-4 py-3 font-semibold">Model</th>
                <th className="px-4 py-3 font-semibold">Provider</th>
                <th className="px-4 py-3 font-semibold">Runtime</th>
                <th className="px-4 py-3 font-semibold">Capabilities</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d7e0ea]">
              {models.map((model) => (
                <tr
                  key={model.id}
                  className={
                    "transition odd:bg-white even:bg-[#f7f9fc] " +
                    (selectedIds.has(model.id) ? "bg-[#6fafb9]/8" : "hover:bg-[#f2f6fa]/60")
                  }
                >
                  {compareMode ? (
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(model.id)}
                        onChange={() => toggleSelect(model.id)}
                        disabled={!selectedIds.has(model.id) && selectedIds.size >= 3}
                        className="h-4 w-4 rounded border-[#d7e0ea]"
                        aria-label={`Select ${model.displayName}`}
                      />
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#17212b]">{model.displayName}</div>
                    <div className="font-mono text-[10px] text-[#9aa7b4]">
                      {model.officialModelName}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#667785]">
                    {providers.find((provider) => provider.id === model.provider)?.name ??
                      model.provider}
                  </td>
                  <td className="px-4 py-3">
                    <RuntimeBadge label={model.runtime} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {model.capabilities.slice(0, 4).map((cap) => (
                        <span
                          key={cap}
                          className="inline-flex h-6 items-center rounded-full border border-[#d7e0ea] bg-white px-2 text-[10px] font-semibold text-[#667785]"
                        >
                          {cap}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill
                      label={model.enabled ? "Enabled" : "Disabled"}
                      tone={model.enabled ? "execute" : "muted"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Surface>

      {compareMode && selectedIds.size >= 2 ? (
        <div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-2xl border border-[#d7e0ea] bg-white/95 px-5 py-2.5 shadow-[0_18px_60px_rgba(76,93,112,0.18)] backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold">{selectedIds.size} models selected</span>
            <ActionButton label="Compare" tone="review" onClick={() => setCompareOpen(true)} />
          </div>
        </div>
      ) : null}

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Model Comparison</DialogTitle>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#d7e0ea]">
                  <th className="px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
                    Field
                  </th>
                  {selectedModels.map((m) => (
                    <th
                      key={m.id}
                      className="px-3 py-2 text-left text-xs font-semibold text-[#17212b]"
                    >
                      {m.displayName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d7e0ea]">
                <CompareRow
                  label="Provider"
                  values={selectedModels.map(
                    (m) => providers.find((p) => p.id === m.provider)?.name ?? m.provider,
                  )}
                />
                <CompareRow label="Runtime" values={selectedModels.map((m) => m.runtime)} />
                <CompareRow label="Category" values={selectedModels.map((m) => m.category)} />
                <CompareRow
                  label="Input types"
                  values={selectedModels.map((m) => m.inputTypes.join(", ") || "—")}
                />
                <CompareRow
                  label="Output types"
                  values={selectedModels.map((m) => m.outputTypes.join(", ") || "—")}
                />
                <CompareRow
                  label="Context window"
                  values={selectedModels.map((m) =>
                    m.contextWindow ? `${(m.contextWindow / 1000).toFixed(0)}K` : "—",
                  )}
                />
                <CompareRow
                  label="Async"
                  values={selectedModels.map((m) => (m.async ? "Yes" : "No"))}
                />
                <CompareRow
                  label="Capabilities"
                  values={selectedModels.map((m) =>
                    m.capabilities.length > 0 ? m.capabilities.join(", ") : "—",
                  )}
                />
                <CompareRow
                  label="Status"
                  values={selectedModels.map((m) => (m.enabled ? "Enabled" : "Disabled"))}
                />
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CompareRow({ label, values }: { label: string; values: string[] }) {
  return (
    <tr>
      <td className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
        {label}
      </td>
      {values.map((v, i) => (
        <td key={i} className="px-3 py-2 text-xs text-[#17212b]">
          {v}
        </td>
      ))}
    </tr>
  );
}
