'use client';

import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

type Tier = 'NB' | 'TH' | 'VD' | 'VDC';

interface QuestionSlot {
  id: number;
  code: string;
  tier: Tier;
  tierName: string;
  format: string;
  sample: string;
}

const SLOTS: QuestionSlot[] = [
  { id: 1, code: 'C01', tier: 'NB', tierName: 'Nhận biết', format: 'Trắc nghiệm 1 đáp án', sample: 'Tập xác định của hàm số y = log₂(x − 1) là gì?' },
  { id: 2, code: 'C02', tier: 'NB', tierName: 'Nhận biết', format: 'Trắc nghiệm 1 đáp án', sample: 'Đạo hàm của hàm số y = sin(2x) bằng bao nhiêu?' },
  { id: 3, code: 'C03', tier: 'NB', tierName: 'Nhận biết', format: 'Trắc nghiệm 1 đáp án', sample: 'Trong không gian Oxyz, vectơ pháp tuyến của (P): 2x − y + 3z = 0?' },
  { id: 4, code: 'C04', tier: 'NB', tierName: 'Nhận biết', format: 'Đúng / Sai từng ý', sample: 'Xét tính đơn điệu của hàm số y = x³ − 3x + 2 trên ℝ.' },
  { id: 5, code: 'C05', tier: 'NB', tierName: 'Nhận biết', format: 'Trắc nghiệm 1 đáp án', sample: 'Nguyên hàm của hàm số f(x) = 3x² + 1 là họ hàm số nào?' },
  { id: 6, code: 'C06', tier: 'NB', tierName: 'Nhận biết', format: 'Điền đáp số ngắn', sample: 'Tính giá trị biểu thức log₃(27) + log₂(16).' },

  { id: 7, code: 'C07', tier: 'TH', tierName: 'Thông hiểu', format: 'Chọn nhiều đáp án', sample: 'Những hàm số nào dưới đây đồng biến trên toàn tập ℝ?' },
  { id: 8, code: 'C08', tier: 'TH', tierName: 'Thông hiểu', format: 'Trắc nghiệm 1 đáp án', sample: 'Tìm số nghiệm thực của phương trình 2^(x²−2x) = 8.' },
  { id: 9, code: 'C09', tier: 'TH', tierName: 'Thông hiểu', format: 'Đúng / Sai từng ý', sample: 'Cho hình chóp S.ABCD có SA ⊥ (ABCD). Xét 4 mệnh đề hình học.' },
  { id: 10, code: 'C10', tier: 'TH', tierName: 'Thông hiểu', format: 'Điền đáp số ngắn', sample: 'Tính tích phân xác định I = ∫₀^π sin(x) dx.' },
  { id: 11, code: 'C11', tier: 'TH', tierName: 'Thông hiểu', format: 'Trắc nghiệm 1 đáp án', sample: 'Phương trình mặt cầu tâm I(1; −2; 3), bán kính R = 5 là gì?' },
  { id: 12, code: 'C12', tier: 'TH', tierName: 'Thông hiểu', format: 'Chọn nhiều đáp án', sample: 'Các đường tiệm cận của đồ thị y = (2x − 1)/(x + 1).' },

  { id: 13, code: 'C13', tier: 'TH', tierName: 'Thông hiểu', format: 'Trắc nghiệm 1 đáp án', sample: 'Thể tích khối lăng trụ đứng đáy tam giác đều cạnh a, chiều cao 2a.' },
  { id: 14, code: 'C14', tier: 'TH', tierName: 'Thông hiểu', format: 'Điền đáp số ngắn', sample: 'Tìm giá trị nhỏ nhất của f(x) = x + 4/x trên đoạn [1; 4].' },
  { id: 15, code: 'C15', tier: 'VD', tierName: 'Vận dụng', format: 'Đúng / Sai từng ý', sample: 'Khảo sát sự biến thiên và tiếp tuyến của đồ thị hàm bậc 3.' },
  { id: 16, code: 'C16', tier: 'VD', tierName: 'Vận dụng', format: 'Điền đáp số ngắn', sample: 'Tìm tất cả m nguyên ∈ [−5; 5] để y = x³ − 3mx + 1 có 2 cực trị.' },
  { id: 17, code: 'C17', tier: 'VD', tierName: 'Vận dụng', format: 'Trắc nghiệm 1 đáp án', sample: 'Tính diện tích hình phẳng giới hạn bởi y = x² và y = 2x.' },
  { id: 18, code: 'C18', tier: 'VD', tierName: 'Vận dụng', format: 'Chọn nhiều đáp án', sample: 'Xác định điều kiện để đường thẳng cắt mặt cầu tại 2 điểm phân biệt.' },

  { id: 19, code: 'C19', tier: 'VD', tierName: 'Vận dụng', format: 'Điền đáp số ngắn', sample: 'Khoảng cách giữa hai đường thẳng chéo nhau trong khối lập phương.' },
  { id: 20, code: 'C20', tier: 'VD', tierName: 'Vận dụng', format: 'Đúng / Sai từng ý', sample: 'Bài toán chuyển động thẳng biến đổi với vận tốc v(t) = 3t² − 6t.' },
  { id: 21, code: 'C21', tier: 'VD', tierName: 'Vận dụng', format: 'Trắc nghiệm 1 đáp án', sample: 'Xác suất chọn ngẫu nhiên 3 học sinh có đủ cả nam và nữ.' },
  { id: 22, code: 'C22', tier: 'VD', tierName: 'Vận dụng', format: 'Tự luận LaTeX', sample: 'Chứng minh bất đẳng thức và tìm dấu bằng cho a, b > 0.' },
  { id: 23, code: 'C23', tier: 'VD', tierName: 'Vận dụng', format: 'Điền đáp số ngắn', sample: 'Tính tích phân đổi biến I = ∫₀¹ x·√(x² + 1) dx.' },
  { id: 24, code: 'C24', tier: 'VD', tierName: 'Vận dụng', format: 'Trắc nghiệm 1 đáp án', sample: 'Góc giữa đường thẳng và mặt phẳng trong hình chóp đều.' },

  { id: 25, code: 'C25', tier: 'VDC', tierName: 'Vận dụng cao', format: 'Điền đáp số ngắn', sample: 'Tìm m để phương trình f(|x − 1|) = m có đúng 4 nghiệm thực.' },
  { id: 26, code: 'C26', tier: 'VDC', tierName: 'Vận dụng cao', format: 'Tự luận LaTeX', sample: 'Tối ưu hóa thể tích khối trụ nội tiếp mặt cầu bán kính R.' },
  { id: 27, code: 'C27', tier: 'VDC', tierName: 'Vận dụng cao', format: 'Đúng / Sai từng ý', sample: 'Biện luận số điểm cực trị của hàm hợp g(x) = f(x² − 2x).' },
  { id: 28, code: 'C28', tier: 'VDC', tierName: 'Vận dụng cao', format: 'Điền đáp số ngắn', sample: 'Giá trị lớn nhất của biểu thức tọa độ trong không gian Oxyz.' },
  { id: 29, code: 'C29', tier: 'VDC', tierName: 'Vận dụng cao', format: 'Tự luận LaTeX', sample: 'Giải phương trình hàm kết hợp tích phân liên kết.' },
  { id: 30, code: 'C30', tier: 'VDC', tierName: 'Vận dụng cao', format: 'Điền đáp số ngắn', sample: 'Bài toán quỹ đạo tối ưu góc phóng đạt tầm xa cực đại.' },
];

