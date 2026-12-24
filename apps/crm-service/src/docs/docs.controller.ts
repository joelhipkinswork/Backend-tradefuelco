import { Body, Controller, Delete, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "@tradefuel/shared-auth";
import { Company, CompanyGuard, type CompanyCtx } from "../common/company.guard";
import { InvoiceDto, PayDto, QuoteDto } from "../dto/crm.dto";
import { DocsService } from "./docs.service";

const Id = () => Param("id", ParseUUIDPipe);

@ApiTags("quotes and invoices")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, CompanyGuard)
@Controller("crm")
export class DocsController {
  constructor(private readonly docs: DocsService) {}

  @Post("quotes") addQuote(@Company() c: CompanyCtx, @Body() dto: QuoteDto) { return this.docs.addQuote(c.id, dto); }
  /** Drafts only. */
  @Put("quotes/:id") updateQuote(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: QuoteDto) { return this.docs.updateQuote(c.id, id, dto); }
  @Delete("quotes/:id") removeQuote(@Company() c: CompanyCtx, @Id() id: string) { return this.docs.removeQuote(c.id, id); }
  /** Opens the homeowner link and emails it when email is set up. */
  @Post("quotes/:id/send") @HttpCode(200) sendQuote(@Company() c: CompanyCtx, @Id() id: string) { return this.docs.sendQuote(c.id, id); }
  @Post("quotes/:id/invoice") @HttpCode(200) quoteToInvoice(@Company() c: CompanyCtx, @Id() id: string) { return this.docs.quoteToInvoice(c.id, id); }

  @Post("invoices") addInvoice(@Company() c: CompanyCtx, @Body() dto: InvoiceDto) { return this.docs.addInvoice(c.id, dto); }
  /** Drafts only. */
  @Put("invoices/:id") updateInvoice(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: InvoiceDto) { return this.docs.updateInvoice(c.id, id, dto); }
  @Delete("invoices/:id") removeInvoice(@Company() c: CompanyCtx, @Id() id: string) { return this.docs.removeInvoice(c.id, id); }
  @Post("invoices/:id/send") @HttpCode(200) sendInvoice(@Company() c: CompanyCtx, @Id() id: string) { return this.docs.sendInvoice(c.id, id); }
  @Post("invoices/:id/remind") @HttpCode(200) remind(@Company() c: CompanyCtx, @Id() id: string) { return this.docs.remind(c.id, id); }
  /** Record a payment you received. */
  @Post("invoices/:id/paid") @HttpCode(200) markPaid(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: PayDto) { return this.docs.markPaid(c.id, id, dto.method); }
}
