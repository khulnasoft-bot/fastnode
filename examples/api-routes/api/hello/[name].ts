import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler((event) => `Hello (param: ${event.context.params!.name})!`);