const EXAM_PRESETS = [
  { code: '#SP-204', active: [1, 2, 4, 6, 7, 9, 10, 12, 14, 15, 16, 19, 22, 25, 28] },
  { code: '#SP-519', active: [1, 3, 5, 6, 8, 10, 11, 13, 15, 17, 20, 21, 24, 26, 30] },
  { code: '#SP-842', active: [2, 3, 4, 5, 7, 8, 11, 14, 16, 18, 20, 23, 25, 27, 29] },
  { code: '#SP-937', active: [1, 2, 5, 6, 9, 12, 13, 14, 17, 19, 21, 22, 26, 28, 30] },
];

const TIER_STYLES: Record<
  Tier,
  { active: string; dot: string; bar: string; badge: string; label: string }
> = {
  NB: {
    active: 'border-sky-400/55 bg-sky-500/15 text-sky-100 shadow-[0_0_24px_-8px_rgba(56,189,248,0.45)]',
    dot: 'bg-sky-400',
    bar: 'bg-sky-400',
    badge: 'border-sky-400/35 bg-sky-500/15 text-sky-300',
    label: 'Nhận biết',
  },
  TH: {
    active: 'border-blue-400/55 bg-blue-500/20 text-blue-100 shadow-[0_0_24px_-8px_rgba(59,130,246,0.45)]',
    dot: 'bg-blue-400',
    bar: 'bg-blue-400',
    badge: 'border-blue-400/35 bg-blue-500/15 text-blue-300',
    label: 'Thông hiểu',
  },
  VD: {
    active: 'border-indigo-400/55 bg-indigo-500/20 text-indigo-100 shadow-[0_0_24px_-8px_rgba(129,140,248,0.45)]',
    dot: 'bg-indigo-400',
    bar: 'bg-indigo-400',
    badge: 'border-indigo-400/35 bg-indigo-500/15 text-indigo-300',
    label: 'Vận dụng',
  },
  VDC: {
    active: 'border-amber-400/55 bg-amber-400/15 text-amber-100 shadow-[0_0_24px_-8px_rgba(251,191,36,0.4)]',
    dot: 'bg-amber-400',
    bar: 'bg-amber-400',
    badge: 'border-amber-400/35 bg-amber-400/15 text-amber-300',
    label: 'Vận dụng cao',
  },
};

