import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtAuthGuard } from "@tradefuel/shared-auth";
import type { RequestUser } from "@tradefuel/shared-types";
import { Client, type ClientMeta } from "../common/client-meta";
import { AuthService } from "./auth.service";
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  GoogleLoginDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  ResetPasswordDto,
} from "./dto/auth.dto";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Whether sign-up is open and Google sign-in is set up, for the sign-in screens. */
  @Get("options")
  options() {
    return this.auth.options();
  }

  /** Create an email/password account. Returns the user and a token pair. */
  @Post("register")
  register(@Body() dto: RegisterDto, @Client() meta: ClientMeta) {
    return this.auth.register(dto, meta);
  }

  /** Sign in with email and password. */
  @Post("login")
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Client() meta: ClientMeta) {
    return this.auth.login(dto.email, dto.password, meta);
  }

  /** Sign in or sign up with a Google ID token (web or mobile). */
  @Post("google")
  @HttpCode(200)
  google(@Body() dto: GoogleLoginDto, @Client() meta: ClientMeta) {
    return this.auth.loginWithGoogle(dto.idToken, meta);
  }

  /** Swap a refresh token for a new token pair. The old refresh token stops working. */
  @Post("refresh")
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto, @Client() meta: ClientMeta) {
    return this.auth.refresh(dto.refreshToken, meta);
  }

  /** Sign out this device. */
  @Post("logout")
  @HttpCode(200)
  logout(@Body() dto: RefreshDto) {
    return this.auth.logout(dto.refreshToken);
  }

  /** Sign out every device. */
  @Post("logout-all")
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  logoutAll(@CurrentUser() user: RequestUser) {
    return this.auth.logoutAll(user.id);
  }

  /** Email a password-reset link. Same answer whether or not the account exists. */
  @Post("password/forgot")
  @HttpCode(200)
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.email);
  }

  /** Set a new password with the emailed token. Signs out every device. */
  @Post("password/reset")
  @HttpCode(200)
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.password);
  }

  /** Change (or, for Google-only accounts, set) the password. */
  @Post("password/change")
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  change(@CurrentUser() user: RequestUser, @Body() dto: ChangePasswordDto, @Client() meta: ClientMeta) {
    return this.auth.changePassword(user.id, dto, meta);
  }
}
