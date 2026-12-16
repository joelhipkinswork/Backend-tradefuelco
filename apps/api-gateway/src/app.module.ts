import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";

// Everything except /health is proxied by middleware in main.ts (see routes.ts).
@Module({ controllers: [HealthController] })
export class AppModule {}
