import { Injectable } from '@nestjs/common';
import {
  PayOS,
  type CreatePaymentLinkRequest,
  type CreatePaymentLinkResponse,
  type PaymentLink,
  type Webhook,
  type WebhookData,
} from '@payos/node';
import { DEFAULT_TENANT_ID } from '../constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';

const SETTING_KEYS = ['payos.client_id', 'payos.api_key', 'payos.checksum_key'] as const;

/**
 * Thin wrapper around the PayOS SDK. Credentials live in `SystemSetting`
 * (admin > Cấu hình hệ thống > Thanh toán), not env vars — mirrors how the
 * AI assistant's provider keys work (AiAssistantService.getAiSettings()),
 * so admins can rotate them from the UI without a redeploy. A fresh client
 * is built per call (cheap — no persistent connection) so a key change
 * takes effect on the very next request, no restart needed.
 */
@Injectable()
export class PayosService {
  constructor(private readonly prisma: PrismaService) {}

  private async getClient(): Promise<PayOS | null> {
    const rows = await this.prisma.systemSetting.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, key: { in: [...SETTING_KEYS] } },
    });
    const byKey = new Map(rows.map((r) => [r.key, r.value]));
    const clientId = byKey.get('payos.client_id');
    const apiKey = byKey.get('payos.api_key');
    const checksumKey = byKey.get('payos.checksum_key');
    if (!clientId || !apiKey || !checksumKey) return null;
    return new PayOS({ clientId, apiKey, checksumKey });
  }

  async isConfigured(): Promise<boolean> {
    return (await this.getClient()) !== null;
  }

  async createPaymentLink(data: CreatePaymentLinkRequest): Promise<CreatePaymentLinkResponse> {
    const client = await this.getClient();
    if (!client) throw new Error('PayOS chưa được cấu hình');
    return client.paymentRequests.create(data);
  }

  /** Pull-based status check (PayOS -> us), used as a fallback for local dev
   * where PayOS's webhook (push, them -> us) can never reach localhost. */
  async getPaymentLink(orderCode: number): Promise<PaymentLink | null> {
    const client = await this.getClient();
    if (!client) return null;
    return client.paymentRequests.get(orderCode);
  }

  /** Verifies the webhook's signature and returns the trustworthy payload —
   * throws if the signature doesn't match (`InvalidSignatureError`), so
   * callers must never act on webhook data without going through this. */
  async verifyWebhook(webhook: Webhook): Promise<WebhookData> {
    const client = await this.getClient();
    if (!client) throw new Error('PayOS chưa được cấu hình');
    return client.webhooks.verify(webhook);
  }
}
