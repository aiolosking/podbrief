# Architecture

PodBrief 使用 Next.js App Router 构建，核心逻辑集中在 `src/lib`。系统围绕一个长任务流水线运行：从播客链接或文件输入开始，最终产出结构化分析结果。

## 高层流程

```text
User Input
  ├─ Podcast URL
  ├─ Audio File
  └─ Transcript File
        │
        ▼
Pipeline Orchestrator
        │
        ├─ 1. Detect platform
        ├─ 2. Fetch metadata
        ├─ 3. Find public transcript
        ├─ 4. Fetch/transcribe audio
        ├─ 5. Split and normalize transcript
        ├─ 6. Analyze with AI
        └─ 7. Persist and render result
```

## 目录职责

```text
src/app
├── page.tsx                 # 首页
├── (podcast)/task/[id]      # 任务进度页
├── (podcast)/result/[id]    # 结果页
├── (podcast)/history        # 历史页
└── api                      # 任务、设置、导出等 API

src/components
├── home                     # 首页输入和最近记录
├── task                     # 进度追踪
├── result                   # 四个结果 Tab
├── settings                 # AI/ASR 设置
└── shared                   # 通用状态组件

src/lib
├── platform                 # 平台识别和元数据解析
├── transcript               # TXT/SRT/VTT 解析与切分
├── asr                      # ASR Provider
├── ai                       # AI Provider 和结构化输出
├── pipeline                 # 任务编排
├── db                       # SQLite + Drizzle
├── export                   # 导出文件生成
└── security                 # SSRF 和输入校验
```

## Pipeline

流水线状态由 `src/lib/pipeline/orchestrator.ts` 管理。每一步都会写入任务状态，并通过 SSE 推送到前端。

### 1. 平台识别

`src/lib/platform/detector.ts` 负责识别输入类型：

- 小宇宙；
- Apple Podcasts；
- RSS；
- 文件上传；
- 不支持的 URL。

### 2. 元数据获取

平台解析器负责输出统一的 Episode Metadata：

- 标题；
- 节目名；
- 作者；
- 封面；
- 简介；
- 发布时间；
- 音频 URL。

### 3. 文字稿查找

系统优先使用公开文字稿或用户上传文字稿。这样可以减少转写成本，也能提升分析稳定性。

### 4. 音频转写

没有文字稿时，系统调用 ASR Provider。

Provider 接口定义在 `src/lib/asr/provider.ts`：

- `transcribe(buffer, mimeType)`：适合上传音频或需要先下载音频的服务；
- `transcribeFromUrl(url)`：适合千问 filetrans 这类可直接处理公开音频 URL 的服务。

### 5. 文字稿处理

文字稿会经过：

- 格式解析；
- 长段拆分；
- 时间戳归一化；
- chunk 切分；
- 存储。

相关文件：

- `src/lib/transcript/srt-parser.ts`
- `src/lib/transcript/vtt-parser.ts`
- `src/lib/transcript/txt-parser.ts`
- `src/lib/transcript/text-splitter.ts`
- `src/lib/transcript/splitter.ts`

### 6. AI 分析

AI Provider 负责将文字稿转换为结构化结果。输出会经过 Zod Schema 校验，避免模型返回不可用 JSON。

相关文件：

- `src/lib/ai/provider.ts`
- `src/lib/ai/openai-provider.ts`
- `src/lib/ai/demo-provider.ts`
- `src/lib/ai/schemas.ts`
- `src/lib/ai/json-response.ts`

### 7. 结果生成

分析结果写入 SQLite，前端结果页按 Tab 展示：

- summary；
- timeline；
- extraction；
- transcript。

## 数据存储

PodBrief 使用 SQLite，本地数据库默认位于 `.data/`。

`.data/` 是运行时数据目录，不应提交到 GitHub。

## 实时进度

任务页通过 SSE 获取进度更新：

- 前端 Hook：`src/hooks/use-task-stream.ts`
- 后端任务状态：`src/lib/pipeline/orchestrator.ts`

这种设计可以让长播客处理过程保持透明。

## Provider 设计

AI 和 ASR 都采用 Provider 模式：

- 未配置 API Key 时走 Demo Provider；
- 配置 OpenAI-compatible 服务时走真实 Provider；
- 不同厂商差异在 Provider 内部隔离；
- 上层流水线不关心具体厂商实现。

