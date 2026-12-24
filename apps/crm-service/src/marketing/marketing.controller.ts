import { Body, Controller, Delete, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "@tradefuel/shared-auth";
import { Company, CompanyGuard, type CompanyCtx, TeamOnly } from "../common/company.guard";
import { AdStatDto, CampaignDto, EmailDto, JobIdDto, PostDto, PriceItemDto, ReplyDto, ReviewDto, SiteDto, UpdateCampaignDto, UpdatePostDto, UpdateShowcaseDto } from "../dto/crm.dto";
import { MarketingService } from "./marketing.service";

const Id = () => Param("id", ParseUUIDPipe);

@ApiTags("marketing")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, CompanyGuard)
@Controller("crm")
export class MarketingController {
  constructor(private readonly marketing: MarketingService) {}

  @Post("posts") addPost(@Company() c: CompanyCtx, @Body() dto: PostDto) { return this.marketing.addPost(c.id, dto); }
  @Patch("posts/:id") updatePost(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: UpdatePostDto) { return this.marketing.updatePost(c.id, id, dto); }
  @Delete("posts/:id") removePost(@Company() c: CompanyCtx, @Id() id: string) { return this.marketing.removePost(c.id, id); }

  /** Draft a showcase from a job, or return the one it has. */
  @Post("showcases") @HttpCode(200) addShowcase(@Company() c: CompanyCtx, @Body() dto: JobIdDto) { return this.marketing.addShowcase(c.id, dto.jobId); }
  @Patch("showcases/:id") updateShowcase(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: UpdateShowcaseDto) { return this.marketing.updateShowcase(c.id, id, dto); }
  @Delete("showcases/:id") removeShowcase(@Company() c: CompanyCtx, @Id() id: string) { return this.marketing.removeShowcase(c.id, id); }

  @Post("emails") addEmail(@Company() c: CompanyCtx, @Body() dto: EmailDto) { return this.marketing.addEmail(c.id, dto); }
  @Put("emails/:id") updateEmail(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: EmailDto) { return this.marketing.updateEmail(c.id, id, dto); }
  @Post("emails/:id/send") @HttpCode(200) sendEmail(@Company() c: CompanyCtx, @Id() id: string) { return this.marketing.sendEmail(c.id, id); }

  @Post("price-list") addPrice(@Company() c: CompanyCtx, @Body() dto: PriceItemDto) { return this.marketing.addPrice(c.id, dto); }
  @Delete("price-list/:id") removePrice(@Company() c: CompanyCtx, @Id() id: string) { return this.marketing.removePrice(c.id, id); }

  @Post("reviews") addReview(@Company() c: CompanyCtx, @Body() dto: ReviewDto) { return this.marketing.addReview(c.id, dto); }
  @Patch("reviews/:id") reply(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: ReplyDto) { return this.marketing.replyReview(c.id, id, dto.reply); }

  @Post("campaigns") @TeamOnly() addCampaign(@Company() c: CompanyCtx, @Body() dto: CampaignDto) { return this.marketing.addCampaign(c.id, dto); }
  @Patch("campaigns/:id") @TeamOnly() updateCampaign(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: UpdateCampaignDto) { return this.marketing.updateCampaign(c.id, id, dto); }
  @Put("campaigns/:id/stats") @TeamOnly() stat(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: AdStatDto) { return this.marketing.setStat(c.id, id, dto); }
  @Post("sites") @TeamOnly() addSite(@Company() c: CompanyCtx, @Body() dto: SiteDto) { return this.marketing.addSite(c.id, dto); }
  @Put("sites/:id") @TeamOnly() updateSite(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: SiteDto) { return this.marketing.updateSite(c.id, id, dto); }
}
