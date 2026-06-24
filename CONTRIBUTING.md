# Contributing

欢迎提交 Issue 和 Pull Request。

## 开发流程

1. Fork 仓库。
2. 创建功能分支。
3. 安装依赖并启动项目。
4. 修改代码或文档。
5. 运行检查。
6. 提交 PR。

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## 提交要求

- 不提交 `.env.local`、`.data/`、`.next/`、`node_modules/`。
- 不提交真实 API Key 或用户数据。
- 新增核心逻辑时尽量补充测试。
- 修改 Provider、平台解析、流水线时，需要说明影响范围。
- Demo 数据必须明确标注，不能冒充真实结果。

## Issue 建议

提交 Bug 时建议包含：

- 输入类型：链接 / 音频 / 文字稿；
- 平台：小宇宙 / Apple Podcasts / RSS / 本地文件；
- 复现步骤；
- 期望结果；
- 实际错误信息；
- 是否配置 AI / ASR。

