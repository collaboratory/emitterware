/** An error in the request itself, which its sender should hear about. */
export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Collects entries into an object. A repeated key becomes an array. */
export function collect(entries) {
  const values = new Map();
  for (const [key, value] of entries) {
    values.set(key, values.has(key) ? [values.get(key), value].flat() : value);
  }
  return Object.fromEntries(values);
}

async function read({ headers, body }, limit) {
  const tooLarge = () => new RequestError(413, "Payload too large");
  if (Number(headers["content-length"]) > limit) throw tooLarge();
  const chunks = [];
  let size = 0;
  for await (const chunk of body ?? []) {
    size += chunk.length;
    if (size > limit) throw tooLarge();
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

/** Reads a body into `{ body, files }`, decoded by its content type. */
export async function readBody(request, limit) {
  const contentType = request.headers["content-type"] ?? "";
  const [type] = contentType.toLowerCase().split(";");
  const bytes = await read(request, limit);
  const text = () => new TextDecoder().decode(bytes);

  if (!bytes.length) return { body: {}, files: {} };
  if (type.endsWith("/json") || type.endsWith("+json")) {
    try {
      return { body: JSON.parse(text()), files: {} };
    } catch {
      throw new RequestError(400, "Invalid JSON body");
    }
  }
  if (type === "application/x-www-form-urlencoded") {
    return { body: collect(new URLSearchParams(text())), files: {} };
  }
  if (type === "multipart/form-data") {
    try {
      const form = await new Response(bytes, {
        headers: { "content-type": contentType },
      }).formData();
      const entries = [...form];
      return {
        body: collect(entries.filter(([, value]) => typeof value === "string")),
        files: collect(entries.filter(([, value]) => typeof value !== "string")),
      };
    } catch {
      throw new RequestError(400, "Invalid multipart body");
    }
  }
  return { body: type.startsWith("text/") ? text() : bytes, files: {} };
}
