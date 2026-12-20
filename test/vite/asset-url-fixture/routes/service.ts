import { defineHandler } from "fastnode";
import { fetchService } from "fastnode/services";

export default defineHandler((event) => fetchService("api", event.req as Request));
