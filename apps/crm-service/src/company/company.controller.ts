import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from "@tradefuel/shared-auth";
import type { RequestUser } from "@tradefuel/shared-types";
import { Company, CompanyGuard, type CompanyCtx, ManagersOnly, TeamOnly } from "../common/company.guard";
import {
  AcceptInviteDto, BillDto, BillStatusDto, CreateClientDto, CreateCompanyDto, InviteDto, RequestStatusDto, RoleDto, SupportRequestDto, UpdateCompanyDto, UpdatePlanDto,
} from "../dto/crm.dto";
import { CompanyService } from "./company.service";

/** Signed in, but not inside a business yet. */
@ApiTags("companies")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("crm")
export class CompaniesController {
  constructor(private readonly companies: CompanyService) {}

  @Get("companies") mine(@CurrentUser() user: RequestUser) { return this.companies.mine(user); }
  @Post("companies") create(@CurrentUser() user: RequestUser, @Body() dto: CreateCompanyDto) { return this.companies.create(user, dto); }
  @Post("invites/accept") accept(@CurrentUser() user: RequestUser, @Body() dto: AcceptInviteDto) { return this.companies.acceptInvite(user, dto.token); }

  @Get("clients") @Roles("ADMIN", "STAFF") clients() { return this.companies.clients(); }
  @Post("clients") @Roles("ADMIN", "STAFF") addClient(@Body() dto: CreateClientDto) { return this.companies.createClient(dto); }
  /** Creates the sample business, or returns the one that exists. */
  @Post("clients/sample") @Roles("ADMIN", "STAFF") sample() { return this.companies.createSample(); }
}

@ApiTags("company")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, CompanyGuard)
@Controller("crm")
export class CompanyController {
  constructor(private readonly companies: CompanyService) {}

  /** Everything the dashboard shows for one business. */
  @Get("workspace") workspace(@Company() c: CompanyCtx, @CurrentUser() user: RequestUser) { return this.companies.workspace(c, user); }
  @Post("sample/reset") @ManagersOnly() reset(@Company() c: CompanyCtx) { return this.companies.resetSample(c); }

  @Patch("company") @ManagersOnly() update(@Company() c: CompanyCtx, @Body() dto: UpdateCompanyDto) { return this.companies.update(c, dto); }
  @Patch("company/plan") @TeamOnly() plan(@Company() c: CompanyCtx, @Body() dto: UpdatePlanDto) { return this.companies.setPlan(c, dto); }

  @Post("members") @ManagersOnly() invite(@Company() c: CompanyCtx, @Body() dto: InviteDto) { return this.companies.inviteAs(c, dto); }
  @Patch("members/:id") @ManagersOnly() role(@Company() c: CompanyCtx, @Param("id", ParseUUIDPipe) id: string, @Body() dto: RoleDto) { return this.companies.setRole(c, id, dto.role); }
  @Delete("members/:id") @ManagersOnly() remove(@Company() c: CompanyCtx, @Param("id", ParseUUIDPipe) id: string) { return this.companies.removeMember(c, id); }

  @Post("bills") @TeamOnly() bill(@Company() c: CompanyCtx, @Body() dto: BillDto) { return this.companies.addBill(c, dto); }
  @Patch("bills/:id") @TeamOnly() setBill(@Company() c: CompanyCtx, @Param("id", ParseUUIDPipe) id: string, @Body() dto: BillStatusDto) { return this.companies.setBill(c, id, dto.status); }

  /** Ask Trade Fuel for something: a page, a change, a plan question. */
  @Post("requests") ask(@Company() c: CompanyCtx, @CurrentUser() user: RequestUser, @Body() dto: SupportRequestDto) { return this.companies.ask(c, user, dto.text); }
  @Patch("requests/:id") @TeamOnly() setRequest(@Company() c: CompanyCtx, @Param("id", ParseUUIDPipe) id: string, @Body() dto: RequestStatusDto) { return this.companies.setRequest(c, id, dto.status); }
}
