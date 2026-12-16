import { ArrowRight, Rocket } from 'lucide-react';
import Link from 'next/link';
import {
  OrbitalHorizonCanvas,
  RevealSection,
} from '@/components/marketing/CosmicContinuity';
import { CosmicStarfieldBackdrop } from '@/components/marketing/CosmicStarfieldBackdrop';
import { ExamMatrixBayPlan } from '@/components/marketing/ExamMatrixBayPlan';
import { GeometryAIStage } from '@/components/marketing/GeometryAIStage';
import { HeroSpaceLaunchStage } from '@/components/marketing/HeroSpaceLaunchStage';
import { InteractiveMathCanvas } from '@/components/marketing/InteractiveMathCanvas';
import {
  CinemaTopNav,
  SwissRolesSection,
} from '@/components/marketing/SwissRolesAndNav';

function OrbitalBridge() {
  return (
    <div aria-hidden="true" className="pointer-events-none relative flex justify-center py-2">
      <div className="relative flex flex-col items-center">
        <span className="h-16 w-px bg-gradient-to-b from-transparent via-sky-400/45 to-sky-400/15" />
        <span className="h-2 w-2 rounded-full bg-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.95)]" />
        <span className="h-16 w-px bg-gradient-to-b from-sky-400/15 via-sky-400/45 to-transparent" />
      </div>
    </div>
  );
}

export default function MarketingPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#02050d] text-white selection:bg-sky-500/30">
      <CinemaTopNav />

      <main>
        {/* ACT 1: FULL-BLEED PINNED 3D THREE.JS EARTH-TO-SPACE ROCKET LAUNCH */}
        <HeroSpaceLaunchStage />

        {/* SEAMLESS CONTINUOUS LIVE DEEP-SPACE OBSERVATORY (Acts 2 -> 6) */}
        <div className="relative bg-[#02050d]">
          {/* Real-time 60fps Parallax Starfield, Astrolabe Arcs & Shooting Comets */}
          <CosmicStarfieldBackdrop />

          {/* Ambient Drifting Cosmic Nebula Wash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              className="absolute -top-24 left-1/2 h-[660px] w-[1140px] -translate-x-1/2 rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(14,165,233,0.13) 0%, rgba(29,78,216,0.05) 45%, transparent 72%)',
              }}
            />
            <div
              className="absolute top-[33%] -left-40 h-[660px] w-[820px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(59,130,246,0.12) 0%, rgba(79,70,229,0.05) 50%, transparent 75%)',
              }}
            />
            <div
              className="absolute top-[63%] -right-40 h-[660px] w-[860px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(99,102,241,0.11) 0%, rgba(14,165,233,0.05) 52%, transparent 75%)',
              }}
            />
          </div>

          <div className="relative z-10">
            <OrbitalBridge />

            {/* ACT 2: LUMINOUS INTERACTIVE CALCULUS & EULER WAVE VISUALIZER */}
            <RevealSection>
              <InteractiveMathCanvas />
            </RevealSection>

            <OrbitalBridge />

            {/* ACT 3: MONUMENTAL THREE.JS SATURN / GARGANTUA BLACK HOLE + AI SOLVER */}
            <RevealSection>
              <GeometryAIStage />
            </RevealSection>

            <OrbitalBridge />

            {/* ACT 4: LUMINOUS 30-SLOT EXAM MATRIX BAY PLAN */}
            <RevealSection>
              <ExamMatrixBayPlan />
            </RevealSection>

            <OrbitalBridge />

            {/* ACT 5: UNIFIED STUDENT & TEACHER MISSION DECK */}
            <RevealSection>
              <SwissRolesSection />
            </RevealSection>

            {/* ACT 6: LIVE ANIMATED ORBITAL SUNRISE HORIZON FINALE */}
            <section className="relative overflow-hidden px-6 py-40 text-center text-white sm:px-10 sm:py-52">
              <OrbitalHorizonCanvas />

              <RevealSection className="relative z-10 mx-auto max-w-2xl">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.06] p-1.5 ring-1 ring-white/20 backdrop-blur">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local brand asset */}
                  <img src="/logo.png" alt="SpeedUp" className="h-full w-full rounded-xl object-cover" />
                </div>
                <p className="mt-6 font-mono text-[11px] font-medium uppercase tracking-[0.26em] text-sky-400">
                  Sẵn sàng cất cánh · SpeedUp Math
                </p>
                <h2 className="mt-4 text-[clamp(2.2rem,4.6vw,3.9rem)] font-semibold leading-[1.1] tracking-[-0.035em] text-white">
                  Khởi động hành trình Toán học của bạn.
                </h2>
                <p className="mx-auto mt-5 max-w-lg text-[15px] leading-[1.75] text-slate-300/85">
                  Tạo tài khoản miễn phí để mở toàn bộ bài giảng LaTeX, ma trận đề thi, phòng thi chống gian lận và Trợ lý AI đồng hành.
                </p>

                <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                  <Link
                    href="/register"
                    className="landing-sheen group inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-semibold text-slate-950 shadow-2xl transition hover:-translate-y-0.5 hover:bg-sky-50"
                  >
                    <Rocket className="h-4 w-4 text-blue-600" />
                    Tạo tài khoản miễn phí
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center rounded-full border border-white/25 bg-white/[0.05] px-7 py-4 text-sm font-medium text-white backdrop-blur transition hover:border-white/50 hover:bg-white/12"
                  >
                    Đăng nhập
                  </Link>
                </div>
              </RevealSection>
            </section>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/[0.08] bg-[#02050d] text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 text-xs sm:flex-row sm:px-10">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- local brand asset */}
            <img src="/logo.png" alt="" className="h-6 w-6 rounded-md object-cover" />
            <span className="font-semibold text-white">SpeedUp Math</span>
            <span className="text-slate-600">·</span>
            <span>© 2026</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-medium">
            <a href="#launch" className="transition hover:text-white">Đầu trang ↑</a>
            <a href="#calculus" className="transition hover:text-white">Đồ thị</a>
            <a href="#geometry" className="transition hover:text-white">3D &amp; AI</a>
            <a href="#matrix" className="transition hover:text-white">Ma trận đề</a>
            <a href="#roles" className="transition hover:text-white">Vai trò</a>
            <Link href="/login" className="transition hover:text-white">Đăng nhập</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
