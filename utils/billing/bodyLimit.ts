// Reads a request body without ever holding more than `max` bytes. The length check comes first (cheap, and
// it refuses honest oversize requests before any read), then the stream is counted as it arrives, so a
// client that lies about content-length or sends chunked data is still cut off at the limit.
export class BodyTooLarge extends Error {
  constructor() {
    super('body too large')
    this.name = 'BodyTooLarge'
  }
}

export async function readLimitedBody(
  chunks: AsyncIterable<Uint8Array | string>,
  max: number,
  contentLength?: string | null,
): Promise<string> {
  if (contentLength != null && Number(contentLength) > max) throw new BodyTooLarge()
  const decoder = new TextDecoder()
  let total = 0
  let out = ''
  for await (const chunk of chunks) {
    const bytes = typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk
    total += bytes.byteLength
    if (total > max) throw new BodyTooLarge()
    out += decoder.decode(bytes, { stream: true })
  }
  return out + decoder.decode()
}
