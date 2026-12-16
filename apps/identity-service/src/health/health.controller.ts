import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { prisma } from "@tradefuel/database";

@ApiTags("health")
@Controller("health")
export class HealthController {
  @Get()
  async check() {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({ status: "error", service: "identity-service", database: "down" });
    }
    return { status: "ok", service: "identity-service", database: "up" };
  }
}
