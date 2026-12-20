export function connect(): never {
  throw new Error(
    "[fastnode] `connect` from `cloudflare:sockets` is not available during prerendering."
  );
}
