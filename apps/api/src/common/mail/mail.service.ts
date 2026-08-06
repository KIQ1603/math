import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { notificationEmail, otpEmail, tempPasswordEmail, welcomeGoogleEmail } from './mail-templates';

/**
 * Thin wrapper around Resend — every send is best-effort: failures are
 * logged, never thrown, so a flaky mail provider can't break auth/admin/
 * notification flows that only need the email as a side effect.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly fromHeader: string;
  private readonly appBaseUrl: string;
  private readonly isProduction: boolean;

  constructor(private readonly configService: ConfigService) {
    this.isProduction = this.configService.get<string>('nodeEnv') === 'production';
    const apiKey = this.configService.get<string>('mail.resendApiKey');
    this.resend = apiKey ? new Resend(apiKey) : null;
    if (!this.resend) {
      this.logger.warn('RESEND_API_KEY not set — emails will be logged instead of sent.');
    }

    const fromName = this.configService.get<string>('mail.fromName')!;
    const fromEmail = this.configService.get<string>('mail.fromEmail')!;
    this.fromHeader = `${fromName} <${fromEmail}>`;
    this.appBaseUrl = this.configService.get<string[]>('corsOrigin')?.[0] ?? '';
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    if (!this.resend) {
      this.logger.warn(`[mail:skip] to=${to} subject="${subject}"`);
      return;
    }
    try {
      const { error } = await this.resend.emails.send({ from: this.fromHeader, to, subject, html });
      if (error) {
        this.logger.error(`Resend rejected email to ${to}: ${error.message}`);
      }
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}: ${err instanceof Error ? err.message : err}`);
    }
  }

  async sendOtp(to: string, purpose: 'email_verification' | 'password_reset', code: string): Promise<void> {
    // Resend's shared onboarding@resend.dev sender only delivers to the
    // Resend account's own signup address until a sending domain is verified
    // — every other recipient gets a silent (logged, non-throwing) failure.
    // Logging the raw code outside production keeps OTP flows testable in
    // the meantime, exactly like before Resend was wired in.
    if (!this.isProduction) {
      this.logger.debug(`[dev] OTP for ${to} (${purpose}): ${code}`);
    }
    const { subject, html } = otpEmail(purpose, code);
    await this.send(to, subject, html);
  }

  async sendTempPassword(to: string, tempPassword: string): Promise<void> {
    if (!this.isProduction) {
      this.logger.debug(`[dev] Temp password for ${to}: ${tempPassword}`);
    }
    const { subject, html } = tempPasswordEmail(to, tempPassword);
    await this.send(to, subject, html);
  }

  async sendWelcomeGoogle(to: string): Promise<void> {
    const { subject, html } = welcomeGoogleEmail(to);
    await this.send(to, subject, html);
  }

  async sendNotification(to: string, title: string, body: string | undefined, linkUrl: string | undefined): Promise<void> {
    const absoluteLink = linkUrl && this.appBaseUrl ? `${this.appBaseUrl}${linkUrl}` : linkUrl;
    const { subject, html } = notificationEmail(title, body, absoluteLink);
    await this.send(to, subject, html);
  }
}
