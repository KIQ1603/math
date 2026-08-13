import {
  Bell,
  Flame,
  KeyRound,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wallet,
  ArrowRight
} from 'lucide-react';
import Link from 'next/link';
import { MorphingPolyhedron } from '@/components/marketing/MorphingPolyhedron';
import { ThemeToggle } from '@/components/marketing/ThemeToggle';
import { WaveBackground } from '@/components/marketing/WaveBackground';

const TEACHER_TOOLS = [
  'Tạo lớp bằng mã tham gia riêng, duyệt từng học sinh xin vào lớp',
  'Soạn bài giảng theo khung chương trình — lý thuyết LaTeX, video, PDF',
  'Ngân hàng câu hỏi 5 dạng: trắc nghiệm, chọn nhiều đáp án, đúng/sai từng ý, điền đáp số, tự luận',
  'Dựng đề thi theo ma trận độ khó, sinh mã đề riêng từng học sinh, chấm tự luận thủ công',
  'Giao bài tập cho cả lớp, chấm điểm và nhận xét từng bài nộp',
  'Xem thống kê kết quả cả lớp theo thời gian thực',
];

const STUDENT_TOOLS = [
  'Học bài theo đúng lộ trình chương trình của lớp, đánh dấu tiến độ từng phần',
  'Làm bài luyện tập, tự chấm điểm ngay — không phải chờ giáo viên',
  'Vào phòng thi với mã đề riêng, có tính giờ và cảnh báo chuyển tab',
  'Hỏi bài Trợ lý AI, công thức hiển thị chuẩn LaTeX',
  'Tích lũy EXP, giữ streak học liên tục, mở khóa huy hiệu',
  'Theo dõi điểm số và tiến độ học tập của chính mình',
];

const SPOTLIGHTS = [
  {
    eyebrow: 'Đề thi & chống gian lận',
    title: 'Mỗi học sinh một mã đề, tự động chấm, khó sao chép bài nhau',
    desc: 'Giáo viên dựng đề theo ma trận độ khó (nhận biết / thông hiểu / vận dụng / vận dụng cao), hệ thống tự trộn câu hỏi và đáp án, sinh mã đề riêng cho từng học sinh. Có tính giờ làm bài và ghi nhận khi học sinh rời khỏi tab trong lúc thi.',
    icon: ShieldCheck,
    mock: 'exam',
  },
  {
    eyebrow: 'Trợ lý AI',
    title: 'Hỏi bài Toán, nhận lời giải có công thức rõ ràng',
    desc: 'Mỗi học sinh và giáo viên có một cuộc trò chuyện liên tục với Trợ lý AI — công thức hiển thị đúng chuẩn LaTeX, nội dung markdown rõ ràng, không cần lưu lại nhiều đoạn chat rời rạc.',
    icon: Sparkles,
    mock: 'ai',
  },
  {
    eyebrow: 'Động lực học tập',
    title: 'EXP, streak và huy hiệu để học đều mỗi ngày',
    desc: 'Hoàn thành bài học hoặc bài luyện tập được cộng điểm kinh nghiệm, giữ chuỗi ngày học liên tục để mở khóa huy hiệu — biến việc học Toán thành một thói quen thay vì một việc phải ép mình làm.',
    icon: Trophy,
    mock: 'gamify',
  },
];

const MORE_FEATURES = [
  {
    icon: Bell,
    title: 'Thông báo tức thời',
    desc: 'Thông báo đẩy ngay khi có, kèm gửi email — không phải chờ tải lại trang mới thấy.',
  },
  {
    icon: MessagesSquare,
    title: 'Trò chuyện trong lớp',
    desc: 'Kênh chat riêng cho từng lớp học, trao đổi trực tiếp giữa giáo viên và học sinh.',
  },
  {
    icon: KeyRound,
    title: 'Bảo mật tài khoản',
    desc: 'Xác thực email và đặt lại mật khẩu bằng mã OTP gửi qua email.',
  },
  {
    icon: Wallet,
    title: 'Gói thành viên',
    desc: 'Nội dung nâng cao mở khóa theo gói, thanh toán và quản lý ngay trong tài khoản.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Tạo tài khoản',
    desc: 'Đăng ký với vai trò học sinh hoặc giáo viên, chỉ mất một phút.',
  },
  {
    n: '02',
    title: 'Vào lớp học',
    desc: 'Giáo viên tạo lớp và chia sẻ mã tham gia; học sinh nhập mã và chờ được duyệt.',
  },
  {
    n: '03',
    title: 'Học, luyện tập & thi',
    desc: 'Học bài theo chương trình, làm bài luyện tập lấy điểm ngay, tham gia đề thi do giáo viên tạo.',
  },
];

