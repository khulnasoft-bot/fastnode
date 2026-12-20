import { defineHandler, html } from "@khulnasoft/fastnode";
import { renderSSR } from "nano-jsx";

export default defineHandler(() => {
  return html(renderSSR(() => <h1>FastNode + nano-jsx works!</h1>));
});
