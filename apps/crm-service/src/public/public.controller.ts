import { Body, Controller, Get, HttpCode, Ip, NotFoundException, Param, Post, Res } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { prisma } from "@tradefuel/database";
import { config } from "@tradefuel/shared-config";
import type { PublicInvite } from "@tradefuel/shared-types";
import type { Response } from "express";
import { FILE_NAME } from "../common/files";
import { CompanyService } from "../company/company.service";
import { DocsService } from "../docs/docs.service";
import { IntakeCallDto, IntakeLeadDto, PayDto, SignQuoteDto } from "../dto/crm.dto";
import { IntakeService } from "./intake.service";

/** Open pages for homeowners and invited people. The token in the link is the only key. */
@ApiTags("public")
@Controller("public")
export class PublicController {
  constructor(private readonly docs: DocsService, private readonly companies: CompanyService) {}

  @Get("quotes/:token") quote(@Param("token") t: string) { return this.docs.publicQuote(t); }
  /** Called by the page itself, so an email scanner fetching the link doesn't count as opened. */
  @Post("quotes/:token/view") @HttpCode(200) view(@Param("token") t: string) { return this.docs.viewQuote(t); }
  @Post("quotes/:token/accept") @HttpCode(200) accept(@Param("token") t: string, @Body() dto: SignQuoteDto, @Ip() ip: string) { return this.docs.answerQuote(t, dto.name, ip); }
  @Post("quotes/:token/decline") @HttpCode(200) decline(@Param("token") t: string, @Ip() ip: string) { return this.docs.answerQuote(t, null, ip); }

  @Get("invoices/:token") invoice(@Param("token") t: string) { return this.docs.publicInvoice(t); }
  /** Test only: no money moves. Refused in production. */
  @Post("invoices/:token/test-pay") @HttpCode(200) pay(@Param("token") t: string, @Body() dto: PayDto) { return this.docs.testPay(t, dto.method); }

  @Get("invites/:token") async invite(@Param("token") t: string): Promise<PublicInvite> {
    const { company, email, role } = await this.companies.readInvite(t);
    return { company, email, role };
  }
  /** Stops marketing email to this customer. Same answer whether or not the link is known. */
  @Post("unsubscribe/:token") @HttpCode(200) async unsubscribe(@Param("token") t: string) {
    await prisma.customer.updateMany({ where: { unsubscribeToken: t, unsubscribedAt: null }, data: { unsubscribedAt: new Date() } });
    return { success: true };
  }
}

/** For the client's website or call tracking: POST here with the company's intake key. */
@ApiTags("intake")
@Controller("intake/:key")
export class IntakeController {
  constructor(private readonly intake: IntakeService) {}
  @Post("leads") lead(@Param("key") key: string, @Body() dto: IntakeLeadDto) { return this.intake.lead(key, dto); }
  @Post("calls") call(@Param("key") key: string, @Body() dto: IntakeCallDto) { return this.intake.call(key, dto); }
}

/** Job photos. Names are random, so a photo is only found by someone given its address. */
@ApiTags("files")
@Controller("files")
export class FilesController {
  @Get(":name") file(@Param("name") name: string, @Res() res: Response) {
    if (!FILE_NAME.test(name)) throw new NotFoundException();
    res.sendFile(name, {
      root: config.uploadDir, maxAge: "365d", immutable: true,
      // The dashboard is on another address than the API, so allow it to show the image.
      // Browsers may keep it; Cloudflare may not, so a deleted photo is really gone (its edge copy would outlive the delete).
      headers: { "Cross-Origin-Resource-Policy": "cross-origin", "X-Content-Type-Options": "nosniff", "Cloudflare-CDN-Cache-Control": "no-store" },
    }, (err) => { if (err && !res.headersSent) res.status(404).json({ statusCode: 404, message: "Photo not found" }); });
  }
}
