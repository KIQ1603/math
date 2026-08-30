import { Injectable } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';

const DEFAULT_SYSTEM_PROMPT =
  'Bạn là trợ lý AI hỗ trợ học Toán cho học sinh Việt Nam. Giải thích rõ ràng, ngắn gọn, theo từng bước. ' +
  'Dùng LaTeX (bọc trong $...$ hoặc $$...$$) khi viết công thức toán học.';

export type AiProvider = 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'nvidia';
const KNOWN_PROVIDERS: AiProvider[] = ['openai', 'anthropic', 'gemini', 'openrouter', 'nvidia'];
// Every provider except Anthropic and Gemini speaks the exact same
// OpenAI-style /chat/completions shape — just a different base URL and key.
const OPENAI_COMPATIBLE_BASE_URLS: Partial<Record<AiProvider, string>> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  nvidia: 'https://integrate.api.nvidia.com/v1/chat/completions',
};

export interface AiHistoryMessage {
  role: string;
  content: string;
  imageUrl?: string | null;
}

export interface AiSettings {
  provider: AiProvider;
  apiKey: string | null;
  model: string | null;
  systemPrompt: string;
}

/** Single place that knows how to read the admin-configured AI provider
 * (Cấu hình hệ thống → Trợ lý AI, stored in system_settings) and call it —
 * shared by the student/teacher chat assistant (ai-assistant.service.ts)
 * and admin content-generation (ai-content.service.ts) so both agree on the
 * same provider/model/key and don't duplicate the request-shape-per-provider
 * logic. Callers decide how to handle a thrown error (the chat assistant
 * degrades to a friendly fallback message; content generation surfaces it
 * as a real error since silently returning fallback text there would look
 * like generated content). */
@Injectable()
export class AiProviderService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(): Promise<AiSettings> {
    const rows = await this.prisma.systemSetting.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        key: {
          in: [
            'ai.active_provider',
            'ai.system_prompt',
            'ai.openai.api_key',
            'ai.openai.model',
            'ai.anthropic.api_key',
            'ai.anthropic.model',
            'ai.gemini.api_key',
            'ai.gemini.model',
            'ai.openrouter.api_key',
            'ai.openrouter.model',
            'ai.nvidia.api_key',
            'ai.nvidia.model',
          ],
        },
      },
    });
    const byKey = new Map(rows.map((r) => [r.key, r.value]));
    const rawProvider = byKey.get('ai.active_provider');
    const provider: AiProvider = KNOWN_PROVIDERS.includes(rawProvider as AiProvider)
      ? (rawProvider as AiProvider)
      : 'openai';
    return {
      provider,
      apiKey: byKey.get(`ai.${provider}.api_key`) || null,
      model: byKey.get(`ai.${provider}.model`) || null,
      systemPrompt: byKey.get('ai.system_prompt') || DEFAULT_SYSTEM_PROMPT,
    };
  }

  /** Sends `history` (already-capped by the caller) plus `systemPrompt` to
   * whichever provider is active. Throws on any failure — missing
   * key/model, HTTP error, empty response — callers decide what to show. */
  async complete(settings: AiSettings, history: AiHistoryMessage[]): Promise<string> {
    if (!settings.apiKey || !settings.model) {
      throw new Error('AI provider chưa được cấu hình (thiếu API key hoặc model)');
    }
    if (settings.provider === 'anthropic') {
      return this.callAnthropic(history, settings.apiKey, settings.model, settings.systemPrompt);
    }
    if (settings.provider === 'gemini') {
      return this.callGemini(history, settings.apiKey, settings.model, settings.systemPrompt);
    }
    const baseUrl = OPENAI_COMPATIBLE_BASE_URLS[settings.provider] ?? OPENAI_COMPATIBLE_BASE_URLS.openai!;
    return this.callOpenAiCompatible(baseUrl, history, settings.apiKey, settings.model, settings.systemPrompt);
  }

  /** Convenience for one-shot generation (no conversation, just a single
   * instruction) — content generation's main entry point. */
  async completeOnce(prompt: string, systemPrompt?: string): Promise<string> {
    const settings = await this.getSettings();
    return this.complete(
      { ...settings, systemPrompt: systemPrompt ?? settings.systemPrompt },
      [{ role: 'user', content: prompt }],
    );
  }

  private async callOpenAiCompatible(
    url: string,
    history: AiHistoryMessage[],
    apiKey: string,
    model: string,
    systemPrompt: string,
  ): Promise<string> {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map((m) => ({
        role: m.role,
        content: m.imageUrl
          ? [
              { type: 'text', text: m.content },
              { type: 'image_url', image_url: { url: m.imageUrl } },
            ]
          : m.content,
      })),
    ];

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 4096 }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`${url} ${res.status}: ${body.slice(0, 300)}`);
    }

    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Provider trả về nội dung rỗng');
    return text;
  }

  private async callAnthropic(
    history: AiHistoryMessage[],
    apiKey: string,
    model: string,
    systemPrompt: string,
  ): Promise<string> {
    const messages = history.map((m) => ({
      role: m.role,
      content: m.imageUrl
        ? [
            { type: 'text', text: m.content },
            { type: 'image', source: { type: 'url', url: m.imageUrl } },
          ]
        : m.content,
    }));

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model, system: systemPrompt, messages, max_tokens: 4096 }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Anthropic API ${res.status}: ${body.slice(0, 300)}`);
    }

    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = (data.content ?? [])
      .filter((b) => b.type === 'text' && b.text)
      .map((b) => b.text)
      .join('\n')
      .trim();
    if (!text) throw new Error('Provider trả về nội dung rỗng');
    return text;
  }

  /** Gemini's generateContent REST API — key goes in the query string, not a
   * header, and turn roles are "user"/"model" instead of "user"/"assistant".
   * Image input isn't wired up here (Gemini wants either inline base64 or a
   * Files-API upload, not an arbitrary public URL like the other three
   * providers accept) — text-only for now, same as every other provider's
   * behavior when a message simply has no imageUrl. */
  private async callGemini(
    history: AiHistoryMessage[],
    apiKey: string,
    model: string,
    systemPrompt: string,
  ): Promise<string> {
    const contents = history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Gemini API ${res.status}: ${body.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? '')
      .join('')
      .trim();
    if (!text) throw new Error('Provider trả về nội dung rỗng');
    return text;
  }
}
