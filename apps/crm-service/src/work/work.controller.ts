import { Body, Controller, Delete, HttpCode, Param, ParseUUIDPipe, Patch, Post, UploadedFiles, UseGuards, UseInterceptors } from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "@tradefuel/shared-auth";
import { Company, CompanyGuard, type CompanyCtx } from "../common/company.guard";
import {
  AppointmentDto, AppointmentStatusDto, CreateJobDto, CreateLeadDto, CustomerDto, CustomerIdDto, ImportCustomersDto, LeadStatusDto, NoteDto, PhotoTagDto, UpdateCustomerDto,
  UpdateJobDto, UpdateThreadDto,
} from "../dto/crm.dto";
import { WorkService } from "./work.service";

const Id = () => Param("id", ParseUUIDPipe);

@ApiTags("work")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, CompanyGuard)
@Controller("crm")
export class WorkController {
  constructor(private readonly work: WorkService) {}

  @Post("leads") addLead(@Company() c: CompanyCtx, @Body() dto: CreateLeadDto) { return this.work.addLead(c.id, dto); }
  /** Move one or many leads to a status. */
  @Patch("leads/status") leadStatus(@Company() c: CompanyCtx, @Body() dto: LeadStatusDto) { return this.work.setLeadStatus(c.id, dto); }
  @Post("leads/:id/notes") leadNote(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: NoteDto) { return this.work.addLeadNote(c.id, id, dto.text); }
  /** Make a job (and a customer, if new) from a lead. Returns the job. */
  @Post("leads/:id/job") leadToJob(@Company() c: CompanyCtx, @Id() id: string) { return this.work.leadToJob(c.id, id); }

  @Post("customers") addCustomer(@Company() c: CompanyCtx, @Body() dto: CustomerDto) { return this.work.addCustomer(c.id, dto); }
  @Post("customers/import") importCustomers(@Company() c: CompanyCtx, @Body() dto: ImportCustomersDto) { return this.work.importCustomers(c.id, dto); }
  @Patch("customers/:id") updateCustomer(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: UpdateCustomerDto) { return this.work.updateCustomer(c.id, id, dto); }

  @Post("jobs") addJob(@Company() c: CompanyCtx, @Body() dto: CreateJobDto) { return this.work.addJob(c.id, dto); }
  @Patch("jobs/:id") updateJob(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: UpdateJobDto) { return this.work.updateJob(c.id, id, dto); }
  @Post("jobs/:id/notes") addNote(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: NoteDto) { return this.work.addNote(c.id, id, dto.text); }
  /** multipart/form-data, field "photos": up to 10 images of 10 MB. */
  @Post("jobs/:id/photos")
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(FilesInterceptor("photos", 10, { limits: { fileSize: 10 * 1024 * 1024 } }))
  addPhotos(@Company() c: CompanyCtx, @Id() id: string, @UploadedFiles() files: Express.Multer.File[] = []) { return this.work.addPhotos(c.id, id, files.map((f) => f.buffer)); }
  @Post("jobs/:id/review-request") @HttpCode(200) askReview(@Company() c: CompanyCtx, @Id() id: string) { return this.work.askReview(c.id, id); }
  @Patch("photos/:id") tagPhoto(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: PhotoTagDto) { return this.work.tagPhoto(c.id, id, dto.tag); }
  @Delete("photos/:id") removePhoto(@Company() c: CompanyCtx, @Id() id: string) { return this.work.removePhoto(c.id, id); }

  /** The conversation with a customer, started if there isn't one. */
  @Post("threads") @HttpCode(200) openThread(@Company() c: CompanyCtx, @Body() dto: CustomerIdDto) { return this.work.openThread(c.id, dto.customerId); }
  @Patch("threads/:id") updateThread(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: UpdateThreadDto) { return this.work.updateThread(c.id, id, dto); }
  @Post("threads/:id/messages") sendMessage(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: NoteDto) { return this.work.sendMessage(c.id, id, dto.text); }
  @Post("threads/:id/customer") threadToCustomer(@Company() c: CompanyCtx, @Id() id: string) { return this.work.threadToCustomer(c.id, id); }

  @Post("appointments") addAppointment(@Company() c: CompanyCtx, @Body() dto: AppointmentDto) { return this.work.addAppointment(c.id, dto); }
  @Patch("appointments/:id") setAppointment(@Company() c: CompanyCtx, @Id() id: string, @Body() dto: AppointmentStatusDto) { return this.work.setAppointment(c.id, id, dto.status); }
  @Delete("appointments/:id") removeAppointment(@Company() c: CompanyCtx, @Id() id: string) { return this.work.removeAppointment(c.id, id); }
}
