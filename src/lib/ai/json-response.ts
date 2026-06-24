export function parseJsonObjectResponse(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");
  const candidate =
    start >= 0 && end > start
      ? withoutFence.slice(start, end + 1)
      : withoutFence;

  // First attempt: parse as-is
  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("返回值不是 JSON 对象");
    }
    return parsed as Record<string, unknown>;
  } catch {
    // Fall through to repair
  }

  // Second attempt: try to repair truncated JSON by adding missing
  // closing brackets, braces, and quotes at the end.
  try {
    const repaired = repairTruncatedJson(candidate);
    const parsed = JSON.parse(repaired) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      console.warn("[JSON修复] JSON 被截断，已自动修复");
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Repair failed — fall through
  }

  throw new Error(
    `AI 返回内容不是有效 JSON（已尝试修复）`
  );
}

/**
 * Attempt to repair a truncated JSON string by adding missing
 * closing brackets, braces, and quotes.
 */
function repairTruncatedJson(json: string): string {
  let repaired = json.trimEnd();

  // Track unclosed structures
  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < repaired.length; i++) {
    const ch = repaired[i]!;

    if (escaped) {
      escaped = false;
      continue;
    }

    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    switch (ch) {
      case "{":
        stack.push("}");
        break;
      case "[":
        stack.push("]");
        break;
      case "}":
      case "]":
        if (stack.length > 0 && stack[stack.length - 1] === ch) {
          stack.pop();
        }
        break;
    }
  }

  // If we're still inside a string, close it first
  if (inString) {
    // Find the last complete value before the string started
    // Simple approach: just add a closing quote
    repaired += '"';
  }

  // Close all unclosed structures in reverse order
  while (stack.length > 0) {
    repaired += stack.pop();
  }

  return repaired;
}
