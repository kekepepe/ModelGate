"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  total?: number;
  pageSize?: number;
  className?: string;
  compact?: boolean;
};

export function Pagination({
  page,
  pageCount,
  onPageChange,
  total,
  pageSize,
  className,
  compact = false,
}: Props) {
  if (pageCount <= 1) return null;

  const safePage = Math.min(Math.max(page, 1), pageCount);
  const goto = (next: number) => {
    const clamped = Math.min(Math.max(next, 1), pageCount);
    if (clamped !== safePage) onPageChange(clamped);
  };

  const pages = pageRange(safePage, pageCount);

  const showRangeHint =
    !compact && typeof total === "number" && typeof pageSize === "number" && total > 0;
  const rangeFrom = showRangeHint ? (safePage - 1) * (pageSize as number) + 1 : 0;
  const rangeTo = showRangeHint ? Math.min(safePage * (pageSize as number), total as number) : 0;

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 text-xs text-[#667785]",
        compact ? "px-2 py-1.5" : "px-4 py-3",
        className,
      )}
      data-testid="pagination"
    >
      {showRangeHint ? (
        <span className="text-[11px] text-[#9aa7b4]">
          {rangeFrom}–{rangeTo} of {total}
        </span>
      ) : (
        <span />
      )}

      <div className="flex items-center gap-1">
        <PageButton
          ariaLabel="Previous page"
          disabled={safePage === 1}
          onClick={() => goto(safePage - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </PageButton>

        {pages.map((p, idx) =>
          p === "…" ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-1 text-[11px] text-[#9aa7b4]"
              aria-hidden
            >
              …
            </span>
          ) : (
            <PageButton
              key={p}
              ariaLabel={`Page ${p}`}
              active={p === safePage}
              onClick={() => goto(p)}
            >
              {p}
            </PageButton>
          ),
        )}

        <PageButton
          ariaLabel="Next page"
          disabled={safePage === pageCount}
          onClick={() => goto(safePage + 1)}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </PageButton>
      </div>
    </div>
  );
}

function PageButton({
  children,
  onClick,
  disabled,
  active,
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 text-[11px] font-medium transition",
        active
          ? "border-[#3f7f87]/40 bg-[#6fafb9]/14 text-[#17212b]"
          : "border-[#d7e0ea] bg-white/70 text-[#667785] hover:border-[#3f7f87]/40 hover:text-[#17212b]",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#d7e0ea] disabled:hover:text-[#667785]",
      )}
    >
      {children}
    </button>
  );
}

function pageRange(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) out.push("…");
  for (let i = left; i <= right; i++) out.push(i);
  if (right < total - 1) out.push("…");
  out.push(total);
  return out;
}
