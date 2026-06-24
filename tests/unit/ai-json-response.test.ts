import { describe, expect, it } from "vitest";
import { parseJsonObjectResponse } from "@/lib/ai/json-response";

describe("parseJsonObjectResponse", () => {
  it("解析纯 JSON", () => {
    expect(parseJsonObjectResponse('{"ok":true}')).toEqual({ ok: true });
  });

  it("兼容 Markdown JSON 代码块", () => {
    expect(
      parseJsonObjectResponse('```json\n{"summary":"测试"}\n```')
    ).toEqual({ summary: "测试" });
  });

  it("兼容 JSON 前后的说明文字", () => {
    expect(parseJsonObjectResponse('结果如下：\n{"count":2}\n完成')).toEqual({
      count: 2,
    });
  });
});
