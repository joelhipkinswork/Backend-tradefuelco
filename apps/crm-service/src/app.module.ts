import { Module } from "@nestjs/common";
import { CompaniesController, CompanyController } from "./company/company.controller";
import { CompanyService } from "./company/company.service";
import { DocsController } from "./docs/docs.controller";
import { DocsService } from "./docs/docs.service";
import { Reminders } from "./docs/reminders";
import { HealthController } from "./health/health.controller";
import { MarketingController } from "./marketing/marketing.controller";
import { MarketingService } from "./marketing/marketing.service";
import { IntakeService } from "./public/intake.service";
import { FilesController, IntakeController, PublicController } from "./public/public.controller";
import { WorkController } from "./work/work.controller";
import { WorkService } from "./work/work.service";

@Module({
  controllers: [HealthController, CompaniesController, CompanyController, WorkController, DocsController, MarketingController, PublicController, IntakeController, FilesController],
  providers: [CompanyService, WorkService, DocsService, MarketingService, IntakeService, Reminders],
})
export class AppModule {}
