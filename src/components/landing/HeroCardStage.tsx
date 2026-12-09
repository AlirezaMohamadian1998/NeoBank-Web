import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Clock, Snowflake } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface HeroCardStageProps {
  countdownLabel: string;
}

export function HeroCardStage({ countdownLabel }: HeroCardStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const [heroCardFrozen, setHeroCardFrozen] = useState(false);

  // Normalized cursor coordinates (-0.5 to +0.5)
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  // Sheen coordinates in percentage (0 to 100)
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(30);
  const sheenOpacity = useMotionValue(0);

  const springConfig = { stiffness: 210, damping: 24, mass: 0.6 };
  const smoothX = useSpring(rawX, springConfig);
  const smoothY = useSpring(rawY, springConfig);
  const smoothSheenX = useSpring(sheenX, { stiffness: 180, damping: 26 });
  const smoothSheenY = useSpring(sheenY, { stiffness: 180, damping: 26 });
  const smoothSheenOpacity = useSpring(sheenOpacity, { stiffness: 220, damping: 28 });

  // Front card 3D tilt
  const frontRotateX = useTransform(smoothY, [-0.5, 0.5], [10, -10]);
  const frontRotateY = useTransform(smoothX, [-0.5, 0.5], [-12, 12]);

  // Back card subtle counter-parallax tilt
  const backRotateX = useTransform(smoothY, [-0.5, 0.5], [6, -6]);
  const backRotateY = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const backTranslateX = useTransform(smoothX, [-0.5, 0.5], [8, -8]);
  const backTranslateY = useTransform(smoothY, [-0.5, 0.5], [6, -6]);

  const specularSheen = useMotionTemplate`radial-gradient(320px circle at ${smoothSheenX}% ${smoothSheenY}%, rgba(255, 255, 255, 0.24), rgba(255, 255, 255, 0.06) 40%, transparent 72%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Disable 3D tilt on touch devices or when reduced motion is preferred
    if (prefersReducedMotion || e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawX.set(px - 0.5);
    rawY.set(py - 0.5);
    sheenX.set(px * 100);
    sheenY.set(py * 100);
    sheenOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
    sheenOpacity.set(0);
  };

  return (
    <motion.div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto max-w-lg [perspective:1200px]"
    >
      {/* Subtle ambient glow directly behind card stage */}
      <div
        className="pointer-events-none absolute -inset-6 -z-10 rounded-full opacity-60 blur-3xl"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 60% 35%, rgba(16, 185, 129, 0.16), transparent 60%), radial-gradient(circle at 30% 70%, rgba(56, 189, 248, 0.12), transparent 55%)',
        }}
      />

      {/* Levitating 3D Card Stack */}
      <motion.div
        animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="relative [transform-style:preserve-3d]"
      >
        {/* Back card: Brushed Obsidian Credit Card */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  rotateX: backRotateX,
                  rotateY: backRotateY,
                  x: backTranslateX,
                  y: backTranslateY,
                }
          }
          className="ml-auto w-[84%] rotate-[3deg] rounded-2xl border border-white/15 card-art-credit p-5 text-white shadow-2xl will-change-transform"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 text-[11px] font-bold ring-1 ring-white/25">
                N
              </span>
              <div>
                <p className="text-xs font-semibold leading-none">NeoBank</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/70">
                  Credit
                </p>
              </div>
            </div>
            <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold ring-1 ring-white/20">
              EUR
            </span>
          </div>
          <div className="mt-8 flex items-end justify-between">
            <p className="text-sm font-medium tracking-[0.16em] tabular-nums text-white/95">
              •••• •••• •••• 7731
            </p>
            <p className="text-xs font-semibold tabular-nums text-white/85">12/30</p>
          </div>
        </motion.div>

        {/* Front card: Interactive Slate-Emerald Debit Card with 3D Tilt + Metallic Specular Sheen */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  rotateX: frontRotateX,
                  rotateY: frontRotateY,
                }
          }
          className="relative -mt-14 w-[88%] -rotate-[1.5deg] overflow-hidden rounded-2xl border border-white/20 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] will-change-transform"
        >
          {/* Background art — ONLY this layer blurs when frozen */}
          <div
            className={cn(
              'absolute inset-0 card-art-debit transition-all duration-300',
              heroCardFrozen && 'blur-md scale-105',
            )}
            aria-hidden="true"
          />

          {/* Frost overlay when frozen */}
          {heroCardFrozen && (
            <div
              className="absolute inset-0 bg-sky-950/35 backdrop-blur-[2px]"
              aria-hidden="true"
            />
          )}

          {/* Live cursor-following specular metallic light sheen */}
          {!prefersReducedMotion && (
            <motion.div
              className="pointer-events-none absolute inset-0 z-10 mix-blend-overlay"
              style={{
                background: specularSheen,
                opacity: smoothSheenOpacity,
              }}
              aria-hidden="true"
            />
          )}

          {/* Crisp foreground content */}
          <div className="relative z-20 flex min-h-[198px] flex-col justify-between p-5 text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 text-xs font-bold ring-1 ring-white/25">
                  N
                </span>
                <div>
                  <p className="text-sm font-semibold leading-none">NeoBank</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/75">
                    Debit
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {heroCardFrozen && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(56,189,248,0.2)] px-2.5 py-0.5 text-[11px] font-medium text-[#38BDF8] ring-1 ring-[#38BDF8]/35">
                    <Snowflake className="h-3 w-3" aria-hidden="true" />
                    Frozen
                  </span>
                )}
                <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold ring-1 ring-white/20">
                  USD
                </span>
              </div>
            </div>

            <div className="my-3 flex items-center justify-between rounded-xl bg-slate-950/55 px-3 py-2 ring-1 ring-white/15 backdrop-blur-xs">
              <span className="text-xs text-white/90">
                {heroCardFrozen ? 'Purchases paused' : 'Instant card freeze'}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-white/75">
                  {heroCardFrozen ? 'Unfreeze' : 'Freeze'}
                </span>
                <Switch
                  aria-label="Toggle demo card freeze"
                  checked={heroCardFrozen}
                  onCheckedChange={setHeroCardFrozen}
                />
              </div>
            </div>

            <div className="flex items-end justify-between">
              <p className="text-base font-medium tracking-[0.16em] tabular-nums">
                •••• •••• •••• 4821
              </p>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-white/65">
                  Expires
                </p>
                <p className="text-xs font-semibold tabular-nums">12/30</p>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* Floating Multi-Currency + Live FX Lock widgets */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#111827]/95 p-3.5 shadow-lg backdrop-blur-md">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
            Available balances
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div>
              <span className="text-[#94A3B8]">USD</span>
              <p className="font-semibold text-[#F8FAFC]">$4,210.00</p>
            </div>
            <div>
              <span className="text-[#94A3B8]">EUR</span>
              <p className="font-semibold text-[#F8FAFC]">€1,050.00</p>
            </div>
            <div>
              <span className="text-[#94A3B8]">GBP</span>
              <p className="font-semibold text-[#F8FAFC]">£620.50</p>
            </div>
            <div>
              <span className="text-[#94A3B8]">TRY</span>
              <p className="font-semibold text-[#F8FAFC]">₺18,400.00</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111827]/95 p-3.5 shadow-lg backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
              FX rate lock
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-[#F8FAFC] tabular-nums ring-1 ring-white/10">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {countdownLabel}
            </span>
          </div>
          <div className="mt-2 tabular-nums">
            <p className="text-sm font-semibold text-[#F8FAFC]">1 EUR = 1.0852 USD</p>
            <p className="mt-0.5 text-xs text-[#10B981]">
              Guaranteed rate until expiry
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
