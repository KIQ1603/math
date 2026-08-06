import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const TENANT_ID = 1;
const BCRYPT_ROUNDS = 12;

async function main() {
  await prisma.tenant.upsert({
    where: { id: TENANT_ID },
    update: {},
    create: { id: TENANT_ID, name: 'MathVerse' },
  });

  // Sequential (not Promise.all) so autoincrement ids land in the listed
  // order — concurrent upserts race and shuffle which row gets which id.

  // docs/db.dbml: "Seed sẵn 3 dòng" — student, teacher, admin.
  for (const role of [
    { code: 'student', name: 'Học sinh' },
    { code: 'teacher', name: 'Giáo viên' },
    { code: 'admin', name: 'Quản trị viên' },
  ]) {
    await prisma.role.upsert({ where: { code: role.code }, update: {}, create: role });
  }

  // docs/db.dbml note: program_types.code "sgk, chuyen_de"
  let sgkProgramType;
  for (const pt of [
    { code: 'sgk', name: 'Theo sách giáo khoa' },
    { code: 'chuyen_de', name: 'Chuyên đề nâng cao' },
  ]) {
    const row = await prisma.programType.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: pt.code } },
      update: {},
      create: { ...pt, tenantId: TENANT_ID },
    });
    if (pt.code === 'sgk') sgkProgramType = row;
  }

  // docs/define.md 0.3 chuẩn Bộ GD&ĐT — 4 mức nhận thức
  for (const level of [
    { code: 'nhan_biet', name: 'Nhận biết', orderIndex: 1 },
    { code: 'thong_hieu', name: 'Thông hiểu', orderIndex: 2 },
    { code: 'van_dung', name: 'Vận dụng', orderIndex: 3 },
    { code: 'van_dung_cao', name: 'Vận dụng cao', orderIndex: 4 },
  ]) {
    await prisma.difficultyLevel.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: level.code } },
      update: {},
      create: { ...level, tenantId: TENANT_ID },
    });
  }

  // docs/define.md 3.2 — 6 loại câu hỏi
  for (const type of [
    { code: 'single_choice', name: 'Trắc nghiệm 1 đáp án', requiresManualGrading: false },
    { code: 'multiple_choice', name: 'Trắc nghiệm nhiều đáp án', requiresManualGrading: false },
    { code: 'true_false', name: 'Đúng/Sai từng ý', requiresManualGrading: false },
    { code: 'short_answer', name: 'Điền đáp số ngắn', requiresManualGrading: false },
    { code: 'grid_in', name: 'Điền đáp số theo ô', requiresManualGrading: false },
    { code: 'essay', name: 'Tự luận', requiresManualGrading: true },
  ]) {
    await prisma.questionType.upsert({ where: { code: type.code }, update: {}, create: type });
  }

  for (const category of [
    { code: 'kiem_tra_15p', name: 'Kiểm tra 15 phút', scope: 'class', orderIndex: 1 },
    { code: 'kiem_tra_1_tiet', name: 'Kiểm tra 1 tiết', scope: 'class', orderIndex: 2 },
    { code: 'giua_ky', name: 'Giữa kỳ', scope: 'class', orderIndex: 3 },
    { code: 'cuoi_ky', name: 'Cuối kỳ', scope: 'class', orderIndex: 4 },
    { code: 'de_thi_thpt', name: 'Đề thi THPT Quốc gia', scope: 'library', orderIndex: 5 },
    { code: 'de_tham_khao', name: 'Đề tham khảo', scope: 'library', orderIndex: 6 },
    { code: 'hsg', name: 'Học sinh giỏi', scope: 'library', orderIndex: 7 },
    { code: 'olympic', name: 'Olympic', scope: 'library', orderIndex: 8 },
    { code: 'tuyen_sinh_lop_10', name: 'Tuyển sinh lớp 10', scope: 'library', orderIndex: 9 },
  ]) {
    await prisma.examCategory.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: category.code } },
      update: {},
      create: {
        ...category,
        tenantId: TENANT_ID,
        programTypeId: category.scope === 'class' ? sgkProgramType!.id : null,
      },
    });
  }

  // Only bank_transfer actually works today (routed through PayOS) — momo/
  // zalopay/vnpay are labels with no real gateway integration behind them
  // yet, seeded inactive so a fresh deploy doesn't show students payment
  // options that silently don't work.
  for (const method of [
    { code: 'bank_transfer', name: 'Chuyển khoản ngân hàng (qua PayOS)', isActive: true },
    { code: 'momo', name: 'Ví MoMo', isActive: false },
    { code: 'zalopay', name: 'ZaloPay', isActive: false },
    { code: 'vnpay', name: 'VNPay', isActive: false },
  ]) {
    await prisma.paymentMethod.upsert({
      where: { tenantId_code: { tenantId: TENANT_ID, code: method.code } },
      update: {},
      create: { ...method, tenantId: TENANT_ID },
    });
  }

  // Baseline production accounts — one per role, no other user/content data.
  // Idempotent (upsert on email) so re-running the seed never duplicates or
  // resets an already-changed password. Password comes from an env var, not
  // a literal here, so it's never committed to git — set SEED_PASSWORD in
  // Railway (or apps/api/.env for local seeding) before running this.
  if (!process.env.SEED_PASSWORD) {
    console.warn('SEED_PASSWORD not set — skipping baseline account creation.');
  } else {
    const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD, BCRYPT_ROUNDS);
    for (const account of [
      { email: 'admin@kiq.com', fullName: 'Quản trị viên', roleCode: 'admin' },
      { email: 'teacher@kiq.com', fullName: 'Giáo viên', roleCode: 'teacher' },
      { email: 'student@kiq.com', fullName: 'Học sinh', roleCode: 'student' },
    ]) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code: account.roleCode } });
      await prisma.user.upsert({
        where: { tenantId_email: { tenantId: TENANT_ID, email: account.email } },
        update: {},
        create: {
          tenantId: TENANT_ID,
          email: account.email,
          fullName: account.fullName,
          passwordHash,
          roleId: role.id,
          isActive: true,
          emailVerified: true,
        },
      });
    }
  }

  console.log('Seed completed.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
