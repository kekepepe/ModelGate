# Redesign 全量上线 + 自定义供应商实时联动计划

> 编辑日期：2026-06-16
> 状态：计划已确认（用户批准），未开始实施
> 关联：`docs/04-开发管理/进度跟踪.md`、`docs/04-开发管理/设计决策.md`、`docs/04-开发管理/任务清单.md`

## 上下文

重设计的视觉外壳目前仅作为静态原型存在于 `/ui-redesign`（`apps/web/src/components/redesign/modelgate-redesign-prototype.tsx`）。所有真实页面（`/`、`/workspace`、`/models`、`/usage`、`/activity`、`/api-keys`、`/projects`、`/projects/[id]`、`/settings`）仍然使用旧的 `AppShell` + `PageHeader` 风格。本计划目标：

1. 用 redesign 视觉外壳替换主程序，旧前端可删除，路由与后端调用全部保留。
2. 让自定义供应商成为真正的后端概念 —— 添加一个 key（或自定义供应商）后，Workspace、Models、API Keys、Usage、Activity 等页面立即更新，并且 chat 路由可达。
3. 把 redesign mock 的所有功能（overview 指标、capability 卡片、热力图、模型对比、活动诊断、侧边栏供应商点、设置导出/删除等）落到真实数据上，尽可能复用已有真实组件。

用户确认范围：**原地换皮**（保留现有路由，只换视觉外壳）+ **自定义供应商深度集成** + **Projects 仅外壳换皮**（保留 ReactFlow DAG / Inspector / ArtifactDrawer 当前交互）+ **redesign 设计的所有功能全部落地**。

---

## A. 后端 — 让自定义供应商/模型成为一等公民

### A.1 数据库 schema（Alembic 0009）

为两张表新增 `source` 列以区分种子数据 vs 用户数据，外加可变字段：

- `providers`：`source: str NOT NULL DEFAULT 'seed'`（取值 `'seed' | 'user'`）；现有行启动时从 `configs/providers.json` 回填为 `'seed'`。
- `models`：`source: str NOT NULL DEFAULT 'seed'`。

不动外键。`provider.id` / `model.id` 仍是 string PK；用户创建的行使用 `user-<uuid7>` 形式 id，避免与种子 slug 冲突。

### A.2 ModelRegistry：DB 优先，JSON 仅为种子

`apps/server/app/services/model_registry.py` 当前用 `cached_property` 一次读取 JSON，`sync_registry_to_db` 仅在启动时种子化。改为：

- **启动时**：保留 `sync_registry_to_db(registry, session)` 用于种子写入（`source='seed'`，幂等 upsert）。
- **运行时**：`providers` / `models` 不再是 `cached_property` over JSON —— 改为每次调用读 DB，加进程内小 TTL 缓存（约 5 秒）+ `invalidate()` 方法用于写后失效。`get_model`、`get_provider` 等调用点保持不变。
- 所有变更端点在 `db.commit()` 之后调用 `model_registry.invalidate()`，下次 `GET /providers` 立即反映变更。

### A.3 新增端点（`apps/server/app/api/providers.py` + `apps/server/app/api/models.py`）

- `POST /api/providers` —— body：`{ name, baseUrl, adapter, metadata?, models: [{ id?, displayName, providerModelName, contextWindow?, maxOutputTokens? }] }`。返回创建的 provider + models（envelope `{"data": {...}}`）。Adapter 必须是已注册适配器（`openai_compatible` | `anthropic_compatible` | `volcengine_seedance`）；自定义 baseUrl 持久化到 `providers.base_url`。
- `PATCH /api/providers/{id}` —— 编辑 `name` / `baseUrl` / `adapter` / `enabled` / `metadata`。**若 `source='seed'` 返回 409**，防止用户覆写出厂配置；用户仍可通过现有 `PUT /key` 给种子 provider 挂 key。
- `DELETE /api/providers/{id}` —— 仅当 `source='user'` 且无任何历史 runs/usage_logs 引用（FK 守门）；级联删除 user models + secret。种子 provider 同样返回 409。
- `POST /api/providers/{id}/models` —— body：模型条目数组；强制 `provider_id={id}`、`source='user'`、默认 `runtime='chat'`、默认 `taskTypes=['chat']`、默认 `inputTypes=['text']`、默认 `outputTypes=['text']`、`params_schema_id='openai_chat_v1'`（OpenAI 兼容）或 `'anthropic_chat_v1'`（Anthropic 兼容）。这些 schema 已存在于 `configs/param-schemas.json`。
- `DELETE /api/models/{id}` —— 仅当 `source='user'` 且无历史引用。
- 扩展 `serialize_provider`：返回 `baseUrl`、`source`、完整 `metadata`（前端用于在卡片上显示当前请求 endpoint）—— 校验无安全回归（metadata 当前不含 secret）。`serialize_model` 也加 `source`。

