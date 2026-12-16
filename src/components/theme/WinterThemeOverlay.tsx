"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/contexts/ThemeContext";
import winterNightBackdrop from "@/assets/images/winter_night_landscape_1797388187380.jpg";

interface SnowParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  layer: 0 | 1 | 2;
}

function createSnowParticle(
  width: number,
  height: number,
  randomY: boolean,
): SnowParticle {
  const rand = Math.random();
  // 0 = distant fine snow, 1 = mid flakes, 2 = soft foreground flakes
  const layer: 0 | 1 | 2 = rand < 0.56 ? 0 : rand < 0.9 ? 1 : 2;

  const radius =
    layer === 0
      ? 0.9 + Math.random() * 1.1
      : layer === 1
        ? 1.9 + Math.random() * 1.4
        : 3.1 + Math.random() * 1.6;

  const speedY =
    layer === 0
      ? 22 + Math.random() * 18
      : layer === 1
        ? 38 + Math.random() * 24
        : 56 + Math.random() * 28;

  const opacity =
    layer === 0
      ? 0.32 + Math.random() * 0.25
      : layer === 1
        ? 0.52 + Math.random() * 0.28
        : 0.65 + Math.random() * 0.22;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -12 - Math.random() * 40,
    radius,
    speedY,
    driftX: (Math.random() - 0.32) * 14,
    swayAmp: layer === 0 ? 8 : layer === 1 ? 15 : 22,
    swayFreq: 0.45 + Math.random() * 0.65,
    phase: Math.random() * Math.PI * 2,
    opacity,
    layer,
  };
}

function drawSnowFrame(
  ctx: CanvasRenderingContext2D,
  particles: SnowParticle[],
  timeSec: number,
) {
  const w = ctx.canvas.clientWidth;
  const h = ctx.canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const renderX = p.x + Math.sin(timeSec * p.swayFreq + p.phase) * p.swayAmp;

    if (p.layer === 2) {
      const grad = ctx.createRadialGradient(
        renderX,
        p.y,
        0,
        renderX,
        p.y,
        p.radius * 1.45,
      );
      grad.addColorStop(0, `rgba(240, 249, 255, ${p.opacity})`);
      grad.addColorStop(0.55, `rgba(224, 242, 254, ${p.opacity * 0.55})`);
      grad.addColorStop(1, "rgba(224, 242, 254, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(renderX, p.y, p.radius * 1.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(241, 248, 255, ${p.opacity})`;
      ctx.beginPath();
      ctx.arc(renderX, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function WinterThemeOverlay() {
  const { isWinter } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isWinter) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId: number | null = null;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: SnowParticle[] = [];

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const setupCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount =
        width < 640 ? 48 : width < 1024 ? 72 : 96;
      particles = Array.from({ length: targetCount }, () =>
        createSnowParticle(width, height, true),
      );
    };

    setupCanvas();

    let lastTime = performance.now();
    let elapsedSec = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!document.hidden) {
        elapsedSec += dt;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.y += p.speedY * dt;
          p.x += p.driftX * dt;

          if (p.y > height + 16) {
            particles[i] = createSnowParticle(width, height, false);
          } else if (p.x > width + 32) {
            p.x = -24;
          } else if (p.x < -32) {
            p.x = width + 24;
          }
        }

        drawSnowFrame(ctx, particles, elapsedSec);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const syncMotionMode = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (reducedMotionQuery.matches) {
        drawSnowFrame(ctx, particles, 0);
      } else {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    syncMotionMode();

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        setupCanvas();
        if (reducedMotionQuery.matches) {
          drawSnowFrame(ctx, particles, 0);
        }
      }, 150);
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };

    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedMotionQuery.addEventListener("change", syncMotionMode);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedMotionQuery.removeEventListener("change", syncMotionMode);
    };
  }, [isWinter]);

  if (!isWinter) return null;

  return (
    <>
      {/* Layer 1: Deep Blue Winter Landscape Backdrop (Fixed Behind Content) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#041126] animate-fade-in"
      >
        {/* Main high-resolution winter mountain, pine forest & glowing cabin environment */}
        <img
          src={winterNightBackdrop.src}
          alt=""
          className="w-full h-full object-cover object-[center_42%] opacity-90 scale-[1.01]"
          decoding="async"
        />

        {/* Atmospheric night sky, moonlight & cabin amber warmth overlays */}
        <div
          className="absolute inset-0"
          style={{
            background: [
              "radial-gradient(ellipse 72% 45% at 20% 15%, rgba(125, 211, 252, 0.16) 0%, transparent 70%)",
              "radial-gradient(circle at 79% 64%, rgba(251, 191, 36, 0.14) 0%, transparent 32%)",
              "linear-gradient(180deg, rgba(4, 14, 34, 0.44) 0%, rgba(6, 20, 46, 0.24) 36%, rgba(6, 18, 42, 0.34) 70%, rgba(3, 10, 24, 0.72) 100%)",
            ].join(", "),
          }}
        />

        {/* Subtle layered foreground snowy pine & drift silhouettes for 3D edge depth */}
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 right-0 w-full h-28 md:h-44 opacity-50"
        >
          <defs>
            <linearGradient id="winterDriftGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f2b52" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#040f24" stopOpacity="0.92" />
            </linearGradient>
          </defs>
          <path
            d="M0,170 C240,120 420,210 720,165 C1010,120 1230,195 1440,150 L1440,240 L0,240 Z"
            fill="url(#winterDriftGrad)"
          />
          <path
            d="M0,205 C310,170 590,228 960,188 C1180,164 1340,200 1440,185 L1440,240 L0,240 Z"
            fill="#040e21"
            fillOpacity="0.65"
          />
        </svg>
      </div>

      {/* Layer 2: Smooth Multi-Depth Snowfall Particles */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-[25] pointer-events-none select-none w-full h-full"
      />

      {/* Layer 3: Upper-Edge Frost & Delicate Crystalline Snow Trim */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[55] pointer-events-none select-none overflow-hidden"
      >
        <div
          className="h-6 w-full"
          style={{
            background:
              "linear-gradient(180deg, rgba(224, 242, 254, 0.34) 0%, rgba(186, 230, 253, 0.14) 48%, transparent 100%)",
          }}
        />
        <svg
          viewBox="0 0 1200 24"
          preserveAspectRatio="none"
          className="absolute top-0 left-0 w-full h-4 md:h-5 opacity-90"
        >
          <defs>
            <linearGradient id="topFrostIce" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#bae6fd" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L1200,0 L1200,7 C1180,10 1168,21 1158,9 C1144,5 1128,18 1116,8 C1096,4 1082,19 1068,8 C1048,5 1030,17 1018,7 C996,4 980,22 966,8 C944,4 928,17 912,9 C892,5 876,20 860,8 C838,4 822,17 808,9 C788,5 772,21 756,8 C734,4 718,18 702,8 C680,5 662,20 648,9 C628,5 610,21 594,8 C572,4 554,17 540,9 C520,5 502,20 488,8 C468,4 450,18 436,8 C416,4 398,22 382,8 C362,5 344,17 330,9 C310,5 292,20 276,8 C256,4 238,17 224,9 C204,5 186,21 170,8 C150,4 132,18 118,8 C98,5 80,20 64,9 C44,5 24,17 0,8 Z"
            fill="url(#topFrostIce)"
          />
        </svg>
      </div>
    </>
  );
}
