import { usePreferencesStore, type Language } from "@/stores/preferences-store";

type Dict = Record<string, string>;

const en: Dict = {
  "app.brand": "ModelGate",
  "app.tagline": "Local Command OS",

  "nav.overview": "Overview",
  "nav.playground": "Playground",
  "nav.models": "Models",
  "nav.usage": "Usage",
  "nav.activity": "Activity",
  "nav.projects": "Projects",
  "nav.api-keys": "API Keys",
  "nav.settings": "Settings",

  "title.overview": "Command Overview",
  "subtitle.overview":
    "Provider readiness, model capacity, and recent operational signals.",
  "title.playground": "Neural Playground",
  "subtitle.playground":
    "Chat, code review, document analysis, parameters, templates, and model comparison.",
  "title.models": "Model Registry",
  "subtitle.models":
    "Compare provider models, runtime capabilities, context windows, and availability.",
  "title.usage": "Usage Telemetry",
  "subtitle.usage":
    "API usage, cost, token pressure, provider distribution, and request-level drill-down.",
  "title.activity": "Operations Center",
  "subtitle.activity":
    "Unified activity, request logs, provider credentials, and troubleshooting actions.",
  "title.projects": "Project Mode Control",
  "subtitle.projects":
    "Multi-agent orchestration with approval, patch review, verifier rounds, and budgets.",
  "title.api-keys": "Provider Credentials",
  "subtitle.api-keys": "Encrypted local key management with low-risk connection probes.",
  "title.settings": "Workspace Governance",
  "subtitle.settings": "Export, retention, and local data controls for ModelGate.",

  "settings.appearance": "Appearance",
  "settings.appearanceDesc": "Choose your preferred theme and interface language.",
  "settings.theme": "Theme",
  "settings.themeDesc": "Light or dark — switches the workspace palette.",
  "settings.themeLight": "Light",
  "settings.themeLightDesc": "Daytime palette",
  "settings.themeDark": "Dark",
  "settings.themeDarkDesc": "Midnight palette",
  "settings.language": "Language",
  "settings.languageDesc": "Interface display language.",
  "settings.languageEnglish": "English",
  "settings.languageChinese": "简体中文",
  "settings.privacy": "Privacy & Data",
  "settings.privacyDesc":
    "ModelGate is local-first. All credentials are encrypted on this device.",
  "settings.exportData": "Export local data",
  "settings.exportDataDesc":
    "Download an encrypted JSON backup of keys, workspace, and preferences.",
  "settings.deleteLocalData": "Delete local data",
  "settings.deleteLocalDataDesc":
    "Remove all locally stored keys and preferences from this device.",
  "settings.providerKeys": "Provider API Keys",
  "settings.providerKeysDesc":
    "Manage every provider credential in one place on the API Keys page.",
  "settings.openApiKeys": "Open API Keys",
};

const zh: Dict = {
  "app.brand": "ModelGate",
  "app.tagline": "本地指挥中心",

  "nav.overview": "概览",
  "nav.playground": "演练场",
  "nav.models": "模型",
  "nav.usage": "用量",
  "nav.activity": "活动",
  "nav.projects": "项目",
  "nav.api-keys": "API 密钥",
  "nav.settings": "设置",

  "title.overview": "命令总览",
  "subtitle.overview": "提供商就绪状态、模型容量与近期运行信号。",
  "title.playground": "神经演练场",
  "subtitle.playground": "对话、代码审查、文档分析、参数、模板与模型对比。",
  "title.models": "模型注册表",
  "subtitle.models": "对比提供商模型、运行时能力、上下文窗口与可用性。",
  "title.usage": "用量遥测",
  "subtitle.usage": "API 用量、成本、令牌压力、提供商分布与请求级下钻。",
  "title.activity": "运维中心",
  "subtitle.activity": "统一的活动、请求日志、提供商凭据与故障排查操作。",
  "title.projects": "项目模式控制",
  "subtitle.projects": "多智能体编排，含审批、补丁审查、验证轮次与预算。",
  "title.api-keys": "提供商凭据",
  "subtitle.api-keys": "加密的本地密钥管理与低风险连通性探测。",
  "title.settings": "工作区治理",
  "subtitle.settings": "ModelGate 的导出、保留与本地数据控制。",

  "settings.appearance": "外观",
  "settings.appearanceDesc": "选择偏好的主题与界面语言。",
  "settings.theme": "主题",
  "settings.themeDesc": "浅色或暗夜黑，切换工作区配色。",
  "settings.themeLight": "浅色",
  "settings.themeLightDesc": "日间配色",
  "settings.themeDark": "暗夜黑",
  "settings.themeDarkDesc": "夜间配色",
  "settings.language": "语言",
  "settings.languageDesc": "界面显示语言。",
  "settings.languageEnglish": "English",
  "settings.languageChinese": "简体中文",
  "settings.privacy": "隐私与数据",
  "settings.privacyDesc": "ModelGate 以本地优先。所有凭据都加密保存在本设备。",
  "settings.exportData": "导出本地数据",
  "settings.exportDataDesc": "下载包含密钥、工作区与偏好的加密 JSON 备份。",
  "settings.deleteLocalData": "删除本地数据",
  "settings.deleteLocalDataDesc": "从本设备清除所有本地存储的密钥与偏好。",
  "settings.providerKeys": "提供商 API 密钥",
  "settings.providerKeysDesc": "在 API 密钥页面集中管理所有提供商凭据。",
  "settings.openApiKeys": "打开 API 密钥",
};

const dicts: Record<Language, Dict> = { en, zh };

export function t(key: string): string {
  const lang = usePreferencesStore.getState().language;
  return dicts[lang][key] ?? dicts.en[key] ?? key;
}

export function useLanguage(): Language {
  return usePreferencesStore((state) => state.language);
}

export function useTranslation() {
  const language = useLanguage();
  return {
    language,
    t: (key: string) => dicts[language][key] ?? dicts.en[key] ?? key,
  };
}
