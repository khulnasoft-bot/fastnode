import { useRuntimeConfig } from "@khulnasoft/fastnode/runtime-config";

export default {
  fetch(req) {
    const { pathname } = new URL(req.url);
    return `<p id="ssr">${pathname} ${useRuntimeConfig().greeting}</p>`;
  },
};