`POST /providers/{id}/test` 行为不变；新建的自定义 provider 第一个 user model 通过 `_pick_probe_model`（已选第一个启用的 chat model）成为探针目标。

### A.4 测试

新增 `tests/test_provider_crud_phase25.py`：

- 创建带 2 个 model 的自定义 provider → `GET /providers` + `GET /models` 中可见，`keySource` 为 `null`。
- PUT key → `configured: true`；`POST /test` 返回 `ok` 或 `auth_failed`/`unreachable` 之一（不是 `no_chat_model`）。
- PATCH 种子 provider → 409。
- DELETE 无引用的自定义 provider → 204；有引用 → 409。
- 自定义 model 经 `chat_runtime` mock 可用（mock adapter `chat` 方法，断言 provider/model 从 DB 解析）。
- 全部使用自包含 SQLite fixture（无 Postgres），符合 CLAUDE.md。

---

## B. 前端 — 把真实数据折进 redesign 视觉外壳

### B.1 把 redesign 原语抽成可复用 kit

把视觉外壳从 prototype 文件抽出，让每个路由都能组合使用：

- 新增 `apps/web/src/components/shell/redesign-shell.tsx` —— 抽出 `PrototypeSidebar`、`PrototypeTopbar`、渐变/网格背景、移动端抽屉、侧边栏折叠持久化（`SIDEBAR_STORAGE_KEY`）、`Screen` 包装器。替换 `apps/web/src/components/layout/app-shell.tsx`。
- 新增 `apps/web/src/components/shell/surface.tsx` —— `Surface`、`StatusPill`、`ActionButton`、`MetricCard`、`CapabilityCard`、`SectionHeader`、`RuntimeBadge`、`MiniStat`、`InfoRow`、`DataTable`、`BarMock`（把 `Heatmap` 重命名为 `ProviderHeatmap` 并参数化）、tones 表。纯展示，无数据。

`apps/web/src/app/layout.tsx` 把 `AppShell` 换成 `RedesignShell`。redesign 侧边栏成为唯一侧边栏；现有导航条目已经覆盖所有真实路由（Overview、Playground=Workspace、Models、Usage、Activity、Projects、API Keys、Settings）。

侧边栏 footer 的供应商状态点订阅现有 `["providers"]` query（`AppShell` 已用），不需要新增数据线。

### B.2 真实路由内容下沉到新外壳

每个路由保留全部 TanStack queries + Zustand store + mutations，仅替换包装 JSX（删 `PageHeader`、把容器 div 换成 `Surface`，替代 `rounded-lg border bg-card`）。Topbar 标题/副标题/搜索/操作来自已有的 `screenCopy[active]` + `topbarConfig[active]`。

