export interface Version { epoch: number; revision: number }
export interface Receipt { status: string; version: Version; [key: string]: unknown }
let csrf = "", version: Version | null = null;
let queue: Promise<unknown> = Promise.resolve();
let pending: { name: string; signature: string; payload: Record<string, unknown> } | null = null;
let writes = 0;
async function request(url: string, method = "GET", value?: unknown): Promise<Record<string, unknown>> {
  const response = await fetch(url, { method, headers: method === "POST" ? { "Content-Type": "application/json", "X-Pale-CSRF": csrf } : {}, ...(value ? { body: JSON.stringify(value) } : {}) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Unable to connect to Lyra.");
  return result;
}
async function call(name: string, args: Record<string, unknown>): Promise<Receipt> {
  const result = await request("/api/call", "POST", { name, arguments: args }) as unknown as Receipt;
  if (!["ok", "committed", "ready"].includes(result.status)) {
    // A confirmed rejection is safe to replace. An unconfirmed transport error retains its request ID.
    if (name !== "lyra.shopping.get") pending = null;
    throw new Error(result.status === "stale_version" ? "This run changed. Refresh and try again." : String(result.message || result.status));
  }
  const pendingVersion = pending?.payload.expected_version as Version | undefined;
  if (pendingVersion && result.version.epoch > pendingVersion.epoch) pending = null;
  version = result.version;
  return result;
}
let connecting: Promise<Receipt> | null = null;
export function connect(): Promise<Receipt> {
  if (!connecting) connecting = initialize().catch(error => { connecting = null; throw error; });
  return connecting;
}
async function initialize(): Promise<Receipt> {
  const token = new URLSearchParams(location.hash.slice(1)).get("access");
  if (token) {
    history.replaceState(null, "", location.pathname + location.search);
    csrf = String((await request("/session", "POST", { token })).csrf);
  } else csrf = String((await request("/session")).csrf);
  return refresh();
}
export function refresh(): Promise<Receipt> {
  const task = queue.then(async () => {
    if (pending) {
      // Recover an unconfirmed write before hiding its originating control. Core deduplicates this exact request.
      try { await call(pending.name, pending.payload); pending = null; }
      catch (error) { if (pending) throw error; } // A confirmed denial/reset is followed by the current state.
    }
    return call("lyra.shopping.get", {});
  });
  queue = task.catch(() => undefined);
  return task;
}
export function isWriting(): boolean { return writes > 0; }
export function write(name: string, args: Record<string, unknown>): Promise<Receipt> {
  writes++;
  const task = queue.then(async () => {
    const signature = JSON.stringify({ name, args });
    if (pending && pending.signature !== signature) throw new Error("The previous action was not confirmed. Retry it before making another change.");
    if (!pending) pending = { name, signature, payload: { ...args, expected_version: version, request_id: "lyra-web-" + crypto.randomUUID() } };
    let result: Receipt;
    try { result = await call(name, pending.payload); }
    catch (error) {
      if (!pending) throw error; // Confirmed business rejection: do not issue a new write.
      result = await call(name, pending.payload); // One exact retry also restores the original GUI action's result.
    }
    pending = null;
    return result;
  }).finally(() => { writes--; });
  queue = task.catch(() => undefined);
  return task;
}
