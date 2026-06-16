"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, ArrowRight } from "lucide-react";

import { ActionButton, SectionHeader, Surface } from "@/components/shell/surface";

import { ExportModal } from "./export-modal";
import { DeleteModal } from "./delete-modal";

export function SettingsClient() {
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="space-y-6">
      <SectionHeader label="Workspace preferences" tone="signal" />

      <div className="grid gap-4 lg:grid-cols-2">
        <Surface className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#17212b]">
            <KeyRound className="h-4 w-4 text-[#3f7f87]" />
            Provider API Keys
          </h2>
          <p className="mt-2 text-sm text-[#667785]">
            Provider API key management has moved to its own page. Add new custom providers,
            configure keys, and run connection tests in one place.
          </p>
          <Link
            href="/api-keys"
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl border border-[#6fafb9]/45 bg-[#6fafb9]/14 px-4 text-xs font-semibold text-[#3f7f87]"
          >
            Open API Keys
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Surface>

        <Surface className="p-5">
          <h2 className="text-sm font-semibold text-[#17212b]">Privacy &amp; Data</h2>
          <p className="mt-2 text-sm text-[#667785]">
            Export or delete your local workspace data. API keys are never exported and always
            preserved on delete.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ActionButton
              label="Export data"
              tone="signal"
              onClick={() => setExportOpen(true)}
            />
            <ActionButton
              label="Delete local data"
              tone="failure"
              onClick={() => setDeleteOpen(true)}
            />
          </div>
        </Surface>
      </div>

      <ExportModal open={exportOpen} onOpenChange={setExportOpen} />
      <DeleteModal open={deleteOpen} onOpenChange={setDeleteOpen} />
    </div>
  );
}