| 路由 | 真实组件 | 改动 |
|---|---|---|
| `/` | `components/overview/overview-page.tsx` | 统计用 `MetricCard` 包；capability grid 用 `CapabilityCard`；provider matrix 用 `StatusPill`；recent runs 用 `DataTable`；mock `BarMock` 替换为 `/usage` 已有的真实 Recharts daily-trend 图。 |
| `/workspace` | `components/workspace/workspace-shell.tsx` | 去掉 `PageHeader`。复用 redesign Playground 三栏布局（conversation 侧栏 + chat + tools 面板）。真实 `ChatWorkspace`、`ConversationSidebar`、`ModelSelectorRow`、`ParamsPopover`、`PromptTemplatePopover`、`CompareDrawer` 接到 slot 上。`useWorkspaceQueries` hook 不动。 |
| `/models` | `components/models/model-management.tsx` | `MetricCard` 行（启用数 / 大上下文 / Compare 数）；`Surface` 包裹注册表；`Surface` 包裹 compare 三列对话框（已存在）。 |
| `/usage` | `components/usage/usage-page.tsx` | 卡片 chrome 换 `Surface`；保留全部 Recharts 与现有 `UsageHeatmap`（redesign 的 mock 热力图被真实热力图替代）。 |
| `/activity` | `components/activity/activity-page.tsx` | 双列 `minmax(0,1fr) 420px` 布局（按 redesign）。左 = 真实可过滤表格（已有）；右上 = 基于选中 request log 的真实 failure-diagnosis 卡；右下 = 新 `LatencyWindowCard`（取 `GET /usage/daily?range=1d` 或 `request_logs` 聚合）。 |
| `/api-keys` | 新建 `components/api-keys/api-keys-page.tsx`（替换旧 client） | 完整 ccswitch 网格（来自 prototype），但读 `["providers"]` + `["models"]`，写真实 mutation：`POST /providers`、`PATCH /providers/:id`、`PUT /providers/:id/key`、`DELETE /providers/:id/key`、`POST /providers/:id/models`、`DELETE /models/:id`、`POST /providers/:id/test`。`PRESET_PROVIDERS` 常量保留为 "Add from preset" 选择器（预填创建表单，不再是数据源）。每次 mutation 成功：`queryClient.invalidateQueries` 同时失效 `["providers"]` + `["models"]` + `["model-recommendations"]` + `["history-runs"]`。**这是「填 key 后所有 model 页面跟随刷新」的核心枢纽。** |
| `/projects` | `app/projects/page.tsx` | 列表卡片用 `Surface` 包；tile 计数用 `MetricCard`。 |
| `/projects/[id]` | `app/projects/[id]/page.tsx` | 仅外层包装 —— `AgentBoard`（ReactFlow）、`AgentRunInspector`、`AgentRunTable`、`TaskTreeApproval`、`BudgetMeter`、`ArtifactDrawer` 不动。 |
| `/settings` | `components/settings/settings-client.tsx` | 双 `Surface` 布局（来自 redesign Settings 屏）；现有 `ExportModal`/`DeleteModal` 复用。 |

### B.3 前端类型 + API client

- `apps/web/src/types/model.ts` —— `Provider` 加 `baseUrl`、`source`；`ModelInfo` 加 `source`。
- `apps/web/src/lib/api.ts` —— 新增 `providerApi.create`、`providerApi.update`、`providerApi.delete`、`providerApi.createModels`、`modelApi.delete`。复用现有 `getData`/`postData`/`putData`/`deleteData` envelope 帮手。
- `["providers"]` 与 `["models"]` query key 已被全站使用，无需新增 key 即可实现实时联动。

### B.4 删除旧前端（最后一步）

路由迁移完成且 `npm run build` 绿之后：

- 删除 `apps/web/src/components/layout/app-shell.tsx`、`sidebar.tsx`、`page-header.tsx`（不再被引用）。
- 删除 `apps/web/src/app/ui-redesign/page.tsx`、`apps/web/src/components/redesign/modelgate-redesign-prototype.tsx`。
- 全局扫描引用，应只剩已迁移路由。

---

## C. Stage 拆解

| Stage | 范围 | 验证 |
|---|---|---|
| 0 | 重读 README/CLAUDE / 三份跟踪文档；记录 D-2026-06-16-02。 | grep |
| 1 | 后端：Alembic 0009（`source` 列）；启动路径回填 `'seed'`。 | `tests/test_provider_crud_phase25.py` 部分（schema 阶段） |
| 2 | 后端：registry DB-first 读 + `invalidate()`；serializer 加 `baseUrl`/`source`。 | 全套 pytest 绿（51/51 + 新增） |
| 3 | 后端：新端点 `POST /providers`、`PATCH /providers/:id`、`DELETE /providers/:id`、`POST /providers/:id/models`、`DELETE /models/:id`。 | 新 pytest 100% 绿 |
| 4 | 前端：抽 `redesign-shell` + `surface` kit。 | `tsc --noEmit`、`lint`、`build` |
| 5 | 前端：`app/layout.tsx` 切换到 `RedesignShell`；侧边栏供应商点接通。 | 手测 `/workspace` 仍可加载；`tsc`/`lint`/`build` |
| 6 | 前端：重写 `/api-keys` 页面（真实 mutation + 预设选择器 + 自定义抽屉 + 模型列表编辑器 + test 由 mock 转真实）。新增 Playwright spec：「创建自定义 provider → 模型出现在 /models query」。 | `tsc`/`lint`/`build` + Playwright 绿 |
| 7 | 前端：换肤 `/`、`/models`、`/usage`、`/activity`、`/projects`、`/projects/[id]`、`/settings`（仅视觉，不改行为）。 | 各路由手测 + 既有 Playwright 通过 |
| 8 | 前端：`/workspace` 迁到 redesign Playground 布局。 | `chat-mvp.spec.ts` + `chat-send-prompt.spec.ts` 绿 |
| 9 | 清理：删 `app-shell.tsx`、`sidebar.tsx`、`page-header.tsx`、`/ui-redesign`。最终 `tsc`/`lint`/`build`/全套 pytest。 | 绿 |

