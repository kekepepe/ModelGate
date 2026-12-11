"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ActionButton,
  StatusPill,
  Surface,
  type Tone,
} from "@/components/shell/surface";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AgentBoard } from "@/components/projects/agent-board";
import { AgentRunInspector } from "@/components/projects/agent-run-inspector";
import { AgentRunTable } from "@/components/projects/agent-run-table";
import { TaskTreeApproval } from "@/components/projects/task-tree-approval";
import { BudgetMeter } from "@/components/projects/budget-meter";
import { ArtifactDrawer } from "@/components/projects/artifact-drawer";
import {
  projectApi,
  type ProjectRunStatus,
  type ProjectRunDetails,
  type ArtifactView,
} from "@/lib/api";

interface Budget {
  maxAgents?: number;
  maxTokens?: number;
  maxRuntimeSeconds?: number;
  maxContextFiles?: number;
}

function statusToTone(status: ProjectRunStatus): Tone {
  switch (status) {
    case "running":
    case "pending":
      return "signal";
    case "awaiting_approval":
      return "warning";
    case "validation_failed":
      return "review";
    case "completed":
      return "execute";
    case "failed":
    case "budget_exceeded":
    case "cancelled":
      return "failure";
    default:
      return "muted";
  }
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ProjectDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const [selectedArtifact, setSelectedArtifact] = useState<ArtifactView | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [tableExpanded, setTableExpanded] = useState(true);

  const { data, isLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: () => projectApi.get(id),
    refetchInterval: (q) => {
      const d = q.state.data as ProjectRunDetails | undefined;
      const status = d?.projectRun.status;
      if (!status) return 2000;
      return status === "completed" ||
        status === "failed" ||
        status === "cancelled" ||
        status === "budget_exceeded" ||
        status === "validation_failed"
        ? false
        : 2000;
    },
  });

  const approveMut = useMutation({
    mutationFn: (body: {
      taskIds?: string[];
      fileApprovals?: Record<string, Record<string, "accept" | "reject">>;
    }) => projectApi.approve(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", id] }),
  });

  const cancelMut = useMutation({
    mutationFn: () => projectApi.cancel(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", id] }),
  });

  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteMut = useMutation({
    mutationFn: () => projectApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      setDeleteOpen(false);
      router.push("/projects");
    },
    onError: (err: Error) => {
      setDeleteError(err.message || "Delete failed");
    },
  });

  const applyPatchMut = useMutation({
    mutationFn: (body: { artifactId: string; confirmHighRisk: boolean }) =>
      projectApi.applyPatch(id, body.artifactId, { confirmHighRisk: body.confirmHighRisk }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", id] }),
  });

  const rejectPatchMut = useMutation({
    mutationFn: (artifactId: string) => projectApi.rejectPatch(id, artifactId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", id] }),
  });

  const regenerateMut = useMutation({
    mutationFn: (taskIds: string[]) => projectApi.regeneratePatches(id, { taskIds }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", id] }),
  });

  const retryWorkerMut = useMutation({
    mutationFn: (taskId: string) => projectApi.regeneratePatches(id, { taskIds: [taskId] }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", id] }),
  });

  const retryPlannerMut = useMutation({
    mutationFn: () => projectApi.retryPlanner(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", id] }),
  });

  if (isLoading) {
    return (
      <Surface className="flex items-center gap-2 p-5 text-sm text-[#667785]">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading project run…
      </Surface>
    );
  }

  if (!data) {
    return (
      <Surface className="p-5 text-sm text-[#667785]">Project run not found.</Surface>
    );
  }

  const { projectRun: pr, tasks, agentRuns, artifacts } = data;

  return (
    <div className="space-y-6" data-testid="project-detail">
      <Surface className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="min-w-0 space-y-2">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-xs text-[#667785] hover:text-[#17212b]"
          >
            <ArrowLeft className="h-3 w-3" /> Back to projects
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-[#17212b]">
            {pr.title || pr.goal}
          </h1>
          <p className="text-sm text-[#667785]">{pr.goal}</p>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              label={pr.status.replace("_", " ")}
              tone={statusToTone(pr.status)}
            />
            {pr.errorMessage && (
              <span className="text-xs text-[#9c5f67]" data-testid="error-message">
                {pr.errorMessage}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pr.status === "running" || pr.status === "awaiting_approval" ? (
            <ActionButton
              label="Cancel"
              tone="warning"
              onClick={() => cancelMut.mutate()}
            />
          ) : null}
          <ActionButton
            label="Delete"
            tone="failure"
            onClick={() => setDeleteOpen(true)}
          />
        </div>
      </Surface>

      <Surface className="p-5">
        <BudgetMeter usage={pr.usage} budget={pr.budget as Budget | null} />
      </Surface>

      {pr.status === "awaiting_approval" && tasks.length > 0 && (
        <Surface className="p-5">
          <TaskTreeApproval
            tasks={tasks}
            artifacts={artifacts}
            isPatchMode={(pr.mode || "") === "patch" || pr.mode === "apply_with_approval"}
            onApprove={(selectedIds, fileApprovals) =>
              approveMut.mutate({ taskIds: selectedIds, fileApprovals })
            }
            isSubmitting={approveMut.isPending}
          />
        </Surface>
      )}

      {(() => {
        const selectedAgentRun = agentRuns.find((a) => a.id === selectedAgentId) ?? null;
        const selectedTask = selectedAgentRun?.taskId
          ? (tasks.find((t) => t.id === selectedAgentRun.taskId) ?? null)
          : null;
        const selectedArtifacts = selectedAgentRun
          ? artifacts.filter((a) => a.agentRunId === selectedAgentRun.id)
          : [];

        return (
          <Surface className="p-3">
            <div className="flex gap-3" style={{ height: "70vh" }}>
              <div className="w-[70%] min-w-0">
                <AgentBoard
                  agentRuns={agentRuns}
                  tasks={tasks}
                  artifacts={artifacts}
                  onArtifactClick={setSelectedArtifact}
                  onAgentClick={(run) => setSelectedAgentId(run.id)}
                  onNodeSelect={(run) => setSelectedAgentId(run.id)}
                  selectedAgentId={selectedAgentId}
                  mode={pr.mode}
                  round={pr.round}
                  stopReason={pr.stopReason}
                  stopRound={pr.stopRound}
                  maxRounds={
                    (pr.budget as Record<string, unknown> | null)?.maxRounds as number | undefined
                  }
                />
              </div>
              <div className="w-[30%] min-w-0">
                <AgentRunInspector
                  agentRun={selectedAgentRun}
                  task={selectedTask}
                  artifacts={selectedArtifacts}
                  projectStatus={pr.status}
                  mode={pr.mode ?? undefined}
                  isRetrying={retryWorkerMut.isPending || retryPlannerMut.isPending}
                  onRetry={() => {
                    if (selectedAgentRun?.role === "planner" || selectedAgentRun?.role === "intake") {
                      retryPlannerMut.mutate();
                    } else if (selectedAgentRun?.taskId) {
                      retryWorkerMut.mutate(selectedAgentRun.taskId);
                    }
                  }}
                />
              </div>
            </div>
          </Surface>
        );
      })()}

      <Surface className="p-5">
        <button
          type="button"
          className="mb-3 flex items-center gap-1 text-sm font-semibold text-[#667785] hover:text-[#17212b]"
          onClick={() => setTableExpanded(!tableExpanded)}
        >
          {tableExpanded ? "▾" : "▸"} Debug & Cost Analysis
        </button>
        {tableExpanded ? (
          <AgentRunTable
            agentRuns={agentRuns}
            tasks={tasks}
            selectedAgentId={selectedAgentId}
            onRowClick={(ar) => setSelectedAgentId(ar.id)}
          />
        ) : null}
      </Surface>

      <ArtifactDrawer
        artifact={selectedArtifact}
        onOpenChange={(open) => !open && setSelectedArtifact(null)}
        onApplyPatch={(artifactId, confirmHighRisk) =>
          applyPatchMut.mutate({ artifactId, confirmHighRisk })
        }
        onRejectPatch={(artifactId) => rejectPatchMut.mutate(artifactId)}
        onRegeneratePatch={() => {
          const taskId = selectedArtifact?.taskId;
          if (taskId) regenerateMut.mutate([taskId]);
        }}
      />

      <Dialog
        open={deleteOpen}
        onOpenChange={(o) => {
          if (!deleteMut.isPending) {
            setDeleteOpen(o);
            if (!o) setDeleteError(null);
          }
        }}
      >
        <DialogContent data-testid="delete-confirm-dialog">
          <DialogHeader>
            <DialogTitle>Delete this project run?</DialogTitle>
            <DialogDescription>
              This will permanently remove the run, its tasks, agent runs, artifacts, and memory
              entries. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError && <p className="text-sm text-[#9c5f67]">{deleteError}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(false)}
              disabled={deleteMut.isPending}
              data-testid="delete-cancel"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => deleteMut.mutate()}
              disabled={deleteMut.isPending}
              data-testid="delete-confirm"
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
