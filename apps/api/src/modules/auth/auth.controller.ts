import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { PushService } from '../notifications/push.service';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { CurrentUser } from './current-user.decorator';
import {
  ImageStorageService,
  MAX_IMAGE_BYTES,
  type UploadedImageFile,
} from '../provider/image-storage.service';
import {
  FirebaseExchangeDto,
  RefreshDto,
  SetActiveRoleDto,
  UpdateProfileDto,
  RegisterPushTokenDto,
  SelectAccountTypeDto,
  VerificationSubmissionDto,
  NotificationPreferencesDto,
} from './dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('firebase/exchange')
  exchangeFirebaseToken(@Body() dto: FirebaseExchangeDto) {
    return this.auth.exchangeFirebaseToken(dto.idToken, dto.accountType);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }
}

@Controller('me')
export class MeController {
  constructor(
    private readonly auth: AuthService,
    private readonly images: ImageStorageService,
    private readonly push: PushService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  me(@CurrentUser() user: { id: string }) {
    return this.auth.me(user.id);
  }

  /** Deletes the signed-in account (Play Store and App Store requirement). */
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Delete()
  deleteAccount(@CurrentUser() user: { id: string }) {
    return this.auth.deleteOwnAccount(user.id);
  }

  /**
   * "I'm 18 or older", from the agreement sheet. Recorded only: requests from
   * people who haven't answered are not refused, so older builds keep working.
   */
  @UseGuards(JwtAuthGuard)
  @Post('age-confirmation')
  confirmAge(@CurrentUser() user: { id: string }) {
    return this.auth.confirmAge(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('account-type')
  selectAccountType(@CurrentUser() user: { id: string }, @Body() dto: SelectAccountTypeDto) {
    return this.auth.selectAccountType(user.id, dto.accountType);
  }

  @UseGuards(JwtAuthGuard)
  @Post('role')
  setRole(@CurrentUser() user: { id: string }, @Body() dto: SetActiveRoleDto) {
    return this.auth.setActiveRole(user.id, dto.role);
  }

  @UseGuards(JwtAuthGuard)
  @Patch()
  updateProfile(@CurrentUser() user: { id: string }, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('notification-preferences')
  notificationPreferences(
    @CurrentUser() user: { id: string },
    @Body() dto: NotificationPreferencesDto,
  ) {
    return this.auth.updateNotificationPreferences(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('images')
  @UseInterceptors(FileInterceptor('image', { limits: { files: 1, fileSize: MAX_IMAGE_BYTES } }))
  uploadImage(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: UploadedImageFile | undefined,
  ) {
    return this.images.save(file, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('push-token')
  registerPushToken(@CurrentUser() user: { id: string }, @Body() dto: RegisterPushTokenDto) {
    return this.auth.registerPushToken(user.id, dto);
  }

  /** Sends a test notification to the signed-in user's devices and reports the outcome. */
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('push-test')
  pushTest(@CurrentUser() user: { id: string }) {
    return this.push.sendTest(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('verification')
  verification(@CurrentUser() user: { id: string }) {
    return this.auth.getVerification(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('verification')
  submitVerification(@CurrentUser() user: { id: string }, @Body() dto: VerificationSubmissionDto) {
    return this.auth.submitVerification(user.id, dto);
  }
}
