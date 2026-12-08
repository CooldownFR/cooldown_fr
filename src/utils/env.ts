/**
 * Reads a server-side environment variable from Astro (import.meta.env) or the Node process.
 */
export function readEnv(name: string): string | undefined {
  const env = (import.meta.env as Record<string, string | undefined>) ?? {};
  return env[name] || process.env[name] || undefined;
}
