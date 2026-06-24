# Configuration

PodBrief 可以在 Demo 模式下直接运行，也可以接入真实 AI/ASR 服务。

## 配置文件

复制环境变量模板：

```bash
cp .env.example .env.local
```

`.env.local` 只保存在本地，已被 `.gitignore` 排除。不要提交真实 API Key。

## AI 文本模型

AI 配置用于生成播客摘要、时间轴、观点提取和创作建议。

```env
AI_BASE_URL=
AI_API_KEY=
AI_MODEL=gpt-4o-mini
```

### 常见 OpenAI-compatible 服务

| 服务商 | AI_BASE_URL | AI_MODEL 示例 |
| --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| Moonshot/Kimi | `https://api.moonshot.cn/v1` | `moonshot-v1-128k` |
| 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-turbo` |
| 智谱 AI | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` |
| 硅基流动 | `https://api.siliconflow.cn/v1` | `deepseek-ai/DeepSeek-V3` |

示例：

```env
AI_BASE_URL=https://api.deepseek.com/v1
AI_API_KEY=sk-your-api-key
AI_MODEL=deepseek-chat
```

## ASR 语音转写

ASR 配置用于将音频转为文字稿。文本大模型不能替代 ASR。

```env
ASR_API_URL=
ASR_API_KEY=
ASR_MODEL=whisper-1
```

### OpenAI Whisper

```env
ASR_API_URL=https://api.openai.com/v1
ASR_API_KEY=sk-your-api-key
ASR_MODEL=whisper-1
```

### 通义千问 ASR 同步模式

```env
ASR_API_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
ASR_API_KEY=sk-your-api-key
ASR_MODEL=qwen3-asr-flash
```

同步模式适合较短音频。长音频会在应用内尝试分片。

### 通义千问 ASR 异步文件转写

```env
ASR_API_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
ASR_API_KEY=sk-your-api-key
ASR_MODEL=qwen3-asr-flash-filetrans
```

异步模式更适合长播客。它会直接向 ASR 服务提交可访问的音频 URL，并轮询转写结果。

## 前端设置页

应用内也提供模型和 ASR 配置入口：

- 文本模型 Base URL / API Key / Model
- ASR Base URL / API Key / Model
- AI 连接测试
- ASR 连接测试

前端只展示掩码后的密钥，真实密钥不应进入客户端页面渲染结果。

## Demo 模式

当没有配置 AI API Key 时，系统使用 Demo Provider：

- 可以体验完整 UI 流程；
- 分析结果是模板数据；
- 适合项目演示和本地调试；
- 不应将 Demo 结果当作真实播客分析。

## 常见问题

### DeepSeek 可以做 ASR 吗？

不可以。DeepSeek 是文本模型服务，不能直接用于音频转文字。需要配置 Whisper-compatible 或千问 ASR 等语音转写服务。

### 为什么真实播客卡在“获取或转写音频”？

常见原因：

- 播客音频 URL 无法公开访问；
- ASR 配置为空或配置错误；
- 文本模型地址被误填到 ASR 配置；
- 平台音频 CDN 有访问限制；
- 上传音频超过服务商限制。

### 为什么没有 API Key 也能看到结果？

这是 Demo 模式。页面会标注 Demo 状态，结果不代表真实分析。

