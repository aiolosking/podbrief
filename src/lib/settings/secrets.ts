export function maskSecret(secret: string): string {
  if (!secret) return "";
  if (secret.length <= 4) return "****";
  return `****${secret.slice(-4)}`;
}

export function resolveSecretInput(
  input: string,
  currentSecret: string | undefined
): string {
  if (currentSecret && input === maskSecret(currentSecret)) {
    return currentSecret;
  }
  return input;
}
