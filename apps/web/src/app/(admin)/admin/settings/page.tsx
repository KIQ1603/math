'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AdminButton, AdminCard, AdminInput, AdminSelect, AdminTextarea } from '@/components/shared/admin-ui';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface SystemSetting {
  id: number;
  key: string;
  value: string | null;
  updatedAt: string;
}

interface PaymentMethod {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

type TabKey = 'brand' | 'contact' | 'payment' | 'email' | 'ai' | 'security';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'brand', label: 'Thương hiệu' },
  { key: 'contact', label: 'Liên hệ' },
  { key: 'payment', label: 'Thanh toán' },
  { key: 'email', label: 'Email (SMTP)' },
  { key: 'ai', label: 'Trợ lý AI' },
  { key: 'security', label: 'Bảo mật' },
];

/** Each field is a plain SystemSetting key/value row — the backend has no notion
 * of "brand config" vs "SMTP config", it's one generic key-value store; the tabs
 * here are purely a UI grouping over well-known keys, matching config.html. */
const FIELDS: Record<
  Exclude<TabKey, 'payment' | 'ai'>,
  { key: string; label: string; placeholder?: string; multiline?: boolean }[]
> = {
  brand: [
    { key: 'brand.site_name', label: 'Tên website', placeholder: 'SpeedUp' },
    { key: 'brand.tagline', label: 'Khẩu hiệu', placeholder: 'Học & luyện thi Toán' },
    { key: 'brand.logo_url', label: 'URL logo', placeholder: 'https://...' },
    { key: 'brand.favicon_url', label: 'URL favicon', placeholder: 'https://...' },
  ],
  contact: [
    { key: 'contact.support_email', label: 'Email hỗ trợ', placeholder: 'support@speedup.dev' },
    { key: 'contact.hotline', label: 'Hotline', placeholder: '1900 xxxx' },
    { key: 'contact.address', label: 'Trụ sở', placeholder: 'Địa chỉ công ty' },
  ],
  email: [
    { key: 'smtp.host', label: 'SMTP Host', placeholder: 'smtp.gmail.com' },
    { key: 'smtp.port', label: 'SMTP Port', placeholder: '587' },
    { key: 'smtp.user', label: 'SMTP User', placeholder: 'no-reply@speedup.dev' },
    { key: 'smtp.pass', label: 'SMTP Password' },
  ],
  security: [
    { key: 'security.access_token_minutes', label: 'Hạn access token (phút)', placeholder: '15' },
    { key: 'security.refresh_token_days', label: 'Hạn refresh token (ngày)', placeholder: '30' },
    { key: 'security.max_login_attempts', label: 'Số lần đăng nhập sai tối đa', placeholder: '5' },
    { key: 'security.lockout_minutes', label: 'Thời gian khóa tạm (phút)', placeholder: '15' },
  ],
};

const AI_PROVIDERS: { value: string; label: string }[] = [
  { value: 'openai', label: 'OpenAI (GPT)' },
  { value: 'anthropic', label: 'Anthropic (Claude)' },
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'openrouter', label: 'OpenRouter (đa mô hình)' },
  { value: 'nvidia', label: 'NVIDIA NIM (đa mô hình)' },
];

