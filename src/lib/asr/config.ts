import { isQwenASRModel } from "./qwen-provider";
import { isQwenFiletransModel } from "./qwen-filetrans-provider";

const TEXT_ONLY_ASR_HOSTS = new Set([
  "api.deepseek.com",
]);

export function validateAsrConfig(
  apiUrl: string,
  model: string
): string | null {
  let url: URL;
  try {
    url = new URL(apiUrl);
  } catch {
    return "ASR Base URL 格式不正确";
  }

  if (TEXT_ONLY_ASR_HOSTS.has(url.hostname.toLowerCase())) {
    return "DeepSeek 是文本模型服务，不能用于语音转写。请填写兼容 Whisper 的 ASR 服务地址";
  }

  if (model.trim().toLowerCase() === "deepseek-chat") {
    return "deepseek-chat 不能用于语音转写，请填写 ASR 模型名称";
  }

  // All Qwen ASR variants require the DashScope domain
  if (isQwenASRModel(model) || isQwenFiletransModel(model)) {
    const isDashScope =
      url.hostname === "dashscope.aliyuncs.com" ||
      url.hostname === "dashscope-us.aliyuncs.com" ||
      url.hostname.endsWith(".maas.aliyuncs.com");
    if (!isDashScope) {
      return `千问 ASR 模型 (${model}) 需要使用阿里云 DashScope 接口地址。请将 ASR Base URL 设置为 https://dashscope.aliyuncs.com/compatible-mode/v1`;
    }
  }

  return null;
}
