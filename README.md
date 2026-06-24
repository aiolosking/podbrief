# PodBrief

> 粘贴一期播客，几分钟读完一小时内容。

PodBrief 是一个中文播客内容提取与分析系统。它支持小宇宙、Apple Podcasts、RSS 链接、本地音频和文字稿文件，通过 AI/ASR 将长播客转换成结构化摘要、时间轴、核心观点、内容提取和可导出的创作素材。

项目背景来自文章《[我用Qwen-3.7-max做了个播客筛选器，成就感拉满！](https://mp.weixin.qq.com/s/AW9P4APnedvUOiNz2kEtdA)》。文章里提出的核心问题是：能不能在投入一小时听播客之前，先快速知道这一期讲了什么、有没有核心观点、值不值得听。PodBrief 就是围绕这个场景整理出的可运行版本。

这个项目适合用来：

- 快速判断一期播客是否值得完整收听；
- 为公众号、小红书、视频脚本整理播客选题；
- 把长音频转成可检索、可复用的文字资料；
- 作为 Next.js + AI Provider + ASR Provider 的完整工程案例。

## 功能亮点

- **多来源输入**：支持小宇宙、Apple Podcasts、RSS、本地音频、TXT/SRT/VTT 文字稿。
- **7 步处理流水线**：平台识别 → 节目资料 → 文字稿查找 → 音频转写 → 文本清洗 → AI 分析 → 结果生成。
- **结构化分析结果**：速读摘要、时间轴、内容提取、完整文字稿四个视图。
- **AI/ASR 可配置**：支持 OpenAI-compatible 文本模型，支持 Whisper-compatible ASR 与千问 ASR。
- **实时进度展示**：通过 SSE 展示每一步处理状态，长任务不会“黑盒等待”。
- **历史记录与重试**：保留分析历史，失败任务可以重新执行。
- **多格式导出**：Markdown、JSON、文字稿、时间轴、公众号选题、社交媒体文案。
- **Demo 模式**：未配置 API Key 时仍可体验产品流程。
- **安全防护**：外部 URL 请求经过 SSRF 防护，API Key 不进入客户端。

## 效果预览

项目包含完整的本地 Demo 模式。未配置 API Key 时也可以启动应用，体验首页输入、任务进度、结果页、历史记录和导出流程。

## 技术栈

- **Framework**: Next.js 16 App Router + React 19
- **Language**: TypeScript strict
- **Database**: SQLite + Drizzle ORM
- **UI**: Tailwind CSS 4 + Radix UI + lucide-react
- **Validation**: Zod
- **Realtime**: Server-Sent Events
- **Tests**: Vitest + Testing Library
- **Package Manager**: pnpm

## 快速开始

### 环境要求

- Node.js 18+
- pnpm 8+

### 安装依赖

```bash
git clone https://github.com/aiolosking/podbrief.git
cd podbrief
pnpm install
```

### 配置环境变量

```bash
cp .env.example .env.local
```

最小配置可以留空，此时系统进入 Demo 模式。

如果需要真实 AI 分析，配置文本模型：

```env
AI_BASE_URL=https://api.deepseek.com/v1
AI_API_KEY=sk-your-api-key
AI_MODEL=deepseek-chat
```

如果需要真实音频转写，配置 ASR：

```env
ASR_API_URL=https://api.openai.com/v1
ASR_API_KEY=sk-your-api-key
ASR_MODEL=whisper-1
```

更多配置见 [docs/CONFIGURATION.md](docs/CONFIGURATION.md)。

### 启动开发服务器

```bash
pnpm dev
```

访问 [http://localhost:3000](http://localhost:3000)。

## 使用流程

1. 在首页粘贴播客链接，或上传音频/文字稿文件。
2. 系统自动识别平台并获取节目资料。
3. 优先查找公开文字稿；没有文字稿时调用 ASR 转写音频。
4. 清洗并切分长文字稿。
5. 调用大模型生成结构化分析结果。
6. 在结果页查看摘要、时间轴、内容提取和完整文字稿。
7. 导出 Markdown、JSON、公众号选题或社交媒体文案。

## 支持的输入

| 类型 | 支持情况 | 说明 |
| --- | --- | --- |
| 小宇宙链接 | 支持 | 解析公开分享页元数据，音频/文字稿能力取决于页面可访问性 |
| Apple Podcasts 链接 | 支持 | 解析节目和单集信息 |
| RSS 链接 | 支持 | 解析标准播客 RSS Feed |
| 本地音频 | 支持 | MP3 / M4A / WAV / OGG，需配置 ASR |
| 文字稿文件 | 支持 | TXT / SRT / VTT |

## 分析结果

结果页包含四个核心视图：

- **速读摘要**：一句话总结、三分钟摘要、核心观点、适合人群、是否值得听。
- **时间轴**：按章节组织播客内容，保留时间戳。
- **内容提取**：人物、书籍、产品、数据案例、金句、行动建议、争议观点、选题建议等。
- **完整文字稿**：支持搜索、高亮和段落复制。

## 常用命令

```bash
pnpm dev          # 启动开发服务器
pnpm build        # 生产构建
pnpm start        # 启动生产服务器
pnpm lint         # ESLint 检查
pnpm typecheck    # TypeScript 类型检查
pnpm test         # 运行测试
pnpm test:watch   # 监听模式运行测试
```

## 项目结构

```text
src/
├── app/              # 页面路由与 API 路由
├── components/       # React 组件
├── hooks/            # 客户端 Hooks
└── lib/
    ├── ai/           # AI Provider 与结构化分析
    ├── asr/          # ASR Provider 与音频转写
    ├── db/           # SQLite + Drizzle
    ├── export/       # 导出格式
    ├── pipeline/     # 7 步处理流水线
    ├── platform/     # 播客平台解析
    ├── security/     # SSRF 与输入校验
    └── transcript/   # 文字稿解析、切分与清洗

tests/
└── unit/             # 单元测试
```

更详细的架构说明见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 文档

- [配置说明](docs/CONFIGURATION.md)
- [系统架构](docs/ARCHITECTURE.md)
- [开发指南](docs/DEVELOPMENT.md)
- [部署说明](docs/DEPLOYMENT.md)
- [安全说明](docs/SECURITY.md)
- [贡献指南](CONTRIBUTING.md)
- [修改记录](CHANGELOG.md)

## Demo 模式说明

未配置 API Key 时，PodBrief 会自动使用 Demo Provider：

- 可以体验页面流程、任务状态、结果页结构和导出功能；
- AI 分析是模板数据，不代表真实播客分析；
- 没有公开文字稿的真实播客需要配置 ASR，或手动上传文字稿；
- UI 会明确显示 Demo 模式，不会冒充真实结果。

## 安全提醒

- 不要提交 `.env.local`。
- 不要将真实 API Key 写入 README、Issue 或截图。
- `.data/` 是本地数据库和上传文件目录，不应提交到 GitHub。
- 外部音频 URL、RSS URL 都应经过 SSRF 防护。

## License

MIT License. See [LICENSE](LICENSE) for details.
