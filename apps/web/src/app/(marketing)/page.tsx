import { Calculator } from 'lucide-react';
import Link from 'next/link';
import { InfiniteMenu } from '@/components/marketing/InfiniteMenu';
import { ThemeToggle } from '@/components/marketing/ThemeToggle';
import { WaveBackground } from '@/components/marketing/WaveBackground';

const FEATURES = [
  {
    glyph: '⬒',
    title: 'Lớp học trực tuyến',
    desc: 'Giáo viên tạo lớp bằng mã tham gia riêng, duyệt học sinh, đăng thông báo và tài liệu cho cả lớp.',
  },
  {
    glyph: 'ƒ(x)',
    title: 'Ngân hàng câu hỏi',
    desc: '5 dạng câu hỏi — trắc nghiệm, đúng/sai từng ý, điền đáp số, tự luận — soạn thảo hỗ trợ LaTeX và hình ảnh.',
  },
  {
    glyph: '∑',
    title: 'Luyện tập tự chấm',
    desc: 'Gắn câu hỏi vào từng bài học, học sinh làm và nhận điểm ngay — không cần chờ giáo viên.',
  },
  {
    glyph: '≡',
    title: 'Đề thi theo ma trận',
    desc: 'Giáo viên dựng đề theo ma trận độ khó, hệ thống random câu hỏi và trộn đáp án, sinh mã đề riêng từng học sinh.',
  },
  {
    glyph: '★',
    title: 'EXP, huy hiệu & streak',
    desc: 'Mỗi bài học hoàn thành được cộng điểm kinh nghiệm, giữ chuỗi ngày học đều để mở khóa huy hiệu.',
  },
  {
    glyph: '#',
    title: 'Thống kê tiến độ',
    desc: 'Học sinh theo dõi điểm số qua từng bài; giáo viên nhìn toàn cảnh kết quả của cả lớp theo thời gian thực.',
  },
];

const STEPS = [
  {
    n: '/01',
    title: 'Tạo tài khoản',
    desc: 'Đăng ký với vai trò học sinh hoặc giáo viên, chỉ mất một phút.',
  },
  {
    n: '/02',
    title: 'Vào lớp học',
    desc: 'Giáo viên tạo lớp và chia sẻ mã tham gia; học sinh nhập mã và chờ được duyệt.',
  },
  {
    n: '/03',
    title: 'Học, luyện tập & thi',
    desc: 'Học bài theo chương trình, làm bài luyện tập lấy điểm ngay, tham gia đề thi do giáo viên tạo.',
  },
];

