import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler((event) => ({ url: event.req.url, ip: event.req.ip }));
