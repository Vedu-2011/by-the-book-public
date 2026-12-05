// Reads a request body, but stops as soon as it passes maxBytes (never buffers a huge body).
// Returns null when the body is too big.
export async function readBodyLimited(request: Request, maxBytes: number): Promise<string | null> {
  const bytes = await readBytesLimited(request, maxBytes);
  return bytes === null ? null : new TextDecoder().decode(bytes);
}

/** Same, as bytes (for file uploads). */
export async function readBytesLimited(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new Uint8Array(Buffer.concat(chunks));
}
