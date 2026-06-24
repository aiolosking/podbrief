import { lookup } from "dns/promises";

const PRIVATE_IP_RANGES = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\./,
  /^::1$/,
  /^fe80:/i,
  /^fc00:/i,
  /^fd/i,
];

const BLOCKED_HOSTNAMES = [
  "localhost",
  "localhost.localdomain",
  "0.0.0.0",
  "[::1]",
  "metadata.google.internal",
  "169.254.169.254",
];

function getAllowedDomains(): Set<string> {
  const raw = process.env.SSRF_ALLOWED_DOMAINS ?? "";
  return new Set(
    raw
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean)
  );
}

export async function validateUrlForSSRF(urlString: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(urlString);
  } catch {
    throw new Error("无效的 URL 格式");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("仅支持 http 和 https 协议");
  }

  const hostname = url.hostname;

  for (const blocked of BLOCKED_HOSTNAMES) {
    if (hostname.toLowerCase() === blocked) {
      throw new Error("禁止访问内部地址");
    }
  }

  const allowed = getAllowedDomains();
  if (allowed.has(hostname.toLowerCase())) {
    return;
  }

  let ips: string[];
  try {
    const result = await lookup(hostname, { all: true });
    ips = result.map((r) => r.address);
  } catch {
    throw new Error(`无法解析域名: ${hostname}`);
  }

  for (const ip of ips) {
    for (const range of PRIVATE_IP_RANGES) {
      if (range.test(ip)) {
        throw new Error("禁止访问私有网络地址");
      }
    }
  }
}