export default function MarketingPage() {
  return (
    <>
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-5 px-6 py-4 sm:px-10">
        <Link href="/" aria-label="SpeedUp" className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink text-white shadow-md">
            <Calculator className="h-[18px] w-[18px]" />
          </span>
          <span className="text-xl font-black tracking-tighter text-ink">
            Speed<span className="text-muted">Up</span>
          </span>
        </Link>

        <div className="flex items-center gap-6 text-[15px]">
          <a href="#features" className="hidden text-muted hover:text-ink sm:inline">
            Tính năng
          </a>
          <a href="#how" className="hidden text-muted hover:text-ink sm:inline">
            Cách hoạt động
          </a>
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <Link
            href="/login"
            className="rounded-[10px] border border-line px-[18px] py-[9px] font-semibold transition-colors hover:border-accent hover:text-accent-ink"
          >
            Đăng nhập
          </Link>
          <Link
            href="/register"
            className="rounded-[10px] bg-ink px-5 py-[9px] font-semibold text-white transition-colors hover:bg-ink/85"
          >
            Đăng ký
          </Link>
        </div>
      </nav>

      <header className="relative flex min-h-[80vh] items-center overflow-hidden">
        <WaveBackground />
        <div className="hero-visual pointer-events-none absolute inset-0 mx-auto flex max-w-6xl items-center justify-end pr-[2%]">
          <InfiniteMenu />
        </div>
        <div className="relative mx-auto w-full max-w-6xl px-6 py-14 pb-24 sm:px-10">
          <div className="flex max-w-xl flex-col gap-[22px]">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-card px-[14px] py-[7px] font-mono text-[12.5px] uppercase tracking-[.06em] text-accent-ink">
              ∑ Dành cho học sinh THCS &amp; THPT
            </div>
            <h1 className="text-balance text-[clamp(42px,5.4vw,74px)] font-bold leading-[1.05] tracking-[-.03em]">
              Học Toán, luyện đề, <span className="text-accent2">thấy tiến bộ mỗi ngày</span>
            </h1>
            <p className="max-w-lg text-pretty text-[19px] leading-[1.6] text-muted">
              Một nền tảng cho cả lớp: giáo viên soạn bài và ra đề, học sinh học và luyện tập — đồ
              thị và ký hiệu Toán hiển thị chuẩn LaTeX, chấm điểm tức thì.
            </p>
            <div className="mt-1.5 flex flex-wrap gap-3.5">
              <Link
                href="/register"
                className="rounded-xl bg-ink px-[26px] py-3.5 text-base font-semibold text-white transition-colors hover:bg-ink/85"
              >
                Bắt đầu miễn phí →
              </Link>
              <a
                href="#how"
                className="rounded-xl border border-line px-[26px] py-3.5 text-base font-semibold transition-colors hover:border-accent hover:text-accent-ink"
              >
                Cách hoạt động
              </a>
            </div>
            <div className="mt-3 flex flex-wrap gap-6 font-mono text-[13px] text-muted">
              <span>y = sin(x)</span>
              <span>x² + y² = r²</span>
              <span>Δ = b² − 4ac</span>
            </div>
            <div className="mt-1 font-mono text-xs text-muted opacity-80">
              ↻ Kéo quả cầu công thức bên phải để xoay
            </div>
          </div>
        </div>
      </header>

      <section id="features" className="mx-auto max-w-6xl px-6 py-24 sm:px-10">
        <div className="mb-11 flex flex-col gap-3">
          <div className="font-mono text-[13px] uppercase tracking-[.1em] text-accent">
            01 · Tính năng
          </div>
          <h2 className="text-[clamp(30px,3.4vw,44px)] font-bold tracking-[-.02em]">
            Một nền tảng cho cả lớp học
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="flex flex-col gap-3.5 rounded-2xl border border-line bg-card p-7 transition-all hover:-translate-y-1 hover:border-accent"
            >
              <div className="grid h-11 w-11 place-items-center rounded-[10px] border border-line bg-bg2 font-mono text-xl text-accent-ink">
                {f.glyph}
              </div>
              <h3 className="text-lg font-semibold">{f.title}</h3>
              <p className="text-pretty text-[15px] leading-[1.6] text-muted">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="border-t border-line bg-bg2 transition-colors">
        <section id="how" className="mx-auto max-w-6xl px-6 py-24 sm:px-10">
          <div className="mb-11 flex flex-col gap-3">
            <div className="font-mono text-[13px] uppercase tracking-[.1em] text-accent">
              02 · Cách hoạt động
            </div>
            <h2 className="text-[clamp(30px,3.4vw,44px)] font-bold tracking-[-.02em]">
              Ba bước để bắt đầu
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s) => (
              <div
                key={s.n}
                className="flex flex-col gap-3.5 rounded-2xl border border-line bg-card p-7"
              >
                <div className="font-mono text-sm text-accent2">{s.n}</div>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="text-pretty text-[15px] leading-[1.6] text-muted">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-6 py-24 pb-14 text-center sm:px-10">
        <div className="animate-floatY font-mono text-[22px] text-accent">∫ ƒ(x) dx</div>
        <h2 className="text-[clamp(30px,3.4vw,44px)] font-bold tracking-[-.02em]">
          Sẵn sàng học Toán theo cách khác?
        </h2>
        <Link
          href="/register"
          className="rounded-xl bg-ink px-[26px] py-3.5 text-base font-semibold text-white transition-colors hover:bg-ink/85"
        >
          Đăng ký ngay
        </Link>
        <div className="mt-8 flex w-full justify-between border-t border-line pt-6 text-[13.5px] text-muted">
          <span>© 2026 SpeedUp</span>
          <span className="font-mono">made for students</span>
        </div>
      </footer>
    </>
  );
}
