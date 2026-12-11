"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, Languages, Moon, Palette, Sun } from "lucide-react";

import { ActionButton, SectionHeader, Surface } from "@/components/shell/surface";
import { useTranslation } from "@/lib/i18n";
import {
  usePreferencesStore,
  type Language,
  type Theme,
} from "@/stores/preferences-store";

import { DeleteModal } from "./delete-modal";
import { ExportModal } from "./export-modal";

export function SettingsClient() {
  const { t } = useTranslation();
  const theme = usePreferencesStore((state) => state.theme);
  const language = usePreferencesStore((state) => state.language);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const setLanguage = usePreferencesStore((state) => state.setLanguage);
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="space-y-6">
      <SectionHeader label={t("settings.appearance")} tone="signal" />

      <Surface className="p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-page-text">
          <Palette className="h-4 w-4 text-[#3f7f87]" />
          {t("settings.theme")}
        </h2>
        <p className="mt-2 text-sm text-page-text-muted">{t("settings.themeDesc")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <ThemeOption
            value="light"
            current={theme}
            onSelect={setTheme}
            icon={Sun}
            label={t("settings.themeLight")}
            sub={t("settings.themeLightDesc")}
          />
          <ThemeOption
            value="dark"
            current={theme}
            onSelect={setTheme}
            icon={Moon}
            label={t("settings.themeDark")}
            sub={t("settings.themeDarkDesc")}
          />
        </div>

        <h2 className="mt-6 flex items-center gap-2 text-sm font-semibold text-page-text">
          <Languages className="h-4 w-4 text-[#3f7f87]" />
          {t("settings.language")}
        </h2>
        <p className="mt-2 text-sm text-page-text-muted">{t("settings.languageDesc")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <LanguageOption
            value="en"
            current={language}
            onSelect={setLanguage}
            label={t("settings.languageEnglish")}
            sub="EN"
          />
          <LanguageOption
            value="zh"
            current={language}
            onSelect={setLanguage}
            label={t("settings.languageChinese")}
            sub="ZH"
          />
        </div>
      </Surface>

      <div className="grid gap-4 lg:grid-cols-2">
        <Surface className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-page-text">
            <KeyRound className="h-4 w-4 text-[#3f7f87]" />
            {t("settings.providerKeys")}
          </h2>
          <p className="mt-2 text-sm text-page-text-muted">{t("settings.providerKeysDesc")}</p>
          <Link
            href="/api-keys"
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl border border-[#6fafb9]/45 bg-[#6fafb9]/14 px-4 text-xs font-semibold text-[#3f7f87]"
          >
            {t("settings.openApiKeys")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Surface>

        <Surface className="p-5">
          <h2 className="text-sm font-semibold text-page-text">{t("settings.privacy")}</h2>
          <p className="mt-2 text-sm text-page-text-muted">{t("settings.privacyDesc")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ActionButton
              label={t("settings.exportData")}
              tone="signal"
              onClick={() => setExportOpen(true)}
            />
            <ActionButton
              label={t("settings.deleteLocalData")}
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

function ThemeOption({
  value,
  current,
  onSelect,
  icon: Icon,
  label,
  sub,
}: {
  value: Theme;
  current: Theme;
  onSelect: (value: Theme) => void;
  icon: typeof Sun;
  label: string;
  sub: string;
}) {
  const selected = current === value;
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      aria-pressed={selected}
      className={
        selected
          ? "flex items-center gap-3 rounded-2xl border border-[#3f7f87]/45 bg-[#6fafb9]/14 p-4 text-left shadow-[inset_0_0_0_1px_rgba(63,127,135,0.18)]"
          : "flex items-center gap-3 rounded-2xl border border-page-border bg-surface-stripe p-4 text-left transition hover:border-[#6fafb9]/40"
      }
    >
      <span
        className={
          selected
            ? "flex h-10 w-10 items-center justify-center rounded-xl border border-[#6fafb9]/55 bg-[#6fafb9]/14 text-[#3f7f87]"
            : "flex h-10 w-10 items-center justify-center rounded-xl border border-page-border bg-surface-bg text-page-text-muted"
        }
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-page-text">{label}</span>
        <span className="mt-1 block text-xs text-page-text-muted">{sub}</span>
      </span>
      <span
        className={
          selected
            ? "h-2 w-2 rounded-full bg-[#6fafb9]"
            : "h-2 w-2 rounded-full border border-page-border"
        }
        aria-hidden
      />
    </button>
  );
}

function LanguageOption({
  value,
  current,
  onSelect,
  label,
  sub,
}: {
  value: Language;
  current: Language;
  onSelect: (value: Language) => void;
  label: string;
  sub: string;
}) {
  const selected = current === value;
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      aria-pressed={selected}
      className={
        selected
          ? "flex items-center gap-3 rounded-2xl border border-[#3f7f87]/45 bg-[#6fafb9]/14 p-4 text-left shadow-[inset_0_0_0_1px_rgba(63,127,135,0.18)]"
          : "flex items-center gap-3 rounded-2xl border border-page-border bg-surface-stripe p-4 text-left transition hover:border-[#6fafb9]/40"
      }
    >
      <span
        className={
          selected
            ? "flex h-10 w-10 items-center justify-center rounded-xl border border-[#6fafb9]/55 bg-[#6fafb9]/14 font-mono text-[11px] font-semibold text-[#3f7f87]"
            : "flex h-10 w-10 items-center justify-center rounded-xl border border-page-border bg-surface-bg font-mono text-[11px] font-semibold text-page-text-muted"
        }
      >
        {sub}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-page-text">{label}</span>
        <span className="mt-1 block text-xs text-page-text-muted">{sub}</span>
      </span>
      <span
        className={
          selected
            ? "h-2 w-2 rounded-full bg-[#6fafb9]"
            : "h-2 w-2 rounded-full border border-page-border"
        }
        aria-hidden
      />
    </button>
  );
}
