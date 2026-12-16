import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from "@tradefuel/shared-auth";
import type { RequestUser } from "@tradefuel/shared-types";
import { AdminUpdateUserDto, ListUsersQuery, UpdateProfileDto } from "./dto/users.dto";
import { UsersService } from "./users.service";

@ApiTags("users")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** The signed-in user. */
  @Get("me")
  me(@CurrentUser() user: RequestUser) {
    return this.users.get(user.id);
  }

  @Patch("me")
  updateMe(@CurrentUser() user: RequestUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(user.id, dto);
  }

  /** Trade Fuel team only. */
  @Get()
  @Roles("ADMIN", "STAFF")
  list(@Query() query: ListUsersQuery) {
    return this.users.list(query);
  }

  @Get(":id")
  @Roles("ADMIN", "STAFF")
  get(@Param("id", ParseUUIDPipe) id: string) {
    return this.users.get(id);
  }

  /** Admins only: rename, change role, enable/disable. */
  @Patch(":id")
  @Roles("ADMIN")
  update(
    @CurrentUser() actor: RequestUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.users.adminUpdate(actor.id, id, dto);
  }
}
