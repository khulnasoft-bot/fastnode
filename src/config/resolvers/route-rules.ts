import type {
  FastNodeConfig,
  FastNodeOptions,
  NormalizedRouteRules,
} from "@khulnasoft/fastnode/types";
import { normalizeRouteRules as _normalizeRouteRules } from "h3/rules";

export async function resolveRouteRulesOptions(options: FastNodeOptions) {
  options.routeRules = normalizeRouteRules(options);
}

// Normalization (shortcut expansion, `redirect`/`proxy` string forms, the `/**`
// scope `base` field) is owned by `h3/rules`. FastNode keeps this thin wrapper so
// callers can pass a config object and get back the `path -> rules` map.
export function normalizeRouteRules(config: FastNodeConfig): Record<string, NormalizedRouteRules> {
  const routeRules = config.routeRules || {};
  for (const route in routeRules) {
    // Authentication needs executable logic, so it is middleware, not a rule.
    if (routeRules[route] && "basicAuth" in routeRules[route]) {
      throw new Error(
        `[fastnode] \`basicAuth\` is not a route rule (\`${route}\`). Register h3's \`basicAuth\` middleware instead: globally from \`middleware/\`, or per route with \`defineHandler({ middleware: [basicAuth({ ... })], handler })\`.`
      );
    }
  }
  return _normalizeRouteRules(routeRules);
}