// Nút CTA bỏ màu tím, chuyển sang xanh Indigo -> Blue
const CTA_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-blue-500 px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-indigo-500/30 transition-all hover:scale-[1.03] hover:shadow-indigo-500/40 active:scale-[0.97]';

/** Component hiển thị Mock UI hiện đại với phong cách Glassmorphism (Kính mờ) */
function SpotlightMock({ variant }: { variant: 'exam' | 'ai' | 'gamify' }) {
  const baseCard =
    'flex w-full max-w-md flex-col gap-4 rounded-3xl border border-white/40 bg-white/60 p-6 shadow-2xl backdrop-blur-xl dark:border-slate-700/50 dark:bg-slate-900/60 shadow-indigo-500/10 dark:shadow-indigo-500/5';

  if (variant === 'exam') {
    return (
      <div className={baseCard}>
        <div className="flex items-center justify-between">
          <span className="rounded-lg bg-indigo-500/10 px-3 py-1.5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
            Mã đề: A102
          </span>
          <span className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-500 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
            </span>
            42:18
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ['Nhận biết', '4 câu', 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'],
            ['Thông hiểu', '3 câu', 'bg-blue-500/10 text-blue-600 dark:text-blue-400'],
            ['Vận dụng', '2 câu', 'bg-orange-500/10 text-orange-600 dark:text-orange-400'],
            ['Vận dụng cao', '1 câu', 'bg-rose-500/10 text-rose-600 dark:text-rose-400'],
          ].map(([label, count, cls]) => (
            <span key={label} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-wide uppercase ${cls}`}>
              {count} {label}
            </span>
          ))}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 font-mono text-sm text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          Giải phương trình: <br/>
          <span className="mt-2 inline-block rounded-md bg-indigo-500/10 px-2 py-1 text-indigo-700 font-bold dark:text-indigo-300">
            2x² − 5x + 2 = 0
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="h-4 w-4" />
          Đã ghi nhận 0 lần rời tab
        </div>
      </div>
    );
  }
  if (variant === 'ai') {
    return (
      <div className={baseCard}>
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-indigo-500 to-blue-500 px-5 py-3.5 text-sm text-white shadow-md">
          Tam giác vuông có 2 cạnh góc vuông 3 và 4, cạnh huyền bằng bao nhiêu?
        </div>
        <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-5 py-4 text-sm shadow-md dark:border-slate-700 dark:bg-slate-800">
          <p className="mb-2 text-slate-600 dark:text-slate-300">
            Áp dụng định lý Pythagore: <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 font-mono text-indigo-600 dark:text-indigo-400">c² = a² + b²</span>
          </p>
          <p className="font-mono font-semibold text-slate-800 dark:text-slate-100">
            c² = 3² + 4² = 25 ⇒ c = 5
          </p>
        </div>
        <div className="flex w-fit items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.3s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.15s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" />
        </div>
      </div>
    );
  }
  return (
    <div className={baseCard}>
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">EXP Tuần này</span>
        <span className="font-mono text-lg font-black text-indigo-600 dark:text-indigo-400">320 <span className="text-sm font-medium text-slate-400">/ 500</span></span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 shadow-inner">
        <div className="h-full w-[64%] rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 to-white px-4 py-3 shadow-sm dark:border-orange-500/20 dark:from-orange-500/10 dark:to-slate-800/50">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-500/20">
          <Flame className="h-5 w-5 text-orange-500" />
        </div>
        <span className="text-sm font-bold text-orange-600 dark:text-orange-400">Chuỗi 12 ngày liên tục</span>
      </div>
      <div className="mt-2 flex gap-3">
        {['🏆', '🔥', '⭐', '💯'].map((emoji) => (
          <span
            key={emoji}
            className="flex h-12 w-12 flex-1 items-center justify-center rounded-2xl border border-slate-200 bg-white text-xl shadow-sm transition-transform hover:-translate-y-1 dark:border-slate-700 dark:bg-slate-800"
          >
            {emoji}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function MarketingPage() {
  return (
    <div className="bg-slate-50 text-slate-900 transition-colors dark:bg-[#0a0a0a] dark:text-slate-100 overflow-x-hidden">
      
      {/* Navigation - Floating Glassmorphism */}
      <div className="fixed inset-x-0 top-0 z-50 flex justify-center p-4">
        <nav className="flex w-full max-w-6xl items-center justify-between gap-5 rounded-full border border-white/20 bg-white/70 px-6 py-3 shadow-lg shadow-slate-200/50 backdrop-blur-md dark:border-slate-800/50 dark:bg-slate-900/70 dark:shadow-black/50">
          <Link href="/" aria-label="SpeedUp" className="flex items-center gap-2.5 transition-transform hover:scale-105">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark, not worth next/image's overhead here */}
            <img src="/logo.png" alt="" className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-md" />
            <span className="text-xl font-black tracking-tighter">
              Speed<span className="text-indigo-600 dark:text-indigo-400">Up</span>
            </span>
          </Link>

          <div className="flex items-center gap-6 text-[15px] font-medium">
            <a href="#features" className="hidden transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 sm:inline">
              Tính năng
            </a>
            <a href="#how" className="hidden transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 sm:inline">
              Cách hoạt động
            </a>
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <Link
              href="/login"
              className="px-2 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Đăng nhập
            </Link>
            <Link href="/register" className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition-all hover:scale-105 dark:bg-white dark:text-slate-900">
              Đăng ký
            </Link>
          </div>
        </nav>
      </div>

      {/* Hero Section */}
      <header className="relative flex min-h-[90vh] w-full items-center justify-center overflow-hidden pt-20">
        <WaveBackground />
        
        {/* Tăng max-w lên 1440px và dãn không gian bằng w-full px-6 lg:px-12 */}
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-12 px-6 py-14 pb-24 md:flex-row lg:px-12 xl:px-16">
          <div className="flex w-full max-w-2xl flex-col gap-6 text-center md:text-left z-10">
            <div className="mx-auto md:mx-0 inline-flex w-fit items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-4 py-1.5 font-mono text-[12px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-3.5 w-3.5" />
              Dành cho học sinh THCS &amp; THPT
            </div>
            
            {/* Sử dụng whitespace-nowrap để bắt buộc hiển thị đúng trên 2 dòng */}
            <h1 className="text-[clamp(32px,4.5vw,72px)] font-black leading-[1.15] tracking-[-.03em]">
              <span className="whitespace-nowrap">Học Toán, luyện đề,</span>
              <br />
              <span className="whitespace-nowrap bg-gradient-to-r from-indigo-600 to-blue-500 bg-clip-text text-transparent dark:from-indigo-400 dark:to-blue-400">
                thấy tiến bộ mỗi ngày
              </span>
            </h1>
            
            <p className="mx-auto md:mx-0 max-w-lg text-pretty text-[18px] leading-relaxed text-slate-600 dark:text-slate-400">
              Nền tảng toàn diện cho lớp học: giáo viên soạn bài và ra đề, học sinh luyện tập — đồ
              thị và công thức Toán hiển thị chuẩn LaTeX, chấm điểm tức thì.
            </p>
            <div className="mt-4 flex flex-col items-center justify-center gap-4 sm:flex-row md:justify-start">
              <Link href="/register" className={CTA_BUTTON}>
                Bắt đầu miễn phí <ArrowRight className="h-5 w-5" />
              </Link>
              <a
                href="#how"
                className="inline-flex items-center justify-center rounded-full border border-slate-300 px-7 py-3.5 text-base font-semibold transition-colors hover:border-slate-900 hover:bg-slate-900 hover:text-white dark:border-slate-700 dark:hover:bg-white dark:hover:text-slate-900"
              >
                Cách hoạt động
              </a>
            </div>
          </div>
          <div className="hero-visual z-0 w-full max-w-[500px] shrink-0 md:w-[45%] opacity-90 hover:opacity-100 transition-opacity">
            <MorphingPolyhedron />
          </div>
        </div>
      </header>

      {/* Dành cho ai */}
      <section className="relative mx-auto max-w-6xl px-6 py-24 sm:px-10">
        <div className="mb-14 flex flex-col items-center gap-3 text-center md:items-start md:text-left">
          <div className="font-mono text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">01 · Dành cho ai</div>
          <h2 className="text-[clamp(32px,3.5vw,48px)] font-black tracking-tight">
            Một nền tảng, <br className="md:hidden"/> hai bộ công cụ
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Giáo viên Card */}
          <div className="group rounded-[2rem] border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/50 p-8 shadow-xl shadow-indigo-500/5 transition-all hover:border-indigo-300 dark:border-slate-800 dark:from-slate-900 dark:to-indigo-900/10 dark:shadow-none dark:hover:border-indigo-500/50">
            <div className="mb-8 flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-2xl text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                ⌂
              </span>
              <h3 className="text-2xl font-bold">Giáo viên</h3>
            </div>
            <ul className="flex flex-col gap-4">
              {TEACHER_TOOLS.map((t) => (
                <li key={t} className="flex gap-3.5 text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          {/* Học sinh Card */}
          <div className="group rounded-[2rem] border border-blue-100 bg-gradient-to-br from-white to-blue-50/50 p-8 shadow-xl shadow-blue-500/5 transition-all hover:border-blue-300 dark:border-slate-800 dark:from-slate-900 dark:to-blue-900/10 dark:shadow-none dark:hover:border-blue-500/50">
            <div className="mb-8 flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-2xl text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
                ✎
              </span>
              <h3 className="text-2xl font-bold">Học sinh</h3>
            </div>
            <ul className="flex flex-col gap-4">
              {STUDENT_TOOLS.map((t) => (
                <li key={t} className="flex gap-3.5 text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Tính năng nổi bật */}
      <div id="features" className="relative border-t border-slate-200/60 bg-white transition-colors dark:border-slate-800 dark:bg-[#0f0f11]">
        <div className="absolute left-0 right-0 top-0 h-[500px] bg-gradient-to-b from-indigo-50/50 to-transparent dark:from-indigo-900/5"></div>
        <div className="relative mx-auto max-w-6xl px-6 py-24 sm:px-10">
          <div className="mb-20 flex flex-col items-center gap-3 text-center">
            <div className="font-mono text-sm font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">02 · Tính năng nổi bật</div>
            <h2 className="text-[clamp(32px,3.5vw,48px)] font-black tracking-tight">
              Khác biệt tạo nên bứt phá
            </h2>
          </div>
          <div className="flex flex-col gap-28">
            {SPOTLIGHTS.map((s, i) => (
              <div
                key={s.title}
                className={`flex flex-col items-center gap-12 lg:flex-row lg:gap-20 ${
                  i % 2 === 1 ? 'lg:flex-row-reverse' : ''
                }`}
              >
                <div className="flex flex-1 flex-col gap-5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-blue-100 text-indigo-600 dark:from-indigo-500/20 dark:to-blue-500/20 dark:text-indigo-400">
                    <s.icon className="h-7 w-7" />
                  </span>
                  <div className="font-mono text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">{s.eyebrow}</div>
                  <h3 className="text-[clamp(26px,2.8vw,36px)] font-black leading-tight tracking-tight">
                    {s.title}
                  </h3>
                  <p className="text-pretty text-lg leading-relaxed text-slate-600 dark:text-slate-400">{s.desc}</p>
                </div>
                <div className="relative flex flex-1 justify-center">
                  <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-tr from-indigo-500/20 to-blue-500/20 blur-3xl filter dark:from-indigo-500/10 dark:to-blue-500/10"></div>
                  <SpotlightMock variant={s.mock as 'exam' | 'ai' | 'gamify'} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Và còn nữa */}
      <section className="mx-auto max-w-6xl px-6 py-24 sm:px-10">
        <div className="mb-14 flex flex-col items-center gap-3 text-center">
          <div className="font-mono text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">03 · Và còn nữa</div>
          <h2 className="text-[clamp(30px,3.4vw,40px)] font-black tracking-tight">Bổ sung mọi thứ bạn cần</h2>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {MORE_FEATURES.map((f) => (
            <div
              key={f.title}
              className="group flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/10 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-indigo-500/50"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-500/10 dark:text-indigo-400">
                <f.icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">{f.title}</h3>
              <p className="text-pretty text-sm leading-relaxed text-slate-500 dark:text-slate-400">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cách hoạt động */}
      <div className="relative overflow-hidden border-t border-slate-200/60 bg-slate-50 transition-colors dark:border-slate-800 dark:bg-[#0a0a0a]">
        <div className="pointer-events-none absolute -left-32 top-10 h-72 w-72 rounded-full bg-indigo-500/10 blur-[100px]" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-blue-500/10 blur-[100px]" />
        
        <section id="how" className="relative mx-auto max-w-6xl px-6 py-24 sm:px-10">
          <div className="mb-20 flex flex-col items-center gap-3 text-center">
            <div className="font-mono text-sm font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">04 · Cách hoạt động</div>
            <h2 className="text-[clamp(32px,3.5vw,48px)] font-black tracking-tight">Ba bước để bắt đầu</h2>
          </div>
          
          <div className="relative grid grid-cols-1 gap-12 sm:grid-cols-3 sm:gap-8">
            <div className="pointer-events-none absolute left-[10%] right-[10%] top-[26px] hidden border-t-2 border-dashed border-slate-300 dark:border-slate-700 sm:block" />
            
            {STEPS.map((s) => (
              <div key={s.n} className="relative flex flex-col items-center gap-5 text-center">
                <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border-[4px] border-slate-50 bg-white font-mono text-lg font-black text-indigo-600 shadow-md dark:border-[#0a0a0a] dark:bg-slate-800 dark:text-indigo-400">
                  {s.n}
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="text-xl font-bold">{s.title}</h3>
                  <p className="text-pretty text-base leading-relaxed text-slate-600 dark:text-slate-400">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Footer / Final CTA */}
      <footer className="relative overflow-hidden bg-white dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-6 py-12 sm:px-10">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-indigo-900 to-blue-900 px-6 py-20 text-center shadow-2xl">
            {/* Background embellishments */}
            <div className="pointer-events-none absolute -left-20 top-0 h-64 w-64 rounded-full bg-white/5 blur-3xl"></div>
            <div className="pointer-events-none absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl"></div>
            
            <div className="relative z-10 flex flex-col items-center gap-6">
              <div className="animate-bounce font-mono text-[28px] font-light text-indigo-300/80">∫ ƒ(x) dx</div>
              <h2 className="text-[clamp(32px,3.5vw,48px)] font-black tracking-tight text-white">
                Sẵn sàng học Toán theo cách khác?
              </h2>
              <p className="max-w-lg text-indigo-200 text-lg">Tham gia ngay hôm nay để trải nghiệm môi trường học tập thông minh, hiện đại và hoàn toàn miễn phí bắt đầu.</p>
              <div className="mt-4">
                <Link href="/register" className="inline-flex items-center justify-center rounded-full bg-white px-8 py-4 text-lg font-bold text-indigo-900 shadow-xl transition-all hover:scale-105 hover:bg-slate-50">
                  Đăng ký ngay bây giờ
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-12 flex w-full flex-col items-center justify-between gap-4 border-t border-slate-200 pt-8 text-sm font-medium text-slate-500 dark:border-slate-800 sm:flex-row">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark, not worth next/image's overhead here */}
              <img src="/logo.png" alt="" className="h-4 w-4 shrink-0 rounded object-cover" />
              <span>© 2026 SpeedUp Math.</span>
            </div>
            <span className="font-mono text-xs uppercase tracking-widest text-slate-400">Made for Students</span>
          </div>
        </div>
      </footer>
    </div>
  );
}