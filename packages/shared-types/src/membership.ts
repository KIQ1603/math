/** Mirrors apps/api/src/modules/09-memberships models. */
export interface MembershipPlan {
  id: number;
  code: string;
  name: string;
  description: string | null;
  price: string;
  currency: string;
  durationDays: number;
  features: Record<string, unknown> | null;
  isActive: boolean;
  targetRole: 'student' | 'teacher' | 'both';
  createdAt: string;
}

export interface PaymentMethod {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface Payment {
  id: number;
  userId: number;
  membershipId: number | null;
  planId: number;
  amount: string;
  currency: string;
  paymentMethodId: number;
  providerTransactionId: string | null;
  status: PaymentStatus;
  couponId: number | null;
  discountAmount: string;
  paidAt: string | null;
  createdAt: string;
}

/** Admin list/detail shape — join fields the plain Payment row doesn't carry. */
export interface AdminPayment extends Payment {
  user: { id: number; fullName: string | null; email: string };
  paymentMethod: { code: string; name: string };
  coupon: { code: string } | null;
}

export interface AdminActionLog {
  id: number;
  adminId: number;
  action: string;
  targetType: string;
  targetId: number;
  note: string;
  createdAt: string;
  admin: { fullName: string | null; email: string };
}

export interface CreatePaymentResult {
  payment: Payment;
  paymentUrl: string;
}

export interface CouponPreview {
  code: string;
  discountAmount: number;
  finalAmount: number;
}

export type UserMembershipStatus = 'active' | 'expired' | 'cancelled';

export interface UserMembership {
  id: number;
  userId: number;
  planId: number;
  status: UserMembershipStatus;
  startAt: string;
  endAt: string;
  autoRenew: boolean;
  createdAt: string;
  plan?: MembershipPlan;
}

/** Admin list shape — join fields for managesubcription.html. */
export interface AdminUserMembership extends Omit<UserMembership, 'plan'> {
  user: { id: number; fullName: string | null; email: string };
  plan: { name: string };
  payments: { id: number }[];
}

export type CouponDiscountType = 'percent' | 'fixed_amount';

export interface Coupon {
  id: number;
  code: string;
  discountType: CouponDiscountType;
  discountValue: string;
  applicablePlanId: number | null;
  maxUses: number | null;
  usedCount: number;
  validFrom: string | null;
  validTo: string | null;
  isActive: boolean;
  createdAt: string;
}
