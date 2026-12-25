/** Encodes `{ code, requests }` for the hash of a link. It is never sent to a server. */
export async function encodeProgram(program) {
  const stream = new Blob([JSON.stringify(program)])
    .stream()
    .pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const text = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Rejects if the text isn't what `encodeProgram` returned. */
export async function decodeProgram(text) {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const { code, requests } = await new Response(stream).json();
  if (typeof code !== "string" || !Array.isArray(requests)) throw new Error("Not a program");
  return { code, requests: requests.map(String).filter((request) => /^[A-Z]+ \S+/.test(request)) };
}
