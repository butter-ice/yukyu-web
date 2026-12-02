import React, { useEffect, useRef } from 'react';
import { FfBgMotif, FfIndicatorType } from '../themes/ffEditions';
import { ThemeTokens, hexToRgba } from '../themes/themeTokens';

function useCanvasResize(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  deps: unknown[],
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const render = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      if (w <= 0 || h <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h);
    };
    render();
    const ro = new ResizeObserver(render);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener('resize', render);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', render);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const inner = r * 0.24;
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + inner, cy - inner);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + inner, cy + inner);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - inner, cy + inner);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - inner, cy - inner);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const MgaStageAtmosphereCanvas: React.FC<{ alphaScale: number }> = ({ alphaScale }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useCanvasResize(
    ref,
    (ctx, w, h) => {
      ctx.save();
      ctx.globalAlpha = alphaScale;

      // Top-left apple green spotlight
      const g1 = ctx.createRadialGradient(w * 0.12, h * 0.08, 0, w * 0.12, h * 0.08, Math.max(w, h) * 0.45);
      g1.addColorStop(0, 'rgba(92,230,92,0.30)');
      g1.addColorStop(1, 'rgba(92,230,92,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      // Top-right champagne gold spotlight
      const g2 = ctx.createRadialGradient(w * 0.88, h * 0.14, 0, w * 0.88, h * 0.14, Math.max(w, h) * 0.42);
      g2.addColorStop(0, 'rgba(247,211,88,0.26)');
      g2.addColorStop(1, 'rgba(247,211,88,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);

      // Two diagonal stage beams from top
      ctx.beginPath();
      ctx.moveTo(w * 0.08, 0);
      ctx.lineTo(w * 0.28, 0);
      ctx.lineTo(w * 0.62, h * 0.72);
      ctx.lineTo(w * 0.28, h * 0.72);
      ctx.closePath();
      const b1 = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      b1.addColorStop(0, 'rgba(92,230,92,0.12)');
      b1.addColorStop(1, 'rgba(92,230,92,0)');
      ctx.fillStyle = b1;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.72, 0);
      ctx.lineTo(w * 0.92, 0);
      ctx.lineTo(w * 0.68, h * 0.68);
      ctx.lineTo(w * 0.38, h * 0.68);
      ctx.closePath();
      const b2 = ctx.createLinearGradient(0, 0, 0, h * 0.68);
      b2.addColorStop(0, 'rgba(247,211,88,0.11)');
      b2.addColorStop(1, 'rgba(247,211,88,0)');
      ctx.fillStyle = b2;
      ctx.fill();

      // Bottom-right 3 concentric acoustic ripples
      const rx = w * 0.82;
      const ry = h * 0.88;
      [0.24, 0.36, 0.48].forEach((ratio, idx) => {
        ctx.beginPath();
        ctx.arc(rx, ry, w * ratio, 0, Math.PI * 2);
        ctx.strokeStyle = idx % 2 === 0 ? 'rgba(92,230,92,0.14)' : 'rgba(247,211,88,0.12)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      // 6 bokeh points + sparkles on even indices
      const bokeh: Array<{ x: number; y: number; color: string; r: number }> = [
        { x: 0.14, y: 0.22, color: '#5CE65C', r: 16 },
        { x: 0.86, y: 0.31, color: '#F7D358', r: 14 },
        { x: 0.24, y: 0.68, color: '#F7D358', r: 18 },
        { x: 0.76, y: 0.62, color: '#5CE65C', r: 13 },
        { x: 0.12, y: 0.86, color: '#5CE65C', r: 15 },
        { x: 0.90, y: 0.79, color: '#F7D358', r: 14 },
      ];
      bokeh.forEach((pt, i) => {
        const cx = pt.x * w;
        const cy = pt.y * h;
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, pt.r);
        gr.addColorStop(0, hexToRgba(pt.color, 0.42));
        gr.addColorStop(1, hexToRgba(pt.color, 0));
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(cx, cy, pt.r, 0, Math.PI * 2);
        ctx.fill();
        if (i % 2 === 0) {
          drawFourPointStar(ctx, cx, cy, pt.r * 0.52, '#FFFFFF', 0.85 * alphaScale);
        }
      });

      ctx.restore();
    },
    [alphaScale],
  );
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 h-full w-full" />;
};

export const MikuBackgroundCanvas: React.FC<{ alphaScale: number; dark: boolean }> = ({
  alphaScale,
  dark,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useCanvasResize(
    ref,
    (ctx, w, h) => {
      ctx.save();
      ctx.globalAlpha = alphaScale;
      const step = 36;
      ctx.strokeStyle = dark ? 'rgba(57,197,187,0.14)' : 'rgba(57,197,187,0.16)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Pink sine & cosine waves near 88% height
      const baseY = h * 0.88;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = baseY + Math.sin(x * 0.022) * 18 + Math.cos(x * 0.011) * 10;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = dark ? 'rgba(255,107,169,0.42)' : 'rgba(226,42,122,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = baseY + Math.cos(x * 0.018) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(57,197,187,0.34)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    },
    [alphaScale, dark],
  );
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 h-full w-full" />;
};

export const EvaHoneycombOverlay: React.FC<{
  opacity: number;
  className?: string;
  color?: string;
}> = ({ opacity, className = 'fixed inset-0', color = '#FF7A00' }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useCanvasResize(
    ref,
    (ctx, w, h) => {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      const r = 18;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      for (let col = -1; col * dx < w + r * 2; col++) {
        for (let row = -1; row * dy < h + r * 2; row++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 !== 0 ? dy / 2 : 0);
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI / 3) * i;
            const px = cx + r * Math.cos(ang);
            const py = cy + r * Math.sin(ang);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();
    },
    [opacity, color],
  );
  return <canvas ref={ref} className={`pointer-events-none h-full w-full ${className}`} />;
};

export const FfBackgroundMotifCanvas: React.FC<{
  motif: FfBgMotif;
  primary: string;
  secondary: string;
  tertiary: string;
  alphaScale: number;
}> = ({ motif, primary, secondary, tertiary, alphaScale }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useCanvasResize(
    ref,
    (ctx, w, h) => {
      ctx.save();
      ctx.globalAlpha = alphaScale;

      if (motif === 'PIXEL_WINDOW') {
        ctx.strokeStyle = hexToRgba(primary, 0.08);
        ctx.lineWidth = 1;
        for (let y = 0; y < h; y += 12) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (motif === 'CRYSTAL_FACETS') {
        const pts = [
          { x: w * 0.16, y: h * 0.18, rx: 46, ry: 72, c: primary },
          { x: w * 0.84, y: h * 0.28, rx: 38, ry: 60, c: secondary },
          { x: w * 0.72, y: h * 0.82, rx: 52, ry: 80, c: tertiary },
        ];
        pts.forEach((p) => {
          ctx.strokeStyle = hexToRgba(p.c, 0.2);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - p.ry);
          ctx.lineTo(p.x + p.rx, p.y);
          ctx.lineTo(p.x, p.y + p.ry);
          ctx.lineTo(p.x - p.rx, p.y);
          ctx.closePath();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - p.ry);
          ctx.lineTo(p.x, p.y + p.ry);
          ctx.moveTo(p.x - p.rx, p.y);
          ctx.lineTo(p.x + p.rx, p.y);
          ctx.stroke();
        });
      } else if (motif === 'NIGHT_STARS') {
        const stars = [
          [0.14, 0.15, 3],
          [0.32, 0.08, 2.2],
          [0.72, 0.18, 3.4],
          [0.88, 0.36, 2.5],
          [0.2, 0.72, 2.8],
        ];
        stars.forEach(([sx, sy, sr], idx) => {
          drawFourPointStar(ctx, w * sx, h * sy, sr * 3, idx % 2 === 0 ? primary : secondary, 0.45);
        });
      } else if (motif === 'STEAM_GEARS') {
        const drawGear = (cx: number, cy: number, r: number, color: string) => {
          ctx.strokeStyle = hexToRgba(color, 0.18);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16;
            const rr = i % 2 === 0 ? r : r * 0.82;
            const px = cx + Math.cos(ang) * rr;
            const py = cy + Math.sin(ang) * rr;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        };
        drawGear(w * 0.86, h * 0.16, 62, primary);
        drawGear(w * 0.14, h * 0.84, 74, secondary);
      } else if (motif === 'MAKO_GRID') {
        const g1 = ctx.createRadialGradient(w * 0.86, h * 0.12, 0, w * 0.86, h * 0.12, w * 0.6);
        g1.addColorStop(0, hexToRgba(primary, 0.22));
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);

        const g2 = ctx.createRadialGradient(w * 0.14, h * 0.86, 0, w * 0.14, h * 0.86, w * 0.55);
        g2.addColorStop(0, hexToRgba(secondary, 0.18));
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = hexToRgba(secondary, 0.09);
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += 48) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (motif === 'SEED_HUD') {
        ctx.strokeStyle = hexToRgba(primary, 0.1);
        ctx.lineWidth = 1;
        for (let y = 0; y < h; y += 56) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.strokeStyle = hexToRgba(secondary, 0.08);
        ctx.beginPath();
        ctx.moveTo(0, h * 0.75);
        ctx.lineTo(w * 0.75, 0);
        ctx.moveTo(w * 0.25, h);
        ctx.lineTo(w, h * 0.25);
        ctx.stroke();
      } else if (motif === 'PARCHMENT_CREST') {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.25, 0, w * 0.5, h * 0.25, w * 0.6);
        g.addColorStop(0, hexToRgba(primary, 0.12));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = hexToRgba(primary, 0.15);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(w * 0.84, h * 0.18, 44, 0, Math.PI * 2);
        ctx.stroke();
      } else if (motif === 'WATER_RIPPLES') {
        const cx = w * 0.8;
        const cy = h * 0.24;
        [0.14, 0.24, 0.34, 0.44].forEach((r, idx) => {
          ctx.beginPath();
          ctx.arc(cx, cy, w * r, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(idx % 2 === 0 ? primary : tertiary, 0.18);
          ctx.lineWidth = 1.3;
          ctx.stroke();
        });
      } else if (motif === 'GAMBIT_LINES') {
        ctx.strokeStyle = hexToRgba(primary, 0.12);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(w * 0.15, 0);
        ctx.lineTo(w * 0.15, h);
        ctx.moveTo(w * 0.85, 0);
        ctx.lineTo(w * 0.85, h);
        ctx.moveTo(0, h * 0.22);
        ctx.lineTo(w, h * 0.22);
        ctx.stroke();
        ctx.strokeStyle = hexToRgba(secondary, 0.14);
        ctx.beginPath();
        ctx.arc(w * 0.85, h * 0.22, 26, 0, Math.PI * 2);
        ctx.stroke();
      } else if (motif === 'ICE_SHARDS') {
        ctx.fillStyle = hexToRgba(primary, 0.08);
        ctx.beginPath();
        ctx.moveTo(w * 0.72, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hexToRgba(secondary, 0.08);
        ctx.beginPath();
        ctx.moveTo(0, h * 0.7);
        ctx.lineTo(w * 0.3, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
      } else if (motif === 'GOLD_DIAMONDS') {
        ctx.strokeStyle = hexToRgba(primary, 0.14);
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
          const cx = w * (0.2 + i * 0.2);
          const cy = h * (i % 2 === 0 ? 0.14 : 0.86);
          ctx.beginPath();
          ctx.moveTo(cx, cy - 16);
          ctx.lineTo(cx + 12, cy);
          ctx.lineTo(cx, cy + 16);
          ctx.lineTo(cx - 12, cy);
          ctx.closePath();
          ctx.stroke();
        }
      } else if (motif === 'ROYAL_BLUE_GLOW') {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.18, 0, w * 0.5, h * 0.18, w * 0.65);
        g.addColorStop(0, hexToRgba(primary, 0.22));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else if (motif === 'EMBER_SPARKS') {
        const g = ctx.createRadialGradient(w * 0.85, h * 0.88, 0, w * 0.85, h * 0.88, w * 0.58);
        g.addColorStop(0, hexToRgba(secondary, 0.24));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        const sparks = [
          [0.18, 0.78, 3.2, primary],
          [0.42, 0.86, 2.5, secondary],
          [0.64, 0.74, 3.0, primary],
          [0.82, 0.64, 2.8, secondary],
          [0.74, 0.90, 3.6, primary],
        ] as const;
        sparks.forEach(([sx, sy, sr, col]) => {
          ctx.fillStyle = hexToRgba(col, 0.75);
          ctx.beginPath();
          ctx.arc(w * sx, h * sy, sr, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.restore();
    },
    [motif, primary, secondary, tertiary, alphaScale],
  );
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 h-full w-full" />;
};

export const BackgroundLayerStack: React.FC<{
  tokens: ThemeTokens;
  wallpaperUrl: string | null;
  wallpaperDarkness: number;
}> = ({ tokens, wallpaperUrl, wallpaperDarkness }) => {
  const alphaScale = tokens.isWallpaperActive ? 0.7 : 1.0;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background: tokens.isWallpaperActive ? '#0A0E14' : tokens.bgGradient,
      }}
    >
      {/* Layer 1: Custom Wallpaper */}
      {tokens.isWallpaperActive && wallpaperUrl && (
        <>
          <img
            src={wallpaperUrl}
            alt=""
            className="h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-black"
            style={{ opacity: Math.max(0, Math.min(0.8, wallpaperDarkness)) }}
          />
        </>
      )}

      {/* Layer 2: Theme Canvas Atmosphere */}
      {tokens.themeStyle === 'MRS_GREEN_APPLE' && (
        <MgaStageAtmosphereCanvas alphaScale={alphaScale} />
      )}
      {tokens.themeStyle === 'MIKU_SOUND' && (
        <MikuBackgroundCanvas alphaScale={alphaScale} dark={tokens.isDarkTheme} />
      )}
      {tokens.themeStyle === 'EVA_WARNING' && (
        <EvaHoneycombOverlay opacity={tokens.isWallpaperActive ? 0.08 : 0.1} />
      )}
      {tokens.themeStyle === 'FF7_CYBER_HUD' && (
        <FfBackgroundMotifCanvas
          motif={tokens.ffEdition.bgMotif}
          primary={tokens.ffEdition.primary}
          secondary={tokens.ffEdition.secondary}
          tertiary={tokens.ffEdition.tertiary}
          alphaScale={alphaScale}
        />
      )}
    </div>
  );
};

export const MikuSoundSpectrumCanvas: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useCanvasResize(
    ref,
    (ctx, w, h) => {
      // 18px grid
      ctx.strokeStyle = 'rgba(57,197,187,0.10)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 18) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // 14 equalizer bars
      const ratios = [
        0.28, 0.52, 0.78, 0.44, 0.88, 0.62, 0.35, 0.70, 0.94, 0.56, 0.40, 0.74, 0.48, 0.30,
      ];
      const barGap = 4;
      const barW = Math.max(3, (w - barGap * (ratios.length + 1)) / ratios.length);
      const maxBarH = h * 0.34;
      ratios.forEach((r, idx) => {
        const bx = barGap + idx * (barW + barGap);
        const bh = maxBarH * r;
        const by = h - bh;
        ctx.fillStyle = idx % 4 === 2 ? 'rgba(226,42,122,0.22)' : 'rgba(57,197,187,0.20)';
        ctx.fillRect(bx, by, barW, bh);
      });

      // Dual sine waves
      const midY = h * 0.52;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = midY + Math.sin(x * 0.03) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(57,197,187,0.34)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = midY + Math.sin(x * 0.03 + 1.4) * 11;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(226,42,122,0.30)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    },
    [],
  );
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />;
};

export const MikuLevelMeterBar: React.FC<{ count: number; accentColor: string }> = ({
  count,
  accentColor,
}) => {
  const litCount =
    count <= 0 ? 0 : count >= 16 ? 8 : Math.min(8, Math.max(1, Math.floor((count * 8 + 15) / 16)));
  return (
    <div className="mt-1.5 flex w-full items-center gap-[3px]" aria-hidden="true">
      {Array.from({ length: 8 }).map((_, idx) => {
        const lit = idx < litCount;
        const color = lit ? (idx >= 6 ? '#E22A7A' : accentColor) : 'rgba(255,255,255,0.14)';
        return (
          <div
            key={idx}
            className="h-[4px] flex-1 rounded-[1px]"
            style={{ backgroundColor: color }}
          />
        );
      })}
    </div>
  );
};

export const EvaHazardStripeBar: React.FC<{ alert: boolean }> = ({ alert }) => {
  const stripeColor = alert ? '#E60012' : '#FF7A00';
  return (
    <div
      className="h-[8px] w-full shrink-0"
      style={{
        backgroundImage: `repeating-linear-gradient(45deg, ${stripeColor} 0px, ${stripeColor} 10px, #0B0B0E 10px, #0B0B0E 20px)`,
      }}
    />
  );
};

export const GreenAppleIndicatorIcon: React.FC<{ active: boolean }> = ({ active }) => {
  const id = active ? 'mgaAppleOn' : 'mgaAppleOff';
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="70%">
          {active ? (
            <>
              <stop offset="0%" stopColor="#BBF7D0" />
              <stop offset="55%" stopColor="#5CE65C" />
              <stop offset="100%" stopColor="#16A34A" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="55%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#475569" />
            </>
          )}
        </radialGradient>
      </defs>
      {active && <circle cx="12" cy="13.5" r="9.5" fill="rgba(92,230,92,0.22)" />}
      {/* Stem */}
      <path
        d="M12 6.5 C12 4.2, 13.6 2.8, 15.2 2.4"
        fill="none"
        stroke="#F7D358"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Leaf */}
      <path
        d="M12.3 5.2 C14.5 3.6, 17.4 4.2, 17.5 6.3 C15.2 6.8, 13.4 6.2, 12.3 5.2 Z"
        fill={active ? '#86EFAC' : '#64748B'}
      />
      {/* Apple body */}
      <path
        d="M12 7.2 C9.6 6.2, 5.2 7.2, 5.2 12.6 C5.2 17.4, 8.2 21 10.6 21 C11.3 21, 11.7 20.5, 12 20.5 C12.3 20.5, 12.7 21, 13.4 21 C15.8 21, 18.8 17.4, 18.8 12.6 C18.8 7.2, 14.4 6.2, 12 7.2 Z"
        fill={`url(#${id})`}
      />
      {active && <ellipse cx="9.2" cy="11.2" rx="1.6" ry="2.4" fill="rgba(255,255,255,0.55)" transform="rotate(-18 9.2 11.2)" />}
    </svg>
  );
};

export const FfSlotIndicator: React.FC<{
  indicator: FfIndicatorType;
  color: string;
  active: boolean;
}> = ({ indicator, color, active }) => {
  if (indicator === 'FINGER_CURSOR') {
    if (!active) {
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <polygon points="8,2 14,8 8,14 2,8" fill="#64748B" />
        </svg>
      );
    }
    return (
      <svg width="18" height="14" viewBox="0 0 22 16" aria-hidden="true">
        <rect x="2" y="5" width="9" height="7" rx="1" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1" />
        <rect x="11" y="5" width="9" height="3.2" rx="1" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1" />
        <rect x="10" y="8.2" width="5" height="2.8" fill="#E2E8F0" />
      </svg>
    );
  }

  if (indicator === 'JOB_CRYSTALS') {
    const colors = ['#34D399', '#38BDF8', '#FB7185', '#FBBF24'];
    return (
      <div className="flex items-center gap-[2px]" aria-hidden="true">
        {colors.map((c, i) => (
          <svg key={i} width="8" height="11" viewBox="0 0 10 14">
            <polygon
              points="5,1 9,7 5,13 1,7"
              fill={active ? c : '#475569'}
              stroke="rgba(255,255,255,0.4)"
              strokeWidth="0.8"
            />
          </svg>
        ))}
      </div>
    );
  }

  if (indicator === 'MATERIA_ORB') {
    const gradId = `mat_${color.replace('#', '')}_${active ? '1' : '0'}`;
    return (
      <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
        <defs>
          <radialGradient id={gradId} cx="35%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor={active ? color : '#64748B'} />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
        </defs>
        {active && <circle cx="9" cy="9" r="8.2" fill={hexToRgba(color, 0.28)} />}
        <circle cx="9" cy="9" r="5.8" fill={`url(#${gradId})`} />
        <circle cx="7.2" cy="6.8" r="1.3" fill="#FFFFFF" fillOpacity="0.85" />
      </svg>
    );
  }

  if (indicator === 'MINIMAL_LINE') {
    return (
      <div
        className="h-[4px] w-[14px]"
        style={{ backgroundColor: active ? color : '#475569' }}
        aria-hidden="true"
      />
    );
  }

  // CRYSTAL_DIAMOND
  return (
    <svg width="14" height="16" viewBox="0 0 16 18" aria-hidden="true">
      <polygon
        points="8,1 14,9 8,17 2,9"
        fill={active ? hexToRgba(color, 0.85) : '#475569'}
        stroke="#FFFFFF"
        strokeOpacity={active ? 0.8 : 0.3}
        strokeWidth="1"
      />
      <line x1="8" y1="2" x2="8" y2="16" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1" />
    </svg>
  );
};

