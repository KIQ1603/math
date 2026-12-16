import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { MailService } from '../../common/mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { VerifyResetOtpDto } from './dto/verify-reset-otp.dto';
import { LoginThrottleService } from './login-throttle.service';
import { generateOtpCode, OtpPurpose } from './otp.util';

const BCRYPT_ROUNDS = 12;
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const GENERIC_LOGIN_ERROR = 'Email hoặc mật khẩu không đúng';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    email: string;
    fullName: string | null;
    roleCode: string;
    avatarUrl: string | null;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly loginThrottle: LoginThrottleService,
    private readonly mailService: MailService,
  ) {}

  async register(dto: RegisterDto, deviceInfo?: string, ipAddress?: string): Promise<AuthTokens> {
    const existing = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: DEFAULT_TENANT_ID, email: dto.email } },
    });
    if (existing) {
      throw new ConflictException('Email đã được sử dụng');
    }

    const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
    if (!role) {
      throw new ConflictException('Vai trò không hợp lệ');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        email: dto.email,
        passwordHash,
        fullName: dto.fullName,
        roleId: role.id,
      },
    });

    return this.issueTokens(
      user.id,
      user.email,
      role.code,
      user.fullName,
      user.avatarUrl,
      deviceInfo,
      ipAddress,
    );
  }

  async login(dto: LoginDto, deviceInfo?: string, ipAddress?: string): Promise<AuthTokens> {
    if (await this.loginThrottle.isLocked(DEFAULT_TENANT_ID, dto.email, ipAddress)) {
      throw new UnauthorizedException(
        'Tài khoản tạm khóa do đăng nhập sai quá 5 lần, thử lại sau 15 phút',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: DEFAULT_TENANT_ID, email: dto.email } },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      await this.loginThrottle.registerFailure(DEFAULT_TENANT_ID, dto.email, ipAddress);
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      await this.loginThrottle.registerFailure(DEFAULT_TENANT_ID, dto.email, ipAddress);
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    await this.loginThrottle.reset(DEFAULT_TENANT_ID, dto.email, ipAddress);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    return this.issueTokens(
      user.id,
      user.email,
      user.role.code,
      user.fullName,
      user.avatarUrl,
      deviceInfo,
      ipAddress,
    );
  }

  async refresh(rawToken: string): Promise<AuthTokens> {
    const { sessionId, secret } = this.parseOpaqueToken(rawToken);
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { user: { include: { role: true } } },
    });

    if (
      !session ||
      session.isRevoked ||
      !session.user.isActive ||
      session.expiresAt < new Date() ||
      !(await bcrypt.compare(secret, session.refreshTokenHash))
    ) {
      throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn');
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: { isRevoked: true },
    });

    return this.issueTokens(
      session.user.id,
      session.user.email,
      session.user.role.code,
      session.user.fullName,
      session.user.avatarUrl,
      session.deviceInfo ?? undefined,
      session.ipAddress ?? undefined,
    );
  }

  /** First-time Google sign-in creates a user with no usable password (a
   * random hash — `passwordHash` is a required column) and `emailVerified:
   * true` since Google already verified the address. If a password-based
   * account with the same email already exists, this just logs into it —
   * `dto.roleCode` is ignored in that case so a Google login can never
   * silently change an existing account's role. */
  async loginWithGoogle(
    dto: GoogleAuthDto,
    deviceInfo?: string,
    ipAddress?: string,
  ): Promise<AuthTokens> {
    const clientId = this.configService.get<string>('google.clientId');
    if (!clientId) {
      throw new BadRequestException('Đăng nhập bằng Google chưa được cấu hình trên hệ thống');
    }

    const client = new OAuth2Client(clientId);
    let payload: { email?: string; email_verified?: boolean; name?: string; picture?: string } | undefined;
    try {
      const ticket = await client.verifyIdToken({ idToken: dto.idToken, audience: clientId });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Token Google không hợp lệ hoặc đã hết hạn');
    }

    if (!payload?.email || !payload.email_verified) {
      throw new UnauthorizedException('Tài khoản Google chưa xác minh email');
    }

    let user = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: DEFAULT_TENANT_ID, email: payload.email } },
      include: { role: true },
    });

    if (user && !user.isActive) {
      throw new UnauthorizedException('Tài khoản đã bị khóa');
    }

    // The password-registration flow never proved this address belongs to
    // whoever chose the password, but Google just did prove it belongs to the
    // person signing in now. Drop the unproven password and every session
    // opened with it, otherwise someone who pre-registered a victim's email
    // would keep access to the account the victim is about to use.
    if (user && !user.emailVerified) {
      const unusablePassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS);
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: unusablePassword, emailVerified: true },
        }),
        this.prisma.session.updateMany({
          where: { userId: user.id, isRevoked: false },
          data: { isRevoked: true },
        }),
      ]);
    }

    if (!user) {
      const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode ?? 'student' } });
      if (!role) {
        throw new ConflictException('Vai trò không hợp lệ');
      }
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomPassword, BCRYPT_ROUNDS);
      user = await this.prisma.user.create({
        data: {
          tenantId: DEFAULT_TENANT_ID,
          email: payload.email,
          passwordHash,
          fullName: payload.name ?? null,
          avatarUrl: payload.picture ?? null,
          roleId: role.id,
          emailVerified: true,
        },
        include: { role: true },
      });
      void this.mailService.sendWelcomeGoogle(user.email);
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });

    return this.issueTokens(
      user.id,
      user.email,
      user.role.code,
      user.fullName,
      user.avatarUrl,
      deviceInfo,
      ipAddress,
    );
  }

  async logout(rawToken: string): Promise<void> {
    const { sessionId, secret } = this.parseOpaqueToken(rawToken);
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session || !(await bcrypt.compare(secret, session.refreshTokenHash))) {
      return;
    }
    await this.prisma.session.update({
      where: { id: session.id },
      data: { isRevoked: true },
    });
  }

  async logoutAllDevices(userId: number): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async changePassword(userId: number, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Mật khẩu hiện tại không đúng');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.session.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
    });
  }

  /** Never reveals whether the email exists — always returns a generic success. */
  async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: DEFAULT_TENANT_ID, email: dto.email } },
    });
    if (!user) {
      return;
    }
    // Silent, like the unknown-email case — the previous code is still valid.
    if (await this.hasRecentOtp(user.id, 'password_reset')) {
      return;
    }

    // At most one active password_reset code per user — same convention as
    // sendEmailVerificationOtp below, instead of accumulating open codes.
    await this.prisma.userOtp.updateMany({
      where: { userId: user.id, purpose: 'password_reset', used: false },
      data: { used: true },
    });

    const code = generateOtpCode();
    const codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);
    await this.prisma.userOtp.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        userId: user.id,
        purpose: 'password_reset',
        codeHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    await this.mailService.sendOtp(user.email, 'password_reset', code);
  }

  /** Shared by `verifyResetOtp` (checkpoint only, before the UI reveals the
   * new-password step) and `resetPassword` (re-checks for real at submit
   * time — never trust that the client only submits after a successful
   * verify call). Leaves the OTP row untouched (still unused) on success, so
   * the caller decides whether/when to consume it. */
  private async assertValidResetOtp(email: string, code: string) {
    const user = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: DEFAULT_TENANT_ID, email } },
    });
    // Same generic error whether the email doesn't exist or the code is wrong —
    // never reveal which one it was.
    const genericError = 'Mã OTP không hợp lệ hoặc đã hết hạn';
    if (!user) throw new UnauthorizedException(genericError);

    const otp = await this.prisma.userOtp.findFirst({
      where: { userId: user.id, purpose: 'password_reset', used: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp || otp.expiresAt < new Date()) {
      throw new UnauthorizedException(genericError);
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new UnauthorizedException('Bạn đã nhập sai quá số lần cho phép, hãy yêu cầu mã mới');
    }

    const matches = await bcrypt.compare(code, otp.codeHash);
    if (!matches) {
      await this.prisma.userOtp.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Mã OTP không đúng');
    }

    return { user, otp };
  }

  /** Checkpoint the "Quên mật khẩu" UI calls right after the OTP digits are
   * filled in, so the new-password step only ever appears once the code is
   * confirmed correct — doesn't consume the code. */
  async verifyResetOtp(dto: VerifyResetOtpDto): Promise<void> {
    await this.assertValidResetOtp(dto.email, dto.code);
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const { user, otp } = await this.assertValidResetOtp(dto.email, dto.code);

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.userOtp.update({ where: { id: otp.id }, data: { used: true } });
      await tx.session.updateMany({
        where: { userId: user.id, isRevoked: false },
        data: { isRevoked: true },
      });
    });
  }

  async sendEmailVerificationOtp(userId: number): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.emailVerified) {
      throw new BadRequestException('Email đã được xác thực');
    }
    if (await this.hasRecentOtp(userId, 'email_verification')) {
      throw new BadRequestException('Vui lòng đợi 1 phút trước khi yêu cầu mã mới');
    }

    // Invalidate any still-open code for this purpose before minting a new one —
    // keeps at most one active OTP per (user, purpose) instead of accumulating rows.
    await this.prisma.userOtp.updateMany({
      where: { userId, purpose: 'email_verification', used: false },
      data: { used: true },
    });

    const code = generateOtpCode();
    const codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);
    await this.prisma.userOtp.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        userId,
        purpose: 'email_verification',
        codeHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    await this.mailService.sendOtp(user.email, 'email_verification', code);
  }

  async verifyEmailOtp(userId: number, dto: VerifyEmailOtpDto): Promise<void> {
    const otp = await this.prisma.userOtp.findFirst({
      where: { userId, purpose: 'email_verification', used: false },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp || otp.expiresAt < new Date()) {
      throw new UnauthorizedException('Mã OTP không hợp lệ hoặc đã hết hạn');
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new UnauthorizedException('Bạn đã nhập sai quá số lần cho phép, hãy yêu cầu mã mới');
    }

    const matches = await bcrypt.compare(dto.code, otp.codeHash);
    if (!matches) {
      await this.prisma.userOtp.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Mã OTP không đúng');
    }

    await this.prisma.$transaction([
      this.prisma.userOtp.update({ where: { id: otp.id }, data: { used: true } }),
      this.prisma.user.update({ where: { id: userId }, data: { emailVerified: true } }),
    ]);
  }

  private async hasRecentOtp(userId: number, purpose: OtpPurpose): Promise<boolean> {
    const recent = await this.prisma.userOtp.findFirst({
      where: {
        userId,
        purpose,
        used: false,
        createdAt: { gt: new Date(Date.now() - OTP_RESEND_COOLDOWN_MS) },
      },
      select: { id: true },
    });
    return recent !== null;
  }

  private async issueTokens(
    userId: number,
    email: string,
    roleCode: string,
    fullName: string | null,
    avatarUrl: string | null,
    deviceInfo?: string,
    ipAddress?: string,
  ): Promise<AuthTokens> {
    const accessToken = this.jwtService.sign(
      { sub: userId, tenantId: DEFAULT_TENANT_ID, roleCode, email },
      {
        secret: this.configService.get<string>('jwt.accessSecret'),
        expiresIn: this.configService.get<string>('jwt.accessExpiresIn'),
      },
    );

    const secret = crypto.randomBytes(32).toString('hex');
    const refreshTokenHash = await bcrypt.hash(secret, BCRYPT_ROUNDS);
    const session = await this.prisma.session.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        userId,
        refreshTokenHash,
        deviceInfo,
        ipAddress,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return {
      accessToken,
      refreshToken: `${session.id}.${secret}`,
      user: { id: userId, email, fullName, roleCode, avatarUrl },
    };
  }

  private parseOpaqueToken(raw: string): { sessionId: number; secret: string } {
    const separatorIndex = raw.indexOf('.');
    if (separatorIndex === -1) {
      throw new UnauthorizedException('Token không hợp lệ');
    }
    const sessionId = parseInt(raw.slice(0, separatorIndex), 10);
    const secret = raw.slice(separatorIndex + 1);
    if (!Number.isInteger(sessionId) || !secret) {
      throw new UnauthorizedException('Token không hợp lệ');
    }
    return { sessionId, secret };
  }
}
