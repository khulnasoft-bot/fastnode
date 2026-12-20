import { useRuntimeConfig } from "fastnode/runtime-config";
import { fetchService } from "fastnode/services";

export default {
  async fetch(req) {
    const page = await fetchService("ssr", req);
    return Response.json({ service: "api", greeting: useRuntimeConfig().greeting, page });
  },
};
