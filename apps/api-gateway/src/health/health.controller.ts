import { Controller, Get, HttpStatus, Res } from "@nestjs/common";
import type { Response } from "express";
import { ROUTES } from "../routes";

@Controller("health")
export class HealthController {
  /** Gateway status plus each downstream service's /health. 503 if any is down. */
  @Get()
  async check(@Res() res: Response) {
    const services = await Promise.all(
      ROUTES.map(async (route) => {
        try {
          const r = await fetch(`${route.target}/health`, { signal: AbortSignal.timeout(3000) });
          return { name: route.name, status: r.ok ? "ok" : "error" };
        } catch {
          return { name: route.name, status: "down" };
        }
      }),
    );
    const healthy = services.every((s) => s.status === "ok");
    res
      .status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
      .json({ status: healthy ? "ok" : "degraded", service: "api-gateway", services });
  }
}
