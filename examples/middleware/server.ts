import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler((event) => ({
  auth: event.context.auth,
}));
