import { defineCachedHandler } from "@khulnasoft/fastnode/cache";

export default defineCachedHandler(() => "cached", { maxAge: 60 });