function SettingField({
  fieldKey,
  label,
  placeholder,
  settingsByKey,
  type = 'text',
  multiline = false,
}: {
  fieldKey: string;
  label: string;
  placeholder?: string;
  settingsByKey: Map<string, SystemSetting>;
  type?: string;
  multiline?: boolean;
}) {
  const queryClient = useQueryClient();
  const existing = settingsByKey.get(fieldKey);
  const [value, setValue] = useState(existing?.value ?? '');

  const saveMutation = useMutation({
    mutationFn: () => apiClient.patch(`/admin/settings/${fieldKey}`, { value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] }),
  });

  return (
    <div>
      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </label>
      <div className={cn('flex gap-2', multiline && 'items-start')}>
        {multiline ? (
          <AdminTextarea
            rows={4}
            value={value}
            placeholder={placeholder}
            onChange={(e) => setValue(e.target.value)}
          />
        ) : (
          <AdminInput
            type={type}
            value={value}
            placeholder={placeholder}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
        <AdminButton size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          Lưu
        </AdminButton>
      </div>
    </div>
  );
}

function PaymentTab({ settingsByKey }: { settingsByKey: Map<string, SystemSetting> }) {
  const queryClient = useQueryClient();
  const methods = useQuery({
    queryKey: ['admin', 'payment-methods'],
    queryFn: () => apiClient.get<PaymentMethod[]>('/admin/payment-methods'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      apiClient.patch(`/admin/payment-methods/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'payment-methods'] }),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {methods.data?.map((m) => (
          <div
            key={m.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-700"
          >
            <div>
              <p className="font-bold text-slate-800 dark:text-white">{m.name}</p>
              <p className="font-mono text-xs text-slate-400">{m.code}</p>
            </div>
            <button
              onClick={() => toggleMutation.mutate({ id: m.id, isActive: !m.isActive })}
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors',
                m.isActive ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform',
                  m.isActive ? 'translate-x-[22px]' : 'translate-x-0.5',
                )}
              />
            </button>
          </div>
        ))}
        {methods.data?.length === 0 && (
          <p className="text-sm text-slate-400">Chưa có phương thức thanh toán nào.</p>
        )}
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <p className="mb-3 text-sm font-bold text-slate-800 dark:text-white">
          Cổng thanh toán PayOS
        </p>
        <div className="flex flex-col gap-4">
          <SettingField
            fieldKey="payos.client_id"
            label="Client ID"
            placeholder="Từ payos.vn > Kênh thanh toán"
            settingsByKey={settingsByKey}
          />
          <SettingField
            fieldKey="payos.api_key"
            label="API Key"
            settingsByKey={settingsByKey}
            type="password"
          />
          <SettingField
            fieldKey="payos.checksum_key"
            label="Checksum Key"
            settingsByKey={settingsByKey}
            type="password"
          />
        </div>
        <p className="mt-3 rounded-lg bg-indigo-50 p-3 text-xs text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400">
          Thiếu bất kỳ key nào ở trên thì thanh toán sẽ chạy ở chế độ demo (không qua cổng thật). Đổi
          key ở đây có hiệu lực ngay, không cần khởi động lại server.
        </p>
      </div>
    </div>
  );
}

/** Admin configures both providers' keys ahead of time; switching "active
 * provider" back and forth never requires re-entering a key — each provider
 * keeps its own saved key/model regardless of which one is currently live. */
function AiTab({ settingsByKey }: { settingsByKey: Map<string, SystemSetting> }) {
  const queryClient = useQueryClient();
  const [provider, setProvider] = useState(settingsByKey.get('ai.active_provider')?.value || 'openai');

  const saveProvider = useMutation({
    mutationFn: (value: string) => apiClient.patch('/admin/settings/ai.active_provider', { value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] }),
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Nhà cung cấp đang hoạt động
        </label>
        <div className="flex gap-2">
          <AdminSelect value={provider} onChange={(e) => setProvider(e.target.value)}>
            {AI_PROVIDERS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </AdminSelect>
          <AdminButton size="sm" onClick={() => saveProvider.mutate(provider)} disabled={saveProvider.isPending}>
            Lưu
          </AdminButton>
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          Đây là nhà cung cấp thực sự chạy cho Trợ lý AI. Đổi qua lại không mất key đã nhập bên dưới.
        </p>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <p className="mb-3 text-sm font-bold text-slate-800 dark:text-white">OpenAI (GPT)</p>
        <div className="flex flex-col gap-4">
          <SettingField
            fieldKey="ai.openai.api_key"
            label="API Key"
            placeholder="sk-..."
            settingsByKey={settingsByKey}
            type="password"
          />
          <SettingField
            fieldKey="ai.openai.model"
            label="Model"
            placeholder="VD: gpt-4o-mini (kiểm tra model hiện có tại platform.openai.com)"
            settingsByKey={settingsByKey}
          />
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <p className="mb-3 text-sm font-bold text-slate-800 dark:text-white">Anthropic (Claude)</p>
        <div className="flex flex-col gap-4">
          <SettingField
            fieldKey="ai.anthropic.api_key"
            label="API Key"
            placeholder="sk-ant-..."
            settingsByKey={settingsByKey}
            type="password"
          />
          <SettingField
            fieldKey="ai.anthropic.model"
            label="Model"
            placeholder="VD: claude-... (kiểm tra model hiện có tại console.anthropic.com)"
            settingsByKey={settingsByKey}
          />
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <p className="mb-3 text-sm font-bold text-slate-800 dark:text-white">Google Gemini</p>
        <div className="flex flex-col gap-4">
          <SettingField
            fieldKey="ai.gemini.api_key"
            label="API Key"
            placeholder="Lấy tại aistudio.google.com/apikey"
            settingsByKey={settingsByKey}
            type="password"
          />
          <SettingField
            fieldKey="ai.gemini.model"
            label="Model"
            placeholder="VD: gemini-2.0-flash (xem danh sách tại ai.google.dev/gemini-api/docs/models)"
            settingsByKey={settingsByKey}
          />
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <p className="mb-3 text-sm font-bold text-slate-800 dark:text-white">
          OpenRouter (đa mô hình)
        </p>
        <div className="flex flex-col gap-4">
          <SettingField
            fieldKey="ai.openrouter.api_key"
            label="API Key"
            placeholder="sk-or-v1-..."
            settingsByKey={settingsByKey}
            type="password"
          />
          <SettingField
            fieldKey="ai.openrouter.model"
            label="Model"
            placeholder="VD: openai/gpt-4o (xem danh sách tại openrouter.ai/models)"
            settingsByKey={settingsByKey}
          />
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <p className="mb-3 text-sm font-bold text-slate-800 dark:text-white">
          NVIDIA NIM (đa mô hình)
        </p>
        <div className="flex flex-col gap-4">
          <SettingField
            fieldKey="ai.nvidia.api_key"
            label="API Key"
            placeholder="nvapi-..."
            settingsByKey={settingsByKey}
            type="password"
          />
          <SettingField
            fieldKey="ai.nvidia.model"
            label="Model"
            placeholder="VD: moonshotai/kimi-k2.6 (xem danh sách tại build.nvidia.com)"
            settingsByKey={settingsByKey}
          />
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
        <SettingField
          fieldKey="ai.system_prompt"
          label="System prompt (bỏ trống để dùng mặc định)"
          placeholder="Bạn là trợ lý AI hỗ trợ học Toán cho học sinh Việt Nam..."
          settingsByKey={settingsByKey}
          multiline
        />
      </div>

      <p className="rounded-lg bg-indigo-50 p-3 text-xs text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400">
        Trợ lý AI hiện chỉ mở cho giáo viên và học sinh có gói Premium — học sinh gói Miễn phí sẽ thấy
        màn hình mời nâng cấp thay vì dùng được. Nhà cung cấp đang hoạt động thiếu API key hoặc Model
        thì Trợ lý AI sẽ báo người dùng biết tính năng chưa được bật, thay vì lỗi.
      </p>
    </div>
  );
}

export default function AdminSettingsPage() {
  const [tab, setTab] = useState<TabKey>('brand');

  const settings = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => apiClient.get<SystemSetting[]>('/admin/settings'),
  });
  const settingsByKey = new Map((settings.data ?? []).map((s) => [s.key, s]));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Cấu hình hệ thống</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Cấu hình dạng key-value, áp dụng ngay không cần deploy lại.
        </p>
      </div>

      <div className="flex gap-6 border-b border-slate-200 dark:border-slate-700">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'border-b-2 pb-3 text-sm font-bold transition-colors',
              tab === t.key
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 dark:text-slate-400',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <AdminCard className="max-w-2xl p-5">
        {tab === 'payment' ? (
          <PaymentTab settingsByKey={settingsByKey} />
        ) : tab === 'ai' ? (
          <AiTab settingsByKey={settingsByKey} />
        ) : (
          <div className="flex flex-col gap-4">
            {FIELDS[tab].map((f) => (
              <SettingField
                key={f.key}
                fieldKey={f.key}
                label={f.label}
                placeholder={f.placeholder}
                settingsByKey={settingsByKey}
                type={f.key === 'smtp.pass' ? 'password' : 'text'}
                multiline={f.multiline}
              />
            ))}
            {tab === 'security' && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                Các giá trị này hiện lưu ở đây nhưng auth module đang đọc từ biến môi trường
                (JWT_ACCESS_EXPIRES_IN...) và hằng số cố định (MAX_ATTEMPTS=5), chưa đọc động từ đây —
                cần nối thêm ở AuthModule/LoginThrottleService để có hiệu lực thật.
              </p>
            )}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
