import { defineHandler, HTTPError } from "@khulnasoft/fastnode";

export default defineHandler(() => {
  throw new HTTPError("Example Error!", { status: 500 });
});
