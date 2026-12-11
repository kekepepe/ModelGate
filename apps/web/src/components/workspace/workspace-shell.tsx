"use client";

import { useCallback, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

import { ActionButton, SectionHeader, Surface } from "@/components/shell/surface";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

import { useWorkspaceQueries, tasks } from "./use-workspace-queries";
import { ModeTabs } from "./mode-tabs";
import { ModelSelectorRow } from "./model-selector-row";
import { ParamsPopover } from "./params-popover";
import { ChatWorkspace } from "./chat-workspace";
import { ConversationSidebar } from "./conversation-sidebar";
import { PromptTemplatePopover } from "./prompt-template-popover";
import { CompareDrawer } from "./compare-drawer";

export function WorkspaceShell() {
  const q = useWorkspaceQueries();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [compareOpen, setCompareOpen] = useState(false);
  const [pendingTemplateParams, setPendingTemplateParams] = useState<{
    name: string;
    params: Record<string, string | number | boolean>;
  } | null>(null);
  const [showSidebar, setShowSidebar] = useState(true);

  const handleNewChat = useCallback(() => {
    q.resetWorkspace();
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("conversationId");
    router.replace(`${pathname}${nextParams.toString() ? `?${nextParams.toString()}` : ""}`, {
      scroll: false,
    });
  }, [q, router, pathname, searchParams]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      q.setConversationId(id);
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set("conversationId", id);
      router.replace(`${pathname}?${nextParams.toString()}`, { scroll: false });
    },
    [q, router, pathname, searchParams],
  );

  const modelSlot = (
    <ModelSelectorRow
      availableModels={q.availableModels}
      hiddenModels={q.hiddenModels}
      selectedModelId={q.selectedModelId}
      selectedModel={q.selectedModel}
      selectedProvider={q.selectedProvider}
      providers={q.providers}
      taskInputTypes={q.inputTypes}
      onSelectModel={q.setSelectedModelId}
      originalModelId={q.fromRunModelId ?? undefined}
    />
  );

  const paramsSlot = (
    <ParamsPopover
      schema={q.paramSchema}
      params={q.params}
      provider={q.selectedProvider}
      model={q.selectedModel}
      taskId={q.selectedTask.id}
      onChange={q.setParam}
      onApplyMany={q.setParams}
      onReset={() => {
        const schema = q.paramSchema;
        if (!schema) return;
        const defaults = Object.fromEntries(
          schema.fields.map((f) => [f.key, f.default ?? (f.type === "boolean" ? false : "")]),
        );
        q.setParams(defaults);
      }}
    />
  );

  const extraActionsSlot = (
    <>
      <PromptTemplatePopover
        taskId={q.selectedTask.id}
        currentPrompt={q.prompt}
        currentParams={q.params}
        onSelect={(template) => {
          q.setPrompt(template.prompt);
          if (template.recommendedParams) {
            setPendingTemplateParams({ name: template.title, params: template.recommendedParams });
          }
        }}
      />
      <ActionButton
        label="Compare"
        tone="warning"
        onClick={() => setCompareOpen(true)}
        disabled={
          !q.selectedModelId || q.availableModels.length < 2 || q.prompt.trim().length === 0
        }
      />
    </>
  );

  return (
    <div className="flex h-full flex-col gap-4" data-testid="workspace-shell">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader
          label={`${tasks.find((t) => t.id === q.selectedTaskType)?.name ?? "Chat"} · ${q.availableModels.length} models`}
          tone="signal"
        />
        <div className="flex items-center gap-2">
          <ActionButton
            label={showSidebar ? "Hide conversations" : "Show conversations"}
            tone="muted"
            onClick={() => setShowSidebar((value) => !value)}
          />
          <ActionButton
            label="New Chat"
            tone="execute"
            onClick={handleNewChat}
          />
        </div>
      </div>

      <div className={cn(
        "grid min-h-0 flex-1 gap-5",
        showSidebar ? "xl:grid-cols-[240px_minmax(0,1fr)]" : "grid-cols-1",
      )}>
        {showSidebar ? (
          <Surface className="overflow-hidden">
            <ConversationSidebar
              activeConversationId={q.conversationId}
              onSelect={handleSelectConversation}
              onNewChat={handleNewChat}
            />
          </Surface>
        ) : null}

        <Surface className="flex min-h-0 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d7e0ea] px-5 py-3">
            <ModeTabs
              tasks={tasks}
              selectedTaskType={q.selectedTaskType}
              onSelect={q.handleSelectTask}
            />
          </div>

          <div className="flex-1 overflow-hidden">
            <ChatWorkspace
              modelSlot={modelSlot}
              paramsSlot={paramsSlot}
              extraActionsSlot={extraActionsSlot}
            />
          </div>
        </Surface>
      </div>

      {q.runMutation.error ? (
        <div
          className="rounded-2xl border border-[#c9828a]/45 bg-[#c9828a]/14 px-4 py-3 text-sm text-[#9c5f67]"
          data-testid="workspace-run-error"
        >
          <div>{q.runMutation.error.message}</div>
          {q.runMutation.error instanceof ApiError && q.runMutation.error.requestId ? (
            <div className="mt-1 text-xs text-[#9c5f67]/80">
              requestId: {q.runMutation.error.requestId}
            </div>
          ) : null}
        </div>
      ) : null}

      {pendingTemplateParams ? (
        <Surface className="flex items-center justify-between px-4 py-3 text-xs">
          <div>
            Template <span className="font-semibold">{pendingTemplateParams.name}</span>{" "}
            recommends specific params. Apply them?
          </div>
          <div className="flex items-center gap-2">
            <ActionButton
              label="Dismiss"
              tone="muted"
              onClick={() => setPendingTemplateParams(null)}
            />
            <ActionButton
              label="Apply params"
              tone="signal"
              onClick={() => {
                for (const [k, v] of Object.entries(pendingTemplateParams.params)) {
                  q.setParam(k, v);
                }
                setPendingTemplateParams(null);
              }}
            />
          </div>
        </Surface>
      ) : null}

      <CompareDrawer
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        taskType={q.selectedTaskType}
        prompt={q.prompt}
        fileIds={q.files.map((f) => f.id)}
        params={q.params}
        availableModels={q.availableModels}
        providers={q.providers}
        initialModelIds={
          q.selectedModelId
            ? [
                q.selectedModelId,
                ...q.availableModels
                  .filter((m) => m.id !== q.selectedModelId)
                  .slice(0, 1)
                  .map((m) => m.id),
              ]
            : q.availableModels.slice(0, 2).map((m) => m.id)
        }
      />
    </div>
  );
}
