/**
 * Aetheris Intelligence Core v1: lossless evidence packing and conservative
 * prompt preparation. No network, external package, model call or credits.
 * Never compress instructions, user turns, tool calls, structured content or code.
 */
export type EvidenceSegment = { id: string; source: string; text: string };
export function packEvidenceSegments(segments: readonly EvidenceSegment[]) {
  const blocks: string[] = [];
  const lookup = new Map<string, number>();
  const references = segments.map(({id, source, text}) => {
    let block = lookup.get(text);
    if (block === undefined) { block = blocks.length; blocks.push(text); lookup.set(text, block); }
    return { id, source, block };
  });
  return { blocks, references, originalChars: segments.reduce((n, s) => n + s.text.length, 0),
    uniqueChars: blocks.reduce((n, s) => n + s.length, 0) };
}
export function restoreEvidence(pack: ReturnType<typeof packEvidenceSegments>): EvidenceSegment[] {
  return pack.references.map(({id, source, block}) => {
    const text = pack.blocks[block];
    if (text === undefined) throw new Error("Invalid evidence reference");
    return {id, source, text};
  });
}
type Message = { role: string; content: unknown };
/** Recognize only exact repeated plain assistant context. Preserve all other turns. */
export function prepareAiMessages<T extends Message>(messages: readonly T[]): T[] {
  const out: T[] = [];
  for (const m of messages) {
    const prev = out[out.length - 1];
    const plain = m.role === "assistant" && typeof m.content === "string" &&
      m.content.length >= 256 && !/[\x60{}<>]/.test(m.content) &&
      Object.keys(m).every(k => k === "role" || k === "content");
    if (plain && prev?.role === "assistant" && prev.content === m.content &&
        Object.keys(prev).every(k => k === "role" || k === "content")) continue;
    out.push(m);
  }
  return out;
}
/**
 * Explicit server-only worker connection. Scope and token must come from trusted
 * server configuration/authorization, never a caller-supplied tenant ID.
 * No automatic customer data transfer or fallback to remote model providers.
 */
export async function requestCore<T>(config: {origin: string; token: string; scope: string},
  operation: "compact" | "evidence/put" | "evidence/search" | "document" | "local-chat" | "notes" | "capabilities" | "inspect-html" | "diagram" | "skill-preflight" | "route",
  payload: unknown, fetcher: typeof fetch = fetch): Promise<T> {
  const url = new URL(config.origin);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      url.pathname !== "/" || config.token.length < 32 || !/^[a-zA-Z0-9_.:-]{1,128}$/.test(config.scope)) {
    throw new Error("Invalid private Intelligence Core configuration");
  }
  const response = await fetcher(new URL("/v1/" + operation, url), {
    method: "POST", headers: {"Content-Type":"application/json", Authorization:"Bearer "+config.token,
      "X-AIC-Scope":config.scope}, body:JSON.stringify(payload), redirect:"error",
    signal:AbortSignal.timeout(operation === "local-chat" ? 40000 : 5000),
  });
  if (!response.ok) throw new Error("Intelligence Core unavailable");
  return await response.json() as T;
}
