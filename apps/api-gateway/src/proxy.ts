import { Logger } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "crypto";
import type { ServerResponse } from "http";
import { createProxyMiddleware } from "http-proxy-middleware";
import type { ServiceRoute } from "./routes";

const logger = new Logger("Proxy");

/** Streams the request to the service as-is (the gateway never parses bodies). */
export function proxyFor(route: ServiceRoute) {
  return createProxyMiddleware<Request, Response>({
    target: route.target,
    pathFilter: route.paths,
    changeOrigin: true,
    xfwd: true, // X-Forwarded-For/Proto so the service sees the real client
    proxyTimeout: 30_000,
    on: {
      error: (err, _req, res) => {
        logger.error(`${route.name} unreachable: ${err.message}`);
        const out = res as ServerResponse;
        if (typeof out.writeHead !== "function" || out.headersSent) return out.end?.();
        out.writeHead(502, { "Content-Type": "application/json" });
        out.end(JSON.stringify({ statusCode: 502, message: `${route.name} is unavailable` }));
      },
    },
  });
}

/** Tags each request with an id (kept if the client sent one) that the services and logs can share. */
export function requestId(req: Request, res: Response, next: NextFunction) {
  const incoming = req.headers["x-request-id"];
  const id = typeof incoming === "string" && incoming.length <= 100 ? incoming : randomUUID();
  req.headers["x-request-id"] = id;
  res.setHeader("X-Request-Id", id);
  next();
}
