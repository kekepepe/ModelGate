"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ActionButton,
  MetricCard,
  SectionHeader,
  StatusPill,
  Surface,
  type Tone,
} from "@/components/shell/surface";
import { ProjectCreateModal } from "@/components/projects/project-create-modal";
import { projectApi, type ProjectRunStatus, type ProjectRunView } from "@/lib/api";

function statusToTone(status: ProjectRunStatus): Tone {
  switch (status) {
    case "running":
    case "pending":
      return "signal";
    case "awaiting_approval":
      return "warning";
    case "completed":
      return "execute";
    case "failed":
    case "budget_exceeded":
    case "cancelled":
    case "validation_failed":
      return "failure";
    default:
      return "muted";
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString();
}

export default function ProjectsPage() {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProjectRunView | null>(null);
  const [listDeleteError, setListDeleteError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => projectApi.list(),
    refetchInterval: (q) => {
      const runs = q.state.data ?? [];
      const hasActive = runs.some(
        (r) => r.status === "running" || r.status === "pending" || r.status === "awaiting_approval",
      );
      return hasActive ? 2000 : false;
    },
  });

  const createMut = useMutation({
    mutationFn: projectApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      setCreateOpen(false);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => projectApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      setPendingDelete(null);
      setListDeleteError(null);
    },
    onError: (err: Error) => {
      setListDeleteError(err.message || "Delete failed");
    },
  });

  const runs = data ?? [];
  const activeCount = runs.filter(
    (r) => r.status === "running" || r.status === "pending" || r.status === "awaiting_approval",
  ).length;
  const completedCount = runs.filter((r) => r.status === "completed").length;
  const failedCount = runs.filter(
    (r) =>
      r.status === "failed" ||
      r.status === "budget_exceeded" ||
      r.status === "cancelled" ||
      r.status === "validation_failed",
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader label="Project runs" tone="signal" />
        <ActionButton
          label="New project run"
          tone="signal"
          onClick={() => setCreateOpen(true)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Total" value={String(runs.length)} sub="All runs" tone="signal" />
        <MetricCard label="Active" value={String(activeCount)} sub="Running or awaiting" tone="warning" />
        <MetricCard label="Completed" value={String(completedCount)} sub="Finished" tone="execute" />
        <MetricCard
          label="Failed"
          value={String(failedCount)}
          sub="Failed / cancelled / budget"
          tone={failedCount > 0 ? "failure" : "muted"}
        />
      </div>

      {isLoading && (
        <Surface className="flex items-center gap-2 p-5 text-sm text-[#667785]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading project runs…
        </Surface>
      )}

      {runs.length === 0 && !isLoading && (
        <Surface className="p-10 text-center text-sm text-[#667785]">
          No project runs yet. Click <span className="font-semibold">New project run</span> to start.
        </Surface>
      )}

      {runs.length > 0 && (
        <Surface>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm" data-testid="project-list">
              <thead className="bg-[#f2f6fa] text-[10px] uppercase tracking-[0.12em] text-[#9aa7b4]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Title</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Goal</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 font-semibold">Tokens</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d7e0ea]">
                {runs.map((pr) => (
                  <tr
                    key={pr.id}
                    className="odd:bg-white even:bg-[#f7f9fc] hover:bg-[#f2f6fa]/60"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`/projects/${pr.id}`}
                        className="font-semibold text-[#17212b] hover:underline"
                        data-testid="project-link"
                      >
                        {pr.title || pr.goal.slice(0, 40)}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill label={pr.status.replace("_", " ")} tone={statusToTone(pr.status)} />
                    </td>
                    <td className="max-w-md truncate px-5 py-3 text-[#667785]">{pr.goal}</td>
                    <td className="px-5 py-3 text-[#667785]">{formatDate(pr.createdAt)}</td>
                    <td className="px-5 py-3 text-[#667785]">
                      {pr.usage?.tokensUsed ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setListDeleteError(null);
                          setPendingDelete(pr);
                        }}
                        data-testid={`project-delete-${pr.id}`}
                        className="text-[#9c5f67] hover:text-[#9c5f67]"
                        aria-label={`Delete ${pr.title || pr.goal}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>
      )}

      <ProjectCreateModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={(body) => createMut.mutate(body)}
        isSubmitting={createMut.isPending}
        error={createMut.error instanceof Error ? createMut.error.message : null}
      />

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(o) => {
          if (!deleteMut.isPending) {
            if (!o) {
              setPendingDelete(null);
              setListDeleteError(null);
            }
          }
        }}
      >
        <DialogContent data-testid="list-delete-confirm-dialog">
          <DialogHeader>
            <DialogTitle>Delete this project run?</DialogTitle>
            <DialogDescription>
              {pendingDelete
                ? `“${pendingDelete.title || pendingDelete.goal.slice(0, 60)}” will be permanently removed, along with its tasks, agent runs, artifacts, and memory entries. This action cannot be undone.`
                : "This action cannot be undone."}
            </DialogDescription>
          </DialogHeader>
          {listDeleteError && (
            <p className="text-sm text-[#9c5f67]" data-testid="list-delete-error">
              {listDeleteError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPendingDelete(null);
                setListDeleteError(null);
              }}
              disabled={deleteMut.isPending}
              data-testid="list-delete-cancel"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (pendingDelete) deleteMut.mutate(pendingDelete.id);
              }}
              disabled={deleteMut.isPending}
              data-testid="list-delete-confirm"
            >
              {deleteMut.isPending ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="mr-1 h-3 w-3" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
