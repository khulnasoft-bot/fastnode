import { defineHandler } from "@khulnasoft/fastnode/h3";

export default defineHandler((event) => event.url.pathname);