export function ExamMatrixBayPlan() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [inspectedId, setInspectedId] = useState<number>(16);

  const preset = EXAM_PRESETS[presetIdx];
  const activeSet = new Set(preset.active);
  const inspected = SLOTS.find((s) => s.id === inspectedId) ?? SLOTS[15];
  const inspectedStyle = TIER_STYLES[inspected.tier];

  function handleNextPreset() {
    const next = (presetIdx + 1) % EXAM_PRESETS.length;
    setPresetIdx(next);
    setInspectedId(EXAM_PRESETS[next].active[10]);
  }

  return (
    <section id="matrix" className="relative py-28 text-white sm:py-40">
      <div className="mx-auto max-w-7xl px-6 sm:px-10">
        {/* Unified Observatory Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-8 border-b border-white/[0.08] pb-10">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-sky-400">
              03 · Ma trận Đề thi &amp; 5 Dạng Câu hỏi
            </p>
            <h2 className="mt-4 text-[clamp(2rem,3.6vw,3.25rem)] font-semibold leading-[1.12] tracking-[-0.03em] text-white">
              Mỗi học sinh nhận một mã đề riêng từ ma trận độ khó.
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-mono text-sm font-medium text-sky-300">
              {preset.code}
            </span>
            <button
              type="button"
              onClick={handleNextPreset}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-100 active:scale-95"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sinh mã đề mới
            </button>
          </div>
        </div>

        {/* Main Observatory Matrix Layout */}
        <div className="mt-14 grid items-start gap-14 lg:grid-cols-[1.2fr_.8fr] lg:gap-16">
          {/* 30-Slot Luminous Dark-Glass Matrix */}
          <div className="relative rounded-2xl border border-white/[0.08] bg-[#040917]/75 p-5 sm:p-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/40 to-transparent"
            />

            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-300">
                {(['NB', 'TH', 'VD', 'VDC'] as const).map((tier) => (
                  <span key={tier} className="inline-flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${TIER_STYLES[tier].dot}`} />
                    {TIER_STYLES[tier].label}
                  </span>
                ))}
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                15 / 30 Ô ĐANG KÍCH HOẠT
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 sm:gap-2.5">
              {SLOTS.map((slot) => {
                const isSelected = activeSet.has(slot.id);
                const isInspected = inspectedId === slot.id;
                const style = TIER_STYLES[slot.tier];

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onMouseEnter={() => setInspectedId(slot.id)}
                    onClick={() => setInspectedId(slot.id)}
                    className={`group relative flex h-16 flex-col justify-between rounded-xl border p-2.5 text-left transition-all duration-300 sm:h-[72px] ${
                      isSelected
                        ? style.active
                        : 'border-white/[0.07] bg-white/[0.02] text-slate-500 hover:border-white/20 hover:bg-white/[0.04] hover:text-slate-300'
                    } ${isInspected ? 'scale-[1.04] ring-1 ring-white/80 ring-offset-2 ring-offset-[#040917]' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-medium">{slot.code}</span>
                      <span className="font-mono text-[9px] opacity-80">{slot.tier}</span>
                    </div>
                    <span className="truncate text-[9px] opacity-80">
                      {isSelected ? 'Trong đề' : 'Dự phòng'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Clean Borderless Live Specification Column */}
          <div className="border-t border-white/[0.08] pt-10 lg:border-l lg:border-t-0 lg:pl-14 lg:pt-2">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-sky-400">
                Ô câu hỏi · {inspected.code}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                  activeSet.has(inspected.id)
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 bg-white/[0.04] text-slate-400'
                }`}
              >
                {activeSet.has(inspected.id) ? `Trong ${preset.code}` : 'Kho dự phòng'}
              </span>
            </div>

            <div className="mt-6 space-y-5">
              <div className="flex flex-wrap gap-2">
                <span className={`rounded-md border px-2.5 py-1 font-mono text-[11px] ${inspectedStyle.badge}`}>
                  {inspected.tierName}
                </span>
                <span className="rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-200">
                  {inspected.format}
                </span>
              </div>

              <p className="text-lg font-medium leading-relaxed text-white">
                {inspected.sample}
              </p>

              <p className="text-sm leading-7 text-slate-400">
                Rê chuột hoặc bấm vào bất kỳ ô nào bên trái để xem chi tiết dạng câu hỏi. Hệ thống tự động trộn thứ tự câu, xáo đáp án và ghi nhận cảnh báo rời tab theo thời gian thực.
              </p>
            </div>

            {/* Anti-cheat & proportional Bloom tier bars */}
            <div className="mt-9 space-y-5 border-t border-white/[0.08] pt-7">
              <div className="flex items-center gap-2.5 text-xs font-medium text-slate-200">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Phòng thi tính giờ chuẩn · Chống chuyển tab · Tự chấm trắc nghiệm
              </div>

              <div className="grid grid-cols-4 gap-3 font-mono">
                {[
                  { tier: 'NB' as const, pct: 27 },
                  { tier: 'TH' as const, pct: 33 },
                  { tier: 'VD' as const, pct: 27 },
                  { tier: 'VDC' as const, pct: 13 },
                ].map((d) => (
                  <div key={d.tier} className="space-y-1.5">
                    <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full ${TIER_STYLES[d.tier].bar}`}
                        style={{ width: `${d.pct * 2.5}%` }}
                      />
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[10px] text-slate-400">{d.tier}</span>
                      <span className="text-xs font-medium text-white">{d.pct}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
