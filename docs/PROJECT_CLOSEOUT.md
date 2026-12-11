# ModelGate 项目结项

**状态：On Hold（暂停开发）**

**结项日期：2026-12-11**

**范围：原始 ModelGate 仓库 `kekepepe/ModelGate`**

## 初心与停止开发的原因

ModelGate 的初心是把手上多个 AI Coding Plan 接进同一个工作台，让不同模型像开发团队一样分工，一起完成一个项目。一个模型可以拆解任务，其他模型分别承担前端、后端、测试或文档，随后由独立角色审查和汇总。统一模型接入、调用对比、日志和用量是支撑这套协作的底层能力。

项目最初从本地单用户工作台起步，用 Model Registry、能力标签、参数 schema 和 Provider Adapter 隔离各家模型的接口差异。Project Mode 在此基础上采用编排器与 Worker 的结构，引入人工审批、预算、产物和停止条件。补丁、测试结果和运行记录给用户提供了审查每一步的依据。

项目发起人决定结项，因为 Orca、T3 Code 等成熟产品已经覆盖了多 AI 编码协作这一核心需求，继续独立建设同类工具的必要性降低。**On Hold** 表示本轮主动开发到此结束，保留代码、历史和设计决策，恢复开发需另行决定。

## 已实现

| 能力 | 结项快照中的实现 |
| --- | --- |
| 模型接入 | 小米 MiMo、MiniMax、火山引擎 Coding Plan 的接入配置与协议适配。模型按输入、输出和任务类型过滤，前端按 schema 渲染参数。API Keys 页面支持加密保存、测试和清除，后期加入自定义 Provider 与模型管理。 |
| 聊天与实验 | SSE 聊天、取消、历史会话持久化、多轮上下文、预算裁剪、长对话摘要，包含编码、代码审查、文档分析和 Prompt 优化等任务。同一输入可并行比较最多三个模型。 |
| 文件与生成 | 文件上传、解析、预览和上下文注入，支持视觉的模型可接收图片。Seedance 异步生成有代码路径，使用 `ENABLE_SEEDANCE` 开关，默认关闭。 |
| 多模型协作 | Project Mode 支持 Intake、Planner、Worker、Supervisor、Integrator 和可选 Verifier。包含任务拆分、审批、按角色选模型、预算、运行记录、产物和停止原因。Patch Mode 可审查和应用补丁，Controlled Auto 的 MVP 可运行本地测试，并按反馈有限轮重试。 |
| 用量与界面 | Activity 与 Usage 提供请求记录、错误及用量视图。最后的本地改动包含分页、图表调整、主题和语言偏好。主题主要覆盖外壳和共享组件，中英文切换覆盖导航、顶栏和设置页等界面。 |

实现索引见 [Provider API](../apps/server/app/api/providers.py)、[Chat API](../apps/server/app/api/chat.py)、[生成运行时](../apps/server/app/services/generation_runtime.py)、[Project Runtime](../apps/server/app/services/project_runtime/) 和 [前端路由](../apps/web/src/app/)。

## 尚未实现与待验证

| 项目 | 结项时的边界 |
| --- | --- |
| Chat 与 Project Workspace 打通 | 项目与会话关联、从会话生成任务或决策、跨会话/跨运行复用项目记忆，仍停留在规划。计划中的 V3.6 指此项，开发记录里的 V3.6 Settings 指已实现的外观与语言设置。 |
| 更完整的任务运行和隔离 | 单个 Worker 的取消与重做、Controlled Auto 的跨进程队列和专用补丁沙箱仍是待办。现有 Controlled Auto 使用进程内编排与本地测试，取消的基本粒度是整个 run。 |
| 额度和存储扩展 | 每家 Provider 多 Key 轮转与单 Key 配额未做。存储层预留适配接口，当前实现为本地文件系统。 |
| 部署范围 | 多用户登录、团队权限、托管 SaaS、兼容 OpenAI 的入站代理、MCP Server、云端同步 API Key 均留在本版本范围之外。 |
| 集成验收 | 真实后端与真实数据库的完整浏览器套件、真实厂商调用及 Seedance 端到端链路仍需专项验收。历史检查见开发记录。 |

## 结项复核

- 在隔离快照运行前端类型检查与 ESLint。类型检查通过，ESLint 为 0 错误、4 条已有警告。
- 全量 pytest 为 315 通过、32 跳过、4 失败、8 错误。其中 3 个失败和 8 个初始化错误发生在 PostgreSQL 连接环节。本次运行环境禁止该连接。另一条断言匹配前端的 `api-key` 字样，结项前提交中也有相同匹配。
- 本次没有重跑浏览器 E2E 或真实厂商链路。

## 保留版本

| 参照 | 标识 |
| --- | --- |
| GitHub 结项标签 | `on-hold-2026-12-11-github`，包含最终开发快照、结项说明及 GitHub 原有的 MIT LICENSE |
| 本地结项归档标签 | `on-hold-2026-12-11`，包含最终开发快照和结项文档 |
| 最终开发快照 | `9352924523d3c676bcedf6bd87e22e37794097fd`，保存结项前 17 个已修改文件与 3 个未跟踪文件 |
| 结项前的本地 HEAD | `92193846043b13b0882d8211170b26b99c543259` |
| 历史 Git 标签 | `v0.1.0` → `e418fd132d9ec4b0b7e16751ab0fc7ddaeb84141`，保留原指向和该提交中的 MIT LICENSE |

归档收录版本库内容和上述本地开发改动。运行环境文件、API Key、数据库、上传文件、缓存和 Git 忽略的本地草稿保留在原工作目录。

## 设计和开发记录

- [第一版范围与开发决策](00-项目概览/第一版范围与开发决策.md) · [产品需求](01-产品需求/产品需求文档.md) · [架构总览](02-技术设计/ArchitectureOverview.md)
- [Project Mode 实施计划](04-开发管理/ProjectMode实施计划.md) · [Playground 分阶段计划](04-开发管理/PlaygroundChat化改造分阶段计划.md)
- [设计决策](04-开发管理/设计决策.md) · [进度跟踪](04-开发管理/进度跟踪.md) · [历史任务清单](04-开发管理/任务清单.md) · [测试与验收清单](04-开发管理/Phase9测试与验收清单.md)

相关项目 ModelGate Agent Studio 有独立仓库和版本历史，本次结项范围为原始 ModelGate。
