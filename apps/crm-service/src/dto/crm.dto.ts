import {
  CALL_OUTCOMES, CAMPAIGN_CHANNELS, CAMPAIGN_STATUSES, CHANNELS, COMPANY_STATUSES, JOB_STAGES, LEAD_STATUSES, MEMBER_ROLES, PAY_METHODS,
  PHOTO_TAGS, PLANS, REVIEW_PLATFORMS, SOURCES,
} from "@tradefuel/shared-types";
import { applyDecorators } from "@nestjs/common";
import { PartialType, PickType } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength,
  Min, MinLength, ValidateIf, ValidateNested,
} from "class-validator";

/* ── Building blocks ── */
const trim = () => Transform(({ value }) => (typeof value === "string" ? value.trim() : value));
/** Required text. */
const Text = (max = 200) => applyDecorators(trim(), IsString(), MinLength(1), MaxLength(max));
/** Text that may be empty or left out. */
const Opt = (max = 200) => applyDecorators(trim(), IsOptional(), IsString(), MaxLength(max));
/** Email that may be empty or left out. */
const OptEmail = () => applyDecorators(trim(), ValidateIf((_o, v) => v !== undefined && v !== ""), IsEmail(), MaxLength(200));
const Money = () => applyDecorators(IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(9_999_999));
const Count = (max = 100_000_000) => applyDecorators(IsInt(), Min(0), Max(max));

/* ── Company, team ── */
export class CreateCompanyDto {
  @Text(120) name: string;
  @Opt(60) trade?: string;
}
export class CreateClientDto extends CreateCompanyDto {
  @trim() @IsEmail() @MaxLength(200) ownerEmail: string;
  @IsIn(PLANS) plan: string;
}
class AiDto {
  @IsBoolean() answerCalls: boolean;
  @IsBoolean() textBack: boolean;
  @IsBoolean() blockSpam: boolean;
  @IsInt() @Min(0) @Max(60) ringSeconds: number;
  @Matches(/^\d\d:\d\d$/) from: string;
  @Matches(/^\d\d:\d\d$/) to: string;
  @IsString() @MaxLength(500) greeting: string;
}
class PaymentsDto {
  @IsBoolean() card: boolean;
  @IsBoolean() bank: boolean;
  @IsBoolean() reminders: boolean;
  @IsIn(["business", "customer"]) feePaidBy: string;
}
class NotifyDto {
  @IsBoolean() newLead: boolean;
  @IsBoolean() missedCall: boolean;
  @IsBoolean() quoteAnswered: boolean;
  @IsBoolean() invoicePaid: boolean;
}
export class UpdateCompanyDto {
  @IsOptional() @Text(120) name?: string;
  @Opt(60) trade?: string;
  @Opt(40) phone?: string;
  @OptEmail() email?: string;
  @Opt() website?: string;
  @Opt(300) address?: string;
  @Opt(300) serviceArea?: string;
  @Opt() hours?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(40) @IsString({ each: true }) @MaxLength(80, { each: true }) services?: string[];
  @IsOptional() @ValidateNested() @Type(() => AiDto) ai?: AiDto;
  @IsOptional() @ValidateNested() @Type(() => PaymentsDto) payments?: PaymentsDto;
  @IsOptional() @ValidateNested() @Type(() => NotifyDto) notify?: NotifyDto;
}
export class UpdatePlanDto {
  @IsOptional() @IsIn([...PLANS, ""]) plan?: string;
  @IsOptional() @IsIn(COMPANY_STATUSES) status?: string;
}
export class InviteDto {
  @trim() @IsEmail() @MaxLength(200) email: string;
  @IsIn(MEMBER_ROLES) role: string;
}
export class AcceptInviteDto {
  @Text(100) token: string;
}
export class RoleDto extends PickType(InviteDto, ["role"]) {}

/* ── Leads, customers, jobs ── */
export class CreateLeadDto {
  @Text(120) name: string;
  @Opt(40) phone?: string;
  @OptEmail() email?: string;
  @Opt(80) city?: string;
  @Opt(80) service?: string;
  @IsIn(SOURCES) source: string;
  @IsOptional() @Money() value?: number;
  @Opt(2000) message?: string;
}
export class LeadStatusDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @IsUUID("all", { each: true }) ids: string[];
  @IsIn(LEAD_STATUSES) status: string;
}
export class NoteDto {
  @Text(2000) text: string;
}
export class CustomerDto {
  @Text(120) name: string;
  @Opt(40) phone?: string;
  @OptEmail() email?: string;
  @Opt() address?: string;
  @Opt(80) city?: string;
  @Opt(2000) notes?: string;
}
export class UpdateCustomerDto extends PartialType(CustomerDto) {}
/** Rows from a phone or spreadsheet export; messy emails are dropped rather than refusing the file. */
class ImportRow {
  @Text(120) name: string;
  @Opt() phone?: string;
  @Opt() email?: string;
  @Opt() address?: string;
  @Opt() city?: string;
  @Opt(2000) notes?: string;
}
export class ImportCustomersDto {
  @IsArray() @ArrayMaxSize(2000) @ValidateNested({ each: true }) @Type(() => ImportRow) rows: ImportRow[];
}
export class CreateJobDto {
  @IsUUID() customerId: string;
  @Text() title: string;
  @Opt(200) service?: string;
  @IsOptional() @Money() value?: number;
  @IsOptional() @IsBoolean() urgent?: boolean;
  @Opt() address?: string;
}
export class UpdateJobDto {
  @IsOptional() @IsIn(JOB_STAGES) stage?: string;
  @IsOptional() @Text() title?: string;
  @IsOptional() @Money() value?: number;
  @IsOptional() @IsBoolean() urgent?: boolean;
}
export class PhotoTagDto {
  @IsIn(PHOTO_TAGS) tag: string;
}

