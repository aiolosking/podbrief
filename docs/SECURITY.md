# Security

PodBrief 会访问外部播客页面、RSS Feed、音频 URL，并处理用户上传文件。以下安全策略必须保持。

## API Key

- 不要提交 `.env.local`。
- 不要将真实密钥写入 README、Issue、PR、截图或日志。
- 前端设置页只应显示掩码后的密钥。
- 服务端日志不要打印完整 Authorization Header。

## SSRF 防护

所有外部 URL 请求都必须经过 SSRF 校验，避免访问：

- localhost；
- 私有网段；
- link-local 地址；
- metadata service；
- 非 HTTP/HTTPS 协议。

相关文件：

- `src/lib/security/ssrf.ts`
- `src/lib/security/validators.ts`
- `tests/unit/ssrf-guard.test.ts`

## 文件上传

上传限制：

- 音频文件最大 200MB；
- 文字稿文件最大 10MB；
- 只接受允许的 MIME 类型和扩展名。

上传文件存储在 `.data/uploads/`，不应提交到 GitHub。

## Demo 模式

Demo Provider 的结果必须在 UI 中明确标注，避免用户误以为是基于真实播客内容生成的分析。

## 外部服务风险

使用第三方 AI/ASR 服务时，需要注意：

- 播客文字稿或音频可能会发送给第三方服务；
- 需要遵守对应服务商的隐私政策；
- 对敏感音频请谨慎使用云端 ASR；
- 不要在公开仓库中附带真实用户数据。

## 漏洞报告

如果你发现安全问题，请不要在公开 Issue 中贴出密钥、私有链接或可复现的敏感数据。建议先通过私有渠道联系维护者。

