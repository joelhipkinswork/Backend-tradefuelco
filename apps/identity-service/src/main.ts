import "reflect-metadata";
import { config } from "@tradefuel/shared-config";
import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Behind the gateway: trust its X-Forwarded-For so req.ip is the real client.
  app.set("trust proxy", 1);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();

  if (!config.isProd) {
    const doc = new DocumentBuilder()
      .setTitle("Trade Fuel — identity-service")
      .setDescription("Auth and users. Call it through the gateway (same paths).")
      .setVersion("0.1.0")
      .addBearerAuth()
      .build();
    SwaggerModule.setup("docs", app, () => SwaggerModule.createDocument(app, doc));
  }

  await app.listen(config.ports.identity);
  Logger.log(`listening on :${config.ports.identity}`, "identity-service");
}

bootstrap();
