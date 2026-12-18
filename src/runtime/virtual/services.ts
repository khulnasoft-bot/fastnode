import "./_runtime_warn.ts";

export type FastNodeService = { fetch: (req: Request) => Response | Promise<Response> };

export declare const services: Record<string, FastNodeService>;
