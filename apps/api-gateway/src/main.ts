import "reflect-metadata";
import { config } from "@tradefuel/shared-config";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { proxyFor, requestId } from "./proxy";
import { RATE_LIMITED_AUTH_PATHS, RATE_LIMITED_PUBLIC_PATHS, ROUTES } from "./routes";

async function bootstrap() {
  // bodyParser off: proxied bodies must reach the services untouched.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.set("trust proxy", 1); // behind nginx / a load balancer in production

  app.use(helmet());
  app.enableCors({
    origin: config.corsOrigins.length ? config.corsOrigins : !config.isProd,
    credentials: true,
    exposedHeaders: ["X-Request-Id"],
  });
  app.use(requestId);
  app.use(
    RATE_LIMITED_AUTH_PATHS,
    rateLimit({
      windowMs: 60_000,
      limit: 20,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { statusCode: 429, message: "Too many attempts, try again in a minute" },
    }),
  );
  app.use(
    RATE_LIMITED_PUBLIC_PATHS,
    rateLimit({
      windowMs: 60_000,
      limit: 60,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { statusCode: 429, message: "Too many requests, try again in a minute" },
    }),
  );
  for (const route of ROUTES) app.use(proxyFor(route));

  app.enableShutdownHooks();
  await app.listen(config.ports.gateway);
  Logger.log(`listening on :${config.ports.gateway}`, "api-gateway");
  for (const r of ROUTES) Logger.log(`${r.paths.join(", ")} → ${r.target}`, "api-gateway");
}

bootstrap();
