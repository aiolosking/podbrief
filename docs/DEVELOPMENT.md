# Development

## 安装

```bash
pnpm install
```

## 本地开发

```bash
pnpm dev
```

访问 [http://localhost:3000](http://localhost:3000)。

## 质量检查

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## 新增 AI Provider

1. 在 `src/lib/ai/provider.ts` 查看统一接口。
2. 在 `src/lib/ai/` 下新增 Provider 实现。
3. 在 `src/lib/ai/factory.ts` 中加入路由逻辑。
4. 用 Zod Schema 校验模型输出。
5. 添加或更新单元测试。

## 新增 ASR Provider

1. 在 `src/lib/asr/provider.ts` 查看统一接口。
2. 在 `src/lib/asr/` 下新增 Provider 实现。
3. 如果服务支持 URL 转写，实现 `transcribeFromUrl`。
4. 在 `src/lib/asr/factory.ts` 中加入识别逻辑。
5. 在 `src/lib/asr/config.ts` 中补充配置校验。
6. 添加连接测试和单元测试。

## 新增播客平台解析

1. 在 `src/lib/platform/types.ts` 查看统一元数据类型。
2. 新增平台解析器。
3. 在 `src/lib/platform/detector.ts` 中加入识别规则。
4. 确保所有外部请求经过 SSRF 校验。
5. 添加平台解析单元测试。

## 测试目录

```text
tests/
├── setup.ts
└── unit/
    ├── ai-json-response.test.ts
    ├── apple-podcasts.test.ts
    ├── asr-config.test.ts
    ├── platform-detector.test.ts
    ├── ssrf-guard.test.ts
    └── ...
```

## 开发注意事项

- 不要把 API Key 写入源码、文档或测试快照。
- 不要提交 `.data/`、`.env.local`、`.next/`、`node_modules/`。
- 外部 URL 访问必须使用安全校验。
- Demo 模式必须明确标注，不能冒充真实 AI 结果。
- 修改流水线后，需要覆盖成功、失败、重试和边界情况。

