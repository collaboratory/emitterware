const ENVELOPE = ["status", "headers", "body"];

/**
 * Turns what a handler returned into `{ status, headers, body }`. An object made only of
 * those keys is a response already. Anything else is the body of a 200.
 */
export function toResponse(result) {
  const keys = Object.keys(Object(result));
  const isResponse =
    typeof result === "object" &&
    keys.length > 0 &&
    keys.every((key) => ENVELOPE.includes(key)) &&
    (result.status === undefined || Number.isInteger(result.status));
  const { status = 200, headers = {}, body = null } = isResponse ? result : { body: result };
  return { status, headers, body };
}

/**
 * Builds the context that every provider hands to its handlers, so that a handler doesn't
 * need to know where a request came from. SPEC.md describes each field.
 *
 * @param request the transport's fields, over the defaults below
 * @param transport.send delivers a response, and throws or rejects if it could not
 * @param transport.isAnswered whether a handler answered through the raw transport
 */
export function createContext(request, { send, isAnswered = () => false }) {
  let responded = false;
  const ctx = {
    provider: null,
    protocol: null,
    id: null,
    method: null,
    path: null,
    query: {},
    headers: {},
    body: {},
    env: {},
    expectsResponse: true,
    ...request,
    response: null,
    get responded() {
      return responded || isAnswered();
    },
    /** Sends at most one response. Returns false if there was one already. */
    async respond(result) {
      if (ctx.responded) return false;
      responded = true;
      try {
        await send(toResponse(result));
      } catch (err) {
        // Nothing was delivered, so an error response may still be.
        responded = false;
        throw err;
      }
      return true;
    },
  };
  return ctx;
}
export default createContext;
