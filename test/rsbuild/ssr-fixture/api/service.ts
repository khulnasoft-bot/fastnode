import { defineHandler } from "@khulnasoft/fastnode";
import { fetchService } from "@khulnasoft/fastnode/services";

export default defineHandler((event) => fetchService("api", event.req as Request));
