import { describe, expect, it } from "vitest";
import { maskSecret, resolveSecretInput } from "@/lib/settings/secrets";

describe("settings secrets", () => {
  it("保存遮罩值时保留原密钥", () => {
    const current = "sk-real-secret-1234";
    expect(resolveSecretInput(maskSecret(current), current)).toBe(current);
  });

  it("输入新密钥时替换原密钥", () => {
    expect(resolveSecretInput("sk-new", "sk-old")).toBe("sk-new");
  });
});
