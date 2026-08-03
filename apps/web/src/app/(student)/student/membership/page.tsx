'use client';

import type {
  CreatePaymentResult,
  MembershipPlan,
  PaymentMethod,
  UserMembership,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

function formatPrice(price: string, currency: string) {
  const n = Number(price);
  return `${n.toLocaleString('vi-VN')} ${currency}`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('vi-VN');
}

function featureLines(features: Record<string, unknown> | null): string[] {
  if (!features) return [];
  return Object.entries(features).map(([key, value]) =>
    typeof value === 'boolean' ? key : `${key}: ${value}`,
  );
}

const PERKS = [
  {
    icon: Sparkles,
    tint: 'bg-blue-50 text-blue-600',
    title: 'Không giới hạn luyện tập',
    desc: 'Truy cập toàn bộ ngân hàng câu hỏi và bài luyện tập.',
  },
  {
    icon: ShieldCheck,
    tint: 'bg-purple-50 text-purple-600',
    title: 'Đề thi độc quyền',
    desc: 'Mở khóa kho đề thi thử và đề đánh giá năng lực.',
  },
  {
    icon: CheckCircle2,
    tint: 'bg-emerald-50 text-emerald-600',
    title: 'Chấm bài tự động',
    desc: 'Nộp bài và nhận điểm/lời giải ngay lập tức.',
  },
  {
    icon: CreditCard,
    tint: 'bg-gray-100 text-gray-600',
    title: 'Hủy bất kỳ lúc nào',
    desc: 'Không ràng buộc, gói hết hạn tự động dừng.',
  },
];

export default function StudentMembershipPage() {
  const queryClient = useQueryClient();
  const [selectedPlan, setSelectedPlan] = useState<MembershipPlan | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [pendingPayment, setPendingPayment] = useState<CreatePaymentResult | null>(null);

  const membership = useQuery({
    queryKey: ['memberships', 'mine'],
    queryFn: () => apiClient.get<UserMembership | null>('/memberships/mine'),
  });

  const plans = useQuery({
    queryKey: ['membership-plans', 'student'],
    queryFn: () => apiClient.get<MembershipPlan[]>('/membership-plans?targetRole=student'),
  });

  const methods = useQuery({
    queryKey: ['payment-methods', 'active'],
    queryFn: () => apiClient.get<PaymentMethod[]>('/payment-methods/active'),
  });

  useEffect(() => {
    if (!selectedPlan && plans.data && plans.data.length > 0) {
      setSelectedPlan(plans.data[0]);
    }
  }, [plans.data, selectedPlan]);

  useEffect(() => {
    if (!paymentMethodId && methods.data && methods.data.length > 0) {
      setPaymentMethodId(String(methods.data[0].id));
    }
  }, [methods.data, paymentMethodId]);

  const createPaymentMutation = useMutation({
    mutationFn: () =>
      apiClient.post<CreatePaymentResult>('/payments', {
        planId: selectedPlan!.id,
        paymentMethodId: Number(paymentMethodId),
      }),
    onSuccess: (result) => setPendingPayment(result),
  });

  const mockCompleteMutation = useMutation({
    mutationFn: () => apiClient.post(`/payments/${pendingPayment!.payment.id}/mock-complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memberships', 'mine'] });
      setPendingPayment(null);
    },
  });

  const isActive = membership.data && new Date(membership.data.endAt) > new Date();

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <div className="text-center">
        <h1 className="bg-gradient-to-br from-accent to-purple-600 bg-clip-text text-3xl font-black text-transparent md:text-4xl">
          SpeedUp Premium
        </h1>
        <p className="mt-2 text-muted">
          Nâng cấp để mở khóa toàn bộ lớp học, bài luyện tập và đề thi không giới hạn.
        </p>
      </div>

      {isActive && membership.data && (
        <div className="rounded-2xl border border-line bg-card p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <div className="font-bold text-ink">
                Đang dùng gói: {membership.data.plan?.name ?? `#${membership.data.planId}`}
              </div>
              <div className="text-sm text-muted">Hết hạn: {formatDate(membership.data.endAt)}</div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex flex-1 flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {plans.data?.map((plan) => {
              const active = selectedPlan?.id === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlan(plan)}
                  className={`relative flex flex-col justify-between rounded-2xl border-2 p-5 text-left shadow-sm transition-all ${
                    active
                      ? 'border-accent bg-accent/5'
                      : 'border-line bg-card hover:border-accent/40'
                  }`}
                >
                  <div>
                    <h3 className="mb-1 text-sm font-bold text-ink">{plan.name}</h3>
                    <p className="mb-3 text-xs text-muted">{plan.durationDays} ngày</p>
                  </div>
                  <div className="text-xl font-black text-ink">
                    {formatPrice(plan.price, plan.currency)}
                  </div>
                  <CheckCircle2
                    className={`absolute right-4 top-4 h-5 w-5 transition-opacity ${
                      active ? 'text-accent-ink opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          {plans.data?.length === 0 && (
            <p className="text-sm text-muted">Hiện chưa có gói thành viên nào.</p>
          )}

          {selectedPlan && featureLines(selectedPlan.features).length > 0 && (
            <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
                Đặc quyền gói {selectedPlan.name}
              </h3>
              <ul className="flex flex-col gap-2">
                {featureLines(selectedPlan.features).map((perk) => (
                  <li key={perk} className="flex items-center gap-2 text-sm text-ink">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-ink" /> {perk}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 rounded-3xl border border-line bg-card p-6 md:grid-cols-4 md:p-8">
            {PERKS.map((perk) => (
              <div key={perk.title} className="flex items-start gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${perk.tint}`}
                >
                  <perk.icon className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-ink">{perk.title}</h4>
                  <p className="mt-0.5 text-xs text-muted">{perk.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full shrink-0 lg:sticky lg:top-6 lg:w-[380px]">
          <div className="flex flex-col gap-5 rounded-3xl border border-line bg-card p-6 shadow-xl shadow-ink/5">
            <h2 className="border-b border-line pb-4 text-lg font-black text-ink">
              Thông tin thanh toán
            </h2>

            {!selectedPlan ? (
              <p className="text-sm text-muted">Chọn một gói ở bên để tiếp tục.</p>
            ) : (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-muted">Gói {selectedPlan.name}</span>
                  <span className="font-bold text-ink">
                    {formatPrice(selectedPlan.price, selectedPlan.currency)}
                  </span>
                </div>

                <div className="flex flex-col gap-2 border-t border-line pt-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink">
                    Thanh toán qua
                  </span>
                  {methods.data?.length === 0 && (
                    <p className="text-xs text-muted">Chưa có phương thức thanh toán khả dụng.</p>
                  )}
                  {methods.data?.map((m) => (
                    <label
                      key={m.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${
                        paymentMethodId === String(m.id)
                          ? 'border-accent bg-accent/5'
                          : 'border-line hover:bg-bg2'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        checked={paymentMethodId === String(m.id)}
                        onChange={() => setPaymentMethodId(String(m.id))}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                          paymentMethodId === String(m.id)
                            ? 'border-[5px] border-accent'
                            : 'border-line'
                        }`}
                      />
                      <Wallet className="h-4 w-4 text-muted" />
                      <span className="text-sm font-bold text-ink">{m.name}</span>
                    </label>
                  ))}
                </div>

                <div className="flex items-end justify-between border-t border-line pt-4">
                  <span className="text-sm font-bold text-ink">Tổng thanh toán:</span>
                  <span className="bg-gradient-to-r from-accent to-purple-600 bg-clip-text text-2xl font-black text-transparent">
                    {formatPrice(selectedPlan.price, selectedPlan.currency)}
                  </span>
                </div>

                {!pendingPayment ? (
                  <button
                    onClick={() => createPaymentMutation.mutate()}
                    disabled={!paymentMethodId || createPaymentMutation.isPending}
                    className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-purple-600 py-4 text-base font-bold text-white shadow-lg transition-all hover:shadow-accent/30 disabled:opacity-60"
                  >
                    <Wallet className="h-4 w-4" />
                    {createPaymentMutation.isPending ? 'Đang xử lý...' : 'Thanh toán ngay'}
                  </button>
                ) : (
                  <div className="flex flex-col gap-3 rounded-xl bg-bg2 p-4">
                    <p className="text-xs text-muted">
                      Đây là môi trường demo — chưa tích hợp cổng thanh toán thật. Nhấn nút bên dưới
                      để giả lập việc thanh toán đã hoàn tất.
                    </p>
                    <a
                      href={pendingPayment.paymentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-xs font-bold text-accent-ink underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Xem trang thanh toán (mock)
                    </a>
                    <button
                      onClick={() => mockCompleteMutation.mutate()}
                      disabled={mockCompleteMutation.isPending}
                      className="flex items-center justify-center gap-2 rounded-xl bg-ink py-3 text-sm font-bold text-white transition-colors hover:bg-ink/85 disabled:opacity-60"
                    >
                      <Banknote className="h-4 w-4" />
                      {mockCompleteMutation.isPending
                        ? 'Đang xác nhận...'
                        : 'Xác nhận đã thanh toán (demo)'}
                    </button>
                  </div>
                )}
                <p className="text-center text-[10px] text-muted">
                  Giao dịch được mã hóa bảo mật SSL.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