/* ── Quotes and invoices ── */
class LineItemDto {
  @Text(60) id: string;
  @Text(500) description: string;
  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) @Max(100_000) qty: number;
  @Money() price: number;
}
export class QuoteDto {
  @IsUUID() customerId: string;
  @IsUUID() jobId: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => LineItemDto) items: LineItemDto[];
  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) @Max(20) taxPct: number;
  @Opt(4000) terms?: string;
}
export class InvoiceDto extends QuoteDto {
  @IsOptional() @IsDateString() due?: string;
}
export class PayDto {
  @IsIn(PAY_METHODS) method: string;
}

/* ── Inbox, calendar ── */
export class UpdateThreadDto {
  @IsOptional() @IsBoolean() unread?: boolean;
  @IsOptional() @IsBoolean() spam?: boolean;
  @IsOptional() @IsBoolean() autoReply?: boolean;
}
export class CustomerIdDto {
  @IsUUID() customerId: string;
}
export class AppointmentDto {
  @IsUUID() customerId: string;
  @Text(80) service: string;
  @IsDateString() start: string;
  @IsInt() @Min(15) @Max(1440) durationMin: number;
  @Opt(80) tech?: string;
}
export class AppointmentStatusDto {
  @IsIn(["Confirmed", "Pending", "Completed"]) status: string;
}

/* ── Marketing ── */
export class PostDto {
  @Text(2200) text: string;
  /** A photo from one of this company's jobs. */
  @IsOptional() @IsString() @MaxLength(300) photo?: string | null;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsIn(CHANNELS, { each: true }) channels: string[];
  @IsDateString() date: string;
  @IsIn(["Needs approval", "Scheduled"]) status: string;
}
export class UpdatePostDto extends PartialType(PostDto) {}
export class JobIdDto {
  @IsUUID() jobId: string;
}
export class UpdateShowcaseDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MaxLength(4000) text?: string;
  @IsOptional() @IsIn(["Draft", "Published"]) status?: string;
}
export class EmailDto {
  @Text() subject: string;
  @Text(10_000) body: string;
  @IsArray() @ArrayMaxSize(2000) @ArrayUnique() @IsUUID("all", { each: true }) customerIds: string[];
}
export class PriceItemDto {
  @Text(80) service: string;
  @Text(500) description: string;
  @Money() price: number;
  @Text(20) unit: string;
}
export class ReplyDto {
  @Text(4000) reply: string;
}
export class ReviewDto {
  @Text(120) author: string;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsIn(REVIEW_PLATFORMS) platform: string;
  @Text(4000) text: string;
}
export class CampaignDto {
  @Text(120) name: string;
  @IsIn(CAMPAIGN_CHANNELS) channel: string;
  @IsIn(CAMPAIGN_STATUSES) status: string;
  @Money() budget: number;
}
export class UpdateCampaignDto extends PartialType(CampaignDto) {}
export class AdStatDto {
  @Matches(/^\d{4}-\d\d-\d\d$/) @IsDateString() date: string;
  @Money() spend: number;
  @Count() impressions: number;
  @Count() clicks: number;
  @Count() leads: number;
}
export class SiteDto {
  @Text(120) name: string;
  @Text(300) @Matches(/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i, { message: "url should look like example.com/page, without https://" }) url: string;
  @IsIn(["Website", "Landing page"]) type: string;
  @IsIn(["Live", "Draft"]) status: string;
  @Count() visitors: number;
  @IsNumber() @Min(0) @Max(100) conversion: number;
  @Count(100) speed: number;
}
export class SupportRequestDto extends NoteDto {}
export class RequestStatusDto {
  @IsIn(["Open", "Done"]) status: string;
}
export class BillDto {
  @Text(300) description: string;
  @Money() amount: number;
}
export class BillStatusDto {
  @IsIn(["Due", "Paid"]) status: string;
}

/* ── Open endpoints ── */
export class SignQuoteDto {
  @Text(120) @MinLength(3) name: string;
}
export class IntakeLeadDto {
  @Text(120) name: string;
  @Opt(40) phone?: string;
  @OptEmail() email?: string;
  @Opt(80) city?: string;
  @Opt(80) service?: string;
  @Opt(2000) message?: string;
  @IsOptional() @IsIn(SOURCES) source?: string;
}
export class IntakeCallDto {
  @Text(40) phone: string;
  @Opt(120) caller?: string;
  @IsOptional() @IsIn(SOURCES) source?: string;
  @IsOptional() @Count(86_400) durationSec?: number;
  @IsIn(CALL_OUTCOMES) outcome: string;
}
