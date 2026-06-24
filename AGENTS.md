# AGENTS.md - PodBrief 播客速读工作台

## 项目概述

PodBrief 是一个中文播客内容提取分析系统。用户输入播客链接或上传文件，系统通过 AI 生成结构化摘要、时间轴、内容提取等分析结果。

## 技术栈

- **框架**: Next.js 16 (App Router) + TypeScript strict + pnpm
- **数据库**: SQLite + Drizzle ORM (延迟初始化，避免 build 锁定)
- **UI**: Tailwind CSS + Radix UI + lucide-react
- **测试**: Vitest
- **校验**: Zod

## 目录结构约定

```
src/
├── app/           # Next.js 路由 (pages + api)
├── lib/           # 核心业务逻辑
│   ├── platform/  # 平台识别 (小宇宙/Apple/RSS)
│   ├── transcript/# 文字稿解析 (SRT/VTT/TXT)
│   ├── ai/        # AI Provider 接口与实现
│   ├── asr/       # ASR Provider 接口与实现
│   ├── pipeline/  # 流水线编排 (7步处理)
│   ├── db/        # Drizzle Schema + SQLite 连接
│   ├── export/    # 导出格式生成
│   └── security/  # SSRF 防护 + 输入校验
├── components/    # React 组件
│   ├── ui/        # 基础 UI 组件
│   ├── home/      # 首页组件
│   ├── task/      # 任务页组件
│   ├── result/    # 结果页组件 (4个 Tab)
│   ├── history/   # 历史页组件
│   ├── layout/    # 布局组件
│   └── shared/    # 共享状态组件
└── hooks/         # React Hooks
tests/             # 测试文件 (unit/ integration/)
```

## 编码规范

- 所有 Provider 必须实现统一接口 (AIProvider / ASRProvider)
- 无 API Key 时自动使用 Demo Provider，UI 显示 "Demo 模式" 徽章
- API 密钥仅存在服务端环境变量，禁止客户端暴露
- 所有外部 HTTP 请求必须经过 SSRF 校验
- AI 返回结果必须经过 Zod Schema 校验
- 文件上传限制：音频 200MB，文字稿 10MB
- Demo 数据必须在 UI 上明确标注，不得冒充真实结果

## 环境变量

```
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=
AI_MODEL=gpt-4o-mini
ASR_API_URL=
ASR_API_KEY=
```

未配置时系统自动降级为 Demo 模式。

## 常用命令

```bash
pnpm dev          # 启动开发服务器
pnpm build        # 生产构建
pnpm lint         # ESLint 检查
pnpm typecheck    # TypeScript 类型检查
pnpm test         # 运行测试
pnpm test:watch   # 监听模式测试
```

## 注意事项

- DB 使用 Proxy 延迟初始化，避免 Next.js build 阶段 SQLite 锁定
- 外部播客封面图使用 `<img>` 而非 `next/image`（避免 remote domain 配置）
- SSE 进度流用于实时推送任务处理进度
- 流水线 7 个步骤：平台识别 → 元数据 → 查找文字稿 → 音频转写 → 文字稿处理 → AI 分析 → 生成结果
