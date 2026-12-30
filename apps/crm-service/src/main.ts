import "reflect-metadata";
import { config } from "@tradefuel/shared-config";
import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { prisma } from "@tradefuel/database";
import { AppModule } from "./app.module";
import { backfillThumbs } from "./common/files";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set("trust proxy", 1); // req.ip is the real client, from the gateway's X-Forwarded-For
  app.useBodyParser("json", { limit: "1mb" }); // contact imports; photos are multipart
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();

  if (!config.isProd) {
    const doc = new DocumentBuilder()
      .setTitle("Trade Fuel — crm-service")
      .setDescription("One contractor business: leads, jobs, quotes, invoices, messages, marketing. Call it through the gateway (same paths).")
      .setVersion("0.1.0")
      .addBearerAuth()
      .addGlobalParameters({ name: "X-Company-Id", in: "header", required: false, description: "Which business to open. Empty = your first one." })
      .build();
    SwaggerModule.setup("docs", app, () => SwaggerModule.createDocument(app, doc));
  }

  await app.listen(config.ports.crm);
  Logger.log(`listening on :${config.ports.crm}`, "crm-service");
  void backfillThumbs(prisma).catch((e) => Logger.warn(`Thumbnail backfill stopped: ${e.message}`, "files"));
}

bootstrap();
