"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MessageSquare, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { conversationApi, type ConversationView } from "@/lib/api";
import { cn } from "@/lib/utils";

type Props = {
  activeConversationId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
};

export function ConversationSidebar({ activeConversationId, onSelect, onNewChat }: Props) {
  const queryClient = useQueryClient();
  const conversationsQuery = useQuery({
    queryKey: ["conversations"],
    queryFn: () => conversationApi.list(),
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => conversationApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  const conversations = conversationsQuery.data ?? [];
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const pageCount = Math.max(1, Math.ceil(conversations.length / PAGE_SIZE));
  const paged = conversations.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div
      className="flex h-full flex-col"
      data-testid="conversation-sidebar"
    >
      <div className="flex items-center justify-between border-b border-[#d7e0ea] px-3 py-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa7b4]">
          Conversations
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-[#667785] hover:text-[#3f7f87]"
          onClick={onNewChat}
          data-testid="conversation-new-chat"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-1">
        {conversations.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-[#9aa7b4]">
            No conversations yet
          </div>
        ) : (
          <div className="space-y-0.5">
            {paged.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeConversationId}
                onSelect={() => onSelect(conv.id)}
                onDelete={() => deleteMutation.mutate(conv.id)}
              />
            ))}
          </div>
        )}
      </div>
      <Pagination
        page={page}
        pageCount={pageCount}
        total={conversations.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        compact
      />
    </div>
  );
}

function ConversationItem({
  conversation,
  isActive,
  onSelect,
  onDelete,
}: {
  conversation: ConversationView;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition",
        isActive
          ? "border-[#6fafb9]/40 bg-[#6fafb9]/12 font-semibold text-[#17212b]"
          : "border-transparent text-[#667785] hover:border-[#d7e0ea] hover:bg-[#f2f6fa] hover:text-[#17212b]",
      )}
      onClick={onSelect}
      data-testid={`conversation-item-${conversation.id}`}
    >
      <MessageSquare
        className={cn(
          "h-3.5 w-3.5 shrink-0",
          isActive ? "text-[#3f7f87]" : "text-[#9aa7b4]",
        )}
      />
      <span className="flex-1 truncate">{conversation.title}</span>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        data-testid={`conversation-delete-${conversation.id}`}
      >
        <Trash2 className="h-3 w-3 text-[#9aa7b4]" />
      </Button>
    </div>
  );
}
