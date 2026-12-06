// System failure (AD-357): an unexpected error of the server or a server that did not answer, noted by the HTTP
// client (client.api.ts) so the toast that shows this same text right after can offer "Enviar erro" (toast.helper.ts).
// Only the call and the status are kept, never what was sent or received; a failure of the feedback itself is not one.
export type SystemFailure = { message: string; call: string; status?: number };

const FAILURE_WINDOW_MS = 10_000;
let lastFailure: (SystemFailure & { at: number }) | undefined;

export const noteSystemFailure = (method: string, path: string, message: string, status?: number): void => {
  if (path.startsWith('/feedback')) return;
  lastFailure = { message, call: `${method} ${path.split('?')[0]}`, status, at: Date.now() };
};

export const systemFailureOf = (message: string): SystemFailure | undefined => {
  if (!lastFailure || lastFailure.message !== message || Date.now() - lastFailure.at > FAILURE_WINDOW_MS) return;
  const { at: _at, ...failure } = lastFailure;
  return failure;
};
