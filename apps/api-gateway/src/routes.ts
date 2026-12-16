import { config } from "@tradefuel/shared-config";

/**
 * Which service owns which top-level paths. The gateway is the only public
 * entry point: it forwards matching requests unchanged (same path, headers and
 * body) and each service checks the JWT itself with @tradefuel/shared-auth.
 *
 * Adding a service = add its URL to shared-config and a line here.
 */
export interface ServiceRoute {
  name: string;
  target: string;
  paths: string[];
}

export const ROUTES: ServiceRoute[] = [
  { name: "identity-service", target: config.services.identity, paths: ["/auth", "/users"] },
  // { name: "leads-service", target: config.services.leads, paths: ["/leads", "/calls"] },
];

/** Auth endpoints that get a tighter per-IP rate limit (brute force / email spam). */
export const RATE_LIMITED_AUTH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/google",
  "/auth/password/forgot",
  "/auth/password/reset",
];
