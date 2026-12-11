import { forwardRef, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type Tone =
  | "signal"
  | "execute"
  | "review"
  | "warning"
  | "failure"
  | "muted";

type ToneStyles = { text: string; bg: string; border: string; dot: string };

export const tones: Record<Tone, ToneStyles> = {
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

type SurfaceProps = {
  children: ReactNode;
  className?: string;
};

export const Surface = forwardRef<HTMLElement, SurfaceProps>(function Surface(
  { children, className },
  ref,
) {
  return (
    <section
      ref={ref}
      className={cn(
        "rounded-[18px] border border-page-border bg-surface-bg/88 shadow-[0_18px_60px_var(--shadow-elev)] backdrop-blur",
        className,
      )}
    >
      {children}
    </section>
  );
});

export function StatusPill({
  label,
  tone = "signal",
}: {
  label: string;
  tone?: Tone;
}) {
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

export function RuntimeBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex h-8 items-center gap-2 rounded-full border border-page-border bg-surface-bg/60 px-3 text-[11px] font-semibold text-page-text-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-[#86ae95]" />
      {label}
    </span>
  );
}

export function MetricCard({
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
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-page-text-muted">
        {label}
      </div>
      <div className="mt-3 text-3xl font-bold tracking-tight">{value}</div>
      <div className="mt-2 text-xs text-page-text-muted">{sub}</div>
      <div className={cn("mt-4 h-0.5 w-full rounded-full", t.dot)} />
    </Surface>
  );
}

export function CapabilityCard({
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
    <div className={cn("rounded-2xl border bg-surface-stripe/70 p-4", t.border)}>
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl border",
            t.bg,
            t.border,
          )}
        >
          <Icon className={cn("h-4 w-4", t.text)} />
        </div>
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="mt-1 text-xs text-page-text-muted">{sub}</div>
        </div>
      </div>
    </div>
  );
}

export function SectionHeader({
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
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-page-text-muted">
        {label}
      </span>
    </div>
  );
}

export function BarMock({
  values = [60, 88, 45, 132, 98, 150, 122, 174, 142, 186, 168, 210],
}: {
  values?: number[];
} = {}) {
  return (
    <div className="flex h-64 items-end gap-4 rounded-2xl border border-page-border bg-surface-stripe/70 px-6 py-5">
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

export function ProviderHeatmap({
  providers,
  models,
  values,
}: {
  providers: string[];
  models: string[];
  /**
   * Optional 2D matrix (providers x models) of normalized opacity in [0, 1].
   * When omitted, falls back to the prototype's deterministic placeholder.
   */
  values?: number[][];
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-page-border bg-surface-stripe/70 p-4">
      <div
        className="grid min-w-0 gap-1.5 text-xs"
        style={{ gridTemplateColumns: `72px repeat(${models.length}, minmax(0, 1fr))` }}
      >
        <div />
        {models.map((model) => (
          <div
            key={model}
            className="truncate text-center font-mono text-[10px] text-page-text-subtle"
            title={model}
          >
            {model}
          </div>
        ))}
        {providers.map((provider, row) => (
          <div key={provider} className="contents">
            <div
              className="truncate py-1.5 text-xs font-semibold text-page-text-muted"
              title={provider}
            >
              {provider}
            </div>
            {models.map((model, col) => {
              const opacity = values?.[row]?.[col] ?? 0.16 + (((row + col) % 5) + 1) * 0.1;
              return (
                <div
                  key={`${provider}-${model}`}
                  className="min-w-0 aspect-square rounded-md border border-white/70 bg-[#6fafb9]"
                  style={{ opacity }}
                  title={`${provider} × ${model}`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: string[][];
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-page-border bg-surface-bg">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-stripe text-[10px] uppercase tracking-[0.12em] text-page-text-subtle">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-4 py-3 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-page-border">
          {rows.map((row) => (
            <tr key={row.join("-")} className="odd:bg-surface-bg even:bg-page-bg">
              {row.map((cell, index) => (
                <td
                  key={`${cell}-${index}`}
                  className={cn(
                    "px-4 py-3 text-xs",
                    index === 0 ? "font-semibold text-page-text" : "text-page-text-muted",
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

export function ToolButton({
  icon: Icon,
  label,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  tone: Tone;
}) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-xl border bg-surface-bg px-3 text-xs font-semibold",
        tones[tone].border,
        tones[tone].text,
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

export function ActionButton({
  label,
  tone,
  className,
  onClick,
  type = "button",
  disabled = false,
}: {
  label: string;
  tone: Tone;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}) {
  const t = tones[tone];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 items-center rounded-xl border px-4 text-xs font-semibold",
        t.bg,
        t.border,
        t.text,
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      {label}
    </button>
  );
}

export function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-page-border bg-surface-stripe p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-page-text-subtle">
        {label}
      </div>
      <div className="mt-2 truncate font-mono text-xs font-semibold">{value}</div>
    </div>
  );
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-page-text-subtle">
        {label}
      </div>
      <div className="mt-2 text-sm leading-6 text-page-text">{value}</div>
    </div>
  );
}
