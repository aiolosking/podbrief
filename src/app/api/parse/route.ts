import { NextRequest, NextResponse } from "next/server";
import { detectPlatform } from "@/lib/platform/detector";
import { isValidUrl } from "@/lib/security/validators";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { url?: string };
    const url = body.url?.trim();

    if (!url) {
      return NextResponse.json(
        { error: "请提供播客链接" },
        { status: 400 }
      );
    }

    if (!isValidUrl(url)) {
      return NextResponse.json(
        { error: "无效的 URL 格式，请确保以 http:// 或 https:// 开头" },
        { status: 400 }
      );
    }

    const platformInfo = detectPlatform(url);
    return NextResponse.json({ platform: platformInfo });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "解析失败" },
      { status: 500 }
    );
  }
}
