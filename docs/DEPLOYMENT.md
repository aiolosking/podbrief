# Deployment

PodBrief 是 Next.js 应用，可以部署到支持 Node.js 的环境。

## 本地生产模式

```bash
pnpm install
pnpm build
pnpm start
```

默认访问地址：

```text
http://localhost:3000
```

## 环境变量

生产环境需要配置：

```env
AI_BASE_URL=
AI_API_KEY=
AI_MODEL=
ASR_API_URL=
ASR_API_KEY=
ASR_MODEL=
```

详见 [CONFIGURATION.md](CONFIGURATION.md)。

## 数据目录

SQLite 数据库和上传文件默认存储在 `.data/`。

部署时需要注意：

- `.data/` 需要可写；
- Serverless 环境的临时文件系统可能不适合持久化 SQLite；
- 如果部署到 Vercel，建议评估是否要换成外部数据库和对象存储；
- 上传大音频时需要关注平台请求体大小限制和超时限制。

## Vercel 注意事项

这个项目可以构建为 Next.js 应用，但完整长音频处理对 Serverless 不一定友好：

- ASR 任务可能耗时较长；
- 音频下载和转写可能超过函数超时；
- SQLite 本地文件不适合作为长期持久化；
- 大文件上传可能受限。

如果要正式部署，建议：

1. 将数据库迁移到托管数据库；
2. 将上传文件放到对象存储；
3. 将长任务拆到队列/Worker；
4. ASR 优先使用异步文件转写服务；
5. 前端继续通过 SSE 或轮询展示进度。

## Node Server 部署

如果使用 VPS、Docker 或长期运行的 Node Server：

- 确保 `.data/` 目录持久化；
- 通过反向代理配置上传大小限制；
- 配置 HTTPS；
- 将 API Key 放在环境变量或密钥管理系统中。

## 发布前检查

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

确认以下内容不会被提交或部署泄露：

- `.env.local`
- API Key
- `.data/`
- 本地上传文件
- 构建缓存