每个 stage 都更新 `docs/04-开发管理/进度跟踪.md` + `任务清单.md`；B.1、B.2、A.1、A.3 各在 `docs/04-开发管理/设计决策.md` 留一条编号条目。

## D. 关键文件

后端：

- `apps/server/app/db/models.py`（加 `source`）
- `apps/server/alembic/versions/0009_add_source_to_providers_and_models.py`（新）
- `apps/server/app/services/model_registry.py`（DB-first 读 + invalidate）
- `apps/server/app/api/providers.py`、`apps/server/app/api/models.py`（新端点 + serializer 字段）
- `apps/server/app/core/startup.py`（启动时种子回填）
- `tests/test_provider_crud_phase25.py`（新）

前端：

- `apps/web/src/components/shell/redesign-shell.tsx`、`surface.tsx`（新，从 prototype 抽出）
- `apps/web/src/app/layout.tsx`（换 shell）
- `apps/web/src/components/api-keys/api-keys-page.tsx`（重写）
- `apps/web/src/lib/api.ts`（新 mutation）
- `apps/web/src/types/model.ts`（扩字段）
- `apps/web/src/components/{overview,workspace,models,usage,activity,projects,settings}/*`（仅视觉换肤）
- `apps/web/e2e/api-keys-custom-provider.spec.ts`（新）
- 删除：`apps/web/src/components/layout/{app-shell,sidebar,page-header}.tsx`、`apps/web/src/app/ui-redesign/`、`apps/web/src/components/redesign/`。

## E. 端到端验证

1. `cd apps/server && PYTHONPATH=apps/server alembic upgrade head` —— migration 顺利应用。
2. 仓库根：`PYTHONPATH=apps/server pytest tests/` —— 后端全套（含新 `test_provider_crud_phase25.py`）通过。
3. `apps/web/`：`npm run lint`（0 错）、`npx tsc --noEmit`（0 错）、`npm run build`（12 路由静态预渲染）。
4. `apps/web && npm run e2e -- chat-mvp chat-send-prompt api-keys-custom-provider` —— 绿。
5. 手测 `http://localhost:3003/`：
   - 侧边栏 = redesign 视觉；各路由间导航正常。
   - `/api-keys` → 「Add Custom Provider」 → 填 baseUrl、adapter=openai_compatible、贴 API key、加 2 个 model id → save。
   - 不刷新，转到 `/models`，两个新模型都出现；`/workspace` 模型选择器中也能看到；`/usage` 在累积 run 后会显示。
   - 对种子 provider PATCH 时，409 内联提示。
   - 侧边栏供应商点立即反映新 provider 的 `configured` 状态。

## F. 风险与缓解

- **写后缓存失效**：每次新 mutation 服务端调用 `model_registry.invalidate()`，**同时**前端必须同时失效 `["providers"]` + `["models"]`，两者必须配套，否则页面会漂移。测试显式断言。
- **种子保护**：种子 provider 的 PATCH/DELETE 一律 409，避免用户破坏出厂配置；key 的 PUT/DELETE（既有 `/key`）对种子和用户 provider 均允许。
- **Adapter 兼容**：仅接受已在 `app/providers/__init__.py` 注册的适配器 —— `volcengine_seedance` 允许，但 chat-runtime 探针走它现有的 GET-task probe；UI 在 chat 路径用 runtime 字段把它过滤掉，避免用户误选用于 chat。
- **Workspace 迁移**：现有 `useWorkspaceQueries` hook 与当前布局耦合较紧。Stage 8 仅把 JSX 移入 redesign Playground 外壳 —— 不动 hook、不加新 query key —— 保证 streaming/cancel/对话切换全部继续工作。
- **旧布局删除排序**：删除是最后一步 —— 中途回退只会影响单一路由，不会影响整个 app。
