/** Logs what kind of failure it was, never the request, the visitor's words or a file path. */
export function logFailure(where: string, error: unknown): void {
  console.error(`[${where}] failed: ${error instanceof Error ? error.name : "unknown error"}`);
}