export const ThemedCard: React.FC<{
  tokens: ThemeTokens;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  isHero?: boolean;
  evaAlert?: boolean;
}> = ({ tokens, children, className = '', style, isHero = false, evaAlert = false }) => {
  const isFF = tokens.themeStyle === 'FF7_CYBER_HUD';
  const isMGA = tokens.themeStyle === 'MRS_GREEN_APPLE';
  const isEVA = tokens.themeStyle === 'EVA_WARNING';
  const isMIKU = tokens.themeStyle === 'MIKU_SOUND';
  const ff = tokens.ffEdition;

  const isCut = isFF && ff.cornerType === 'CUT';
  const cut = isFF ? ff.cardCornerSize : 0;

  if (isCut) {
    const clipPath = `polygon(${cut}px 0%, 100% 0%, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, 0% 100%, 0% ${cut}px)`;
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          background: tokens.cardBackground,
          clipPath,
          backdropFilter: tokens.isWallpaperActive ? 'blur(10px)' : undefined,
          ...style,
        }}
      >
        {/* Outer & Inner FF Cut Borders rendered via SVG */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`ffGrad_${ff.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={ff.outerBorderStart} />
              <stop offset="100%" stopColor={ff.outerBorderEnd} />
            </linearGradient>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="none"
            stroke={`url(#ffGrad_${ff.id})`}
            strokeWidth={ff.outerBorderWidth * 2}
          />
        </svg>
        {/* Diagonal corner stroke lines */}
        <div
          className="pointer-events-none absolute inset-[3px]"
          style={{
            border: ff.innerBorderColor
              ? `${ff.innerBorderWidth}px solid ${hexToRgba(ff.innerBorderColor, 0.55)}`
              : undefined,
            clipPath,
          }}
        />
        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  if (isFF) {
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          background: tokens.cardBackground,
          borderRadius: `${ff.cardCornerSize}px`,
          border: `${ff.outerBorderWidth}px solid ${ff.outerBorderStart}`,
          boxShadow: ff.innerBorderColor
            ? `inset 0 0 0 2px transparent, inset 0 0 0 ${2 + ff.innerBorderWidth}px ${hexToRgba(ff.innerBorderColor, 0.65)}`
            : undefined,
          backdropFilter: tokens.isWallpaperActive ? 'blur(10px)' : undefined,
          ...style,
        }}
      >
        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  if (isMGA) {
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          borderRadius: `${tokens.cardRadiusPx}px`,
          padding: '1.6px',
          background: 'linear-gradient(135deg, #5CE65C 0%, #F7D358 100%)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
          ...style,
        }}
      >
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            borderRadius: `${Math.max(2, tokens.cardRadiusPx - 1.6)}px`,
            background: tokens.cardBackground,
            backdropFilter: tokens.isWallpaperActive ? 'blur(12px)' : undefined,
          }}
        >
          <div className="relative z-10">{children}</div>
        </div>
      </div>
    );
  }

  if (isEVA) {
    const borderColor = evaAlert ? '#E60012' : '#FF7A00';
    const bg = evaAlert
      ? tokens.isWallpaperActive
        ? 'rgba(43,6,9,0.82)'
        : '#2B0609'
      : tokens.cardBackground;
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          background: bg,
          borderRadius: '4px',
          border: `2px solid ${borderColor}`,
          backdropFilter: tokens.isWallpaperActive ? 'blur(8px)' : undefined,
          ...style,
        }}
      >
        <EvaHoneycombOverlay opacity={0.06} className="absolute inset-0" color={borderColor} />
        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  if (isMIKU) {
    const bg = isHero
      ? 'linear-gradient(135deg, #13202A 0%, #0F3438 100%)'
      : tokens.cardBackground;
    const border = isHero ? '2px solid #39C5BB' : `1.5px solid ${tokens.outline}`;
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          background: bg,
          borderRadius: `${tokens.cardRadiusPx}px`,
          border,
          backdropFilter: tokens.isWallpaperActive ? 'blur(10px)' : undefined,
          boxShadow: isHero
            ? '0 8px 24px rgba(15,52,56,0.28)'
            : '0 2px 10px rgba(15,41,44,0.04)',
          ...style,
        }}
      >
        {isHero && <MikuSoundSpectrumCanvas />}
        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // STANDARD
  const standardBg = isHero
    ? 'linear-gradient(135deg, #09726D 0%, #0D9488 100%)'
    : tokens.cardBackground;
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: standardBg,
        borderRadius: `${tokens.cardRadiusPx}px`,
        border: isHero ? (tokens.isWallpaperActive ? `1px solid ${tokens.outline}` : 'none') : `1px solid ${tokens.outline}`,
        backdropFilter: tokens.isWallpaperActive ? 'blur(12px)' : undefined,
        boxShadow: isHero
          ? '0 10px 26px rgba(9,114,109,0.22)'
          : tokens.isDarkTheme
            ? 'none'
            : '0 2px 10px rgba(19,29,27,0.04)',
        ...style,
      }}
    >
      {isHero && (
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
          aria-hidden="true"
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
};

export const MgaStageLightParticlesOverlay: React.FC<{ burstKey: number }> = ({ burstKey }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstKey <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = Array.from({ length: 14 }).map((_, i) => ({
      xBase: w * (0.08 + ((i * 7 + 3) % 14) * 0.062),
      yStart: h * (0.58 + (i % 4) * 0.09),
      rise: h * (0.28 + (i % 3) * 0.08),
      radius: 10 + (i % 4) * 4,
      phase: i * 0.9,
      amp: 14 + (i % 3) * 6,
      color: i % 2 === 0 ? '#5CE65C' : '#F7D358',
      hasStar: i % 3 === 0,
    }));

    const duration = 820;
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      for (const p of particles) {
        const cx = p.xBase + Math.sin(t * Math.PI * 2 + p.phase) * p.amp;
        const cy = p.yStart - t * p.rise;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.radius * 1.8);
        g.addColorStop(0, hexToRgba('#FFFFFF', 0.9 * alpha));
        g.addColorStop(0.35, hexToRgba(p.color, 0.78 * alpha));
        g.addColorStop(1, hexToRgba(p.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, p.radius * 1.8, 0, Math.PI * 2);
        ctx.fill();

        if (p.hasStar) {
          drawFourPointStar(ctx, cx, cy, p.radius * 0.95, '#FFFFFF', alpha * 0.95);
        }
      }

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [burstKey]);

  if (burstKey <= 0) return null;
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
};
