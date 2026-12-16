'use client';

import { ArrowRight, Check, Copy, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const LINKS = [
  { href: '#calculus', id: 'calculus', label: 'Đồ thị' },
  { href: '#geometry', id: 'geometry', label: '3D & AI' },
  { href: '#matrix', id: 'matrix', label: 'Ma trận đề' },
  { href: '#roles', id: 'roles', label: 'Vai trò' },
];

export function CinemaTopNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [pageProgress, setPageProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    function onScroll() {
      const y = window.scrollY;
      setScrolled(y > 36);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setPageProgress(Math.max(0, Math.min(1, y / maxScroll)));

      let current = '';
      for (const link of LINKS) {
        const el = document.getElementById(link.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.42) {
          current = link.id;
        }
      }
      setActiveId(current);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled || open
          ? 'border-b border-white/[0.08] bg-[#02050d]/80 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 sm:px-10">
        <Link href="/" className="group flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- local brand asset */}
          <img
            src="/logo.png"
            alt=""
            className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/20 transition-transform duration-300 group-hover:scale-105"
          />
          <span className="text-lg font-semibold tracking-[-0.03em] text-white">
            Speed<span className="text-sky-400">Up</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 text-xs font-medium tracking-wide md:flex">
          {LINKS.map((l) => {
            const isActive = activeId === l.id;
            return (
              <a
                key={l.href}
                href={l.href}
                className={`relative py-1 transition ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {l.label}
                <span
                  className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-sky-400 transition-transform duration-300 ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </a>
            );
          })}
        </div>

        <div className="flex items-center gap-3.5">
          <Link
            href="/login"
            className="hidden text-sm font-medium text-slate-300 transition hover:text-white sm:block"
          >
            Đăng nhập
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-100 sm:px-5 sm:text-sm"
          >
            Bắt đầu
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 bg-white/5 text-white md:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Continuous global journey scroll-progress hairline */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-transparent transition-opacity duration-300"
        style={{ opacity: scrolled ? 1 : 0 }}
      >
        <div
          className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400"
          style={{ width: `${Math.round(pageProgress * 100)}%` }}
        />
      </div>

      {open && (
        <div className="border-t border-white/10 bg-[#02050d]/95 px-6 py-4 md:hidden">
          <div className="flex flex-col gap-2 text-sm font-medium text-slate-200">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-white/10"
              >
                {l.label}
              </a>
            ))}
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="mt-1 rounded-lg border border-white/15 px-3 py-2 text-center"
            >
              Đăng nhập
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function SwissRolesSection() {
  const [copied, setCopied] = useState(false);

  function copyCode() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText('SP-12A1').catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section id="roles" className="relative py-28 text-white sm:py-40">
      <div className="mx-auto max-w-7xl px-6 sm:px-10">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-sky-400">
            04 · Học sinh &amp; Giáo viên
          </p>
          <h2 className="mt-4 text-[clamp(2rem,3.6vw,3.25rem)] font-semibold leading-[1.12] tracking-[-0.03em] text-white">
            Hai không gian chuyên biệt, kết nối trong cùng một lớp học.
          </h2>
        </div>

        {/* Unified Observatory 2-Column Specification Deck */}
        <div className="mt-16 grid border-t border-white/[0.08] lg:grid-cols-2">
          {/* Column 1: Student */}
          <div className="flex flex-col justify-between border-b border-white/[0.08] py-12 lg:border-b-0 lg:border-r lg:pr-16">
            <div>
              <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-sky-400">
                01 / Dành cho Học sinh
              </p>
              <h3 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Chủ động lộ trình, nắm chắc từng dạng bài.
              </h3>

              <ul className="mt-9 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {[
                  ['Học theo chương trình lớp', 'Bài giảng LaTeX rõ ràng, video, PDF và đánh dấu tiến độ từng phần.'],
                  ['Luyện tập 5 dạng câu hỏi', 'Chấm điểm và xem giải thích chi tiết ngay khi nộp bài.'],
                  ['Phòng thi mã đề riêng', 'Làm bài áp lực thời gian thật, tự động lưu bài theo từng giây.'],
                  ['Trợ lý AI & Động lực học', 'Hỏi bài mọi lúc, tích lũy EXP, chuỗi ngày học và huy hiệu.'],
                ].map(([title, desc]) => (
                  <li key={title} className="py-5">
                    <p className="text-sm font-medium text-white">{title}</p>
                    <p className="mt-1.5 text-xs leading-6 text-slate-400">{desc}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-10">
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-100"
              >
                Tạo tài khoản Học sinh
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          {/* Column 2: Teacher */}
          <div className="flex flex-col justify-between py-12 lg:pl-16">
            <div>
              <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-indigo-400">
                02 / Dành cho Giáo viên
              </p>
              <h3 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Tinh gọn soạn đề, nắm sát phổ điểm cả lớp.
              </h3>

              <ul className="mt-9 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {[
                  ['Tạo lớp bằng mã tham gia riêng', 'Duyệt học sinh vào lớp, kênh chat và thông báo tức thời.'],
                  ['Ngân hàng câu hỏi tái sử dụng', 'Phân loại theo chương, bài và 4 mức độ nhận thức.'],
                  ['Sinh đề theo ma trận tự động', 'Mỗi học sinh 1 mã đề, tự chấm trắc nghiệm và chấm tự luận trực tiếp.'],
                  ['Thống kê lớp thời gian thực', 'Theo dõi tiến độ nộp bài và phổ điểm ngay khi học sinh hoàn thành.'],
                ].map(([title, desc]) => (
                  <li key={title} className="py-5">
                    <p className="text-sm font-medium text-white">{title}</p>
                    <p className="mt-1.5 text-xs leading-6 text-slate-400">{desc}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:border-sky-300/60 hover:bg-white/[0.12]"
              >
                Tạo tài khoản Giáo viên
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>

              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-2 border-b border-white/25 pb-1 font-mono text-xs text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
              >
                Mã lớp mẫu: SP-12A1
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
