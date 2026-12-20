export class EmailMessage {
  constructor() {
    throw new Error(
      "[fastnode] `EmailMessage` from `cloudflare:email` is not available during prerendering."
    );
  }
}
