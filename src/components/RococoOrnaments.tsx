import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { AtmosphereMode } from '../types';

export type RococoPropName =
  | 'bow'
  | 'scissors'
  | 'butterfly'
  | 'watch'
  | 'flora'
  | 'pen'
  | 'waxseal';

const PROP_SRC: Record<RococoPropName, string> = {
  bow: '/art/prop-bow.webp',
  scissors: '/art/prop-scissors.webp',
  butterfly: '/art/prop-butterfly.webp',
  watch: '/art/prop-watch.webp',
  flora: '/art/prop-flora.webp',
  pen: '/art/prop-pen.webp',
  waxseal: '/art/prop-waxseal.webp',
};

const PROP_DIM: Record<RococoPropName, { width: number; height: number }> = {
  bow: { width: 292, height: 409 },
  scissors: { width: 321, height: 375 },
  butterfly: { width: 295, height: 236 },
  watch: { width: 280, height: 413 },
  flora: { width: 357, height: 432 },
  pen: { width: 227, height: 426 },
  waxseal: { width: 126, height: 125 },
};

/** 真实水彩破框物件贴纸（自带雾蓝柔影，WebP 轻量化 + 解码就绪后丝滑淡入，杜绝逐行卡顿加载） */
export function RococoProp({
  name,
  className = '',
  style,
  soft = false,
  priority = false,
}: {
  name: RococoPropName;
  className?: string;
  style?: CSSProperties;
  soft?: boolean;
  priority?: boolean;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [name]);

  const dim = PROP_DIM[name];

  return (
    <img
      ref={imgRef}
      src={PROP_SRC[name]}
      width={dim.width}
      height={dim.height}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onLoad={() => setLoaded(true)}
      className={`${soft ? 'cutout-prop-soft' : 'cutout-prop'} transition-opacity duration-300 ease-out ${
        loaded ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      style={style}
    />
  );
}

/** 法式复古银质回形针（别在微倾棉纸便签顶边） */
export function PaperclipPin({ className = 'w-5 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 44"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <path
        d="M8.5 14V31C8.5 35.4 12 39 16.2 39C20.4 39 22 35.4 22 31V11C22 5.4 17.7 2 12.5 2C7.3 2 3.5 5.8 3.5 11.2V28.5"
        stroke="#5E8F84"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M9.2 14V30.5C9.2 34.4 12.1 37.5 15.8 37.5C19.2 37.5 20.6 34.4 20.6 30.8V11.2C20.6 6.4 16.9 3.4 12.5 3.4C8.2 3.4 4.9 6.6 4.9 11.4V28"
        stroke="#E4F2EE"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 洛可可白描植物暗纹（铺在雾蓝手账画板底层） */
export function BotanicalLineWatermark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 420"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
        <path d="M90 390 C125 310, 175 245, 260 150 C295 110, 330 78, 368 48" />
        <path d="M168 258 C126 244, 92 222, 72 192 C110 198, 146 218, 168 258 Z" />
        <path d="M196 224 C236 228, 278 214, 308 188 C272 184, 230 196, 196 224 Z" />
        <path d="M236 176 C204 146, 184 106, 178 68 C208 92, 228 130, 236 176 Z" />
        <path d="M284 126 C322 126, 358 112, 384 86 C348 86, 314 98, 284 126 Z" />
        <circle cx="292" cy="272" r="34" strokeDasharray="3 5" opacity="0.6" />
        <path d="M292 238 C306 254, 306 290, 292 306 C278 290, 278 254, 292 238 Z" opacity="0.7" />
        <path d="M258 272 C274 258, 310 258, 326 272 C310 286, 274 286, 258 272 Z" opacity="0.7" />
      </g>
    </svg>
  );
}

const PETAL_SPECS = [
  { left: '12%', dur: '17s', delay: '-2s', dx: '-80px', rot: '210deg', size: 13, op: 0.48 },
  { left: '26%', dur: '21s', delay: '-9s', dx: '70px', rot: '-190deg', size: 10, op: 0.36 },
  { left: '42%', dur: '19s', delay: '-5s', dx: '-95px', rot: '260deg', size: 14, op: 0.42 },
  { left: '58%', dur: '23s', delay: '-14s', dx: '-60px', rot: '180deg', size: 11, op: 0.5 },
  { left: '69%', dur: '16s', delay: '-4s', dx: '-120px', rot: '310deg', size: 15, op: 0.44 },
  { left: '78%', dur: '20s', delay: '-11s', dx: '-75px', rot: '-230deg', size: 12, op: 0.38 },
  { left: '88%', dur: '18s', delay: '-7s', dx: '-110px', rot: '250deg', size: 14, op: 0.46 },
  { left: '94%', dur: '22s', delay: '-16s', dx: '-90px', rot: '-200deg', size: 10, op: 0.34 },
  { left: '50%', dur: '25s', delay: '-19s', dx: '55px', rot: '160deg', size: 9, op: 0.32 },
];

const CHRISTMAS_SNOW_SPECS = [
  { left: '3%', dur: '11s', delay: '-1s', dx: '-36px', rot: '180deg', size: 12, op: 0.82, kind: 'flake' },
  { left: '8%', dur: '16s', delay: '-7s', dx: '42px', rot: '-160deg', size: 7, op: 0.65, kind: 'dot' },
  { left: '13%', dur: '13s', delay: '-4s', dx: '-48px', rot: '220deg', size: 15, op: 0.78, kind: 'star' },
  { left: '18%', dur: '18s', delay: '-11s', dx: '34px', rot: '-140deg', size: 8, op: 0.58, kind: 'dot' },
  { left: '22%', dur: '10s', delay: '-3s', dx: '-52px', rot: '240deg', size: 13, op: 0.84, kind: 'flake' },
  { left: '27%', dur: '15s', delay: '-9s', dx: '48px', rot: '-190deg', size: 6, op: 0.62, kind: 'dot' },
  { left: '31%', dur: '12s', delay: '-6s', dx: '-30px', rot: '200deg', size: 14, op: 0.76, kind: 'flake' },
  { left: '36%', dur: '19s', delay: '-14s', dx: '26px', rot: '150deg', size: 9, op: 0.66, kind: 'star' },
  { left: '40%', dur: '11.5s', delay: '-2s', dx: '-44px', rot: '-210deg', size: 11, op: 0.8, kind: 'dot' },
  { left: '45%', dur: '14.5s', delay: '-8s', dx: '38px', rot: '175deg', size: 16, op: 0.74, kind: 'flake' },
  { left: '49%', dur: '9.5s', delay: '-5s', dx: '-58px', rot: '-240deg', size: 7, op: 0.68, kind: 'dot' },
  { left: '53%', dur: '16.5s', delay: '-12s', dx: '44px', rot: '195deg', size: 13, op: 0.8, kind: 'star' },
  { left: '57%', dur: '12.5s', delay: '-3.5s', dx: '-34px', rot: '-185deg', size: 10, op: 0.72, kind: 'flake' },
  { left: '61%', dur: '17.5s', delay: '-10s', dx: '52px', rot: '165deg', size: 6, op: 0.6, kind: 'dot' },
  { left: '65%', dur: '10.5s', delay: '-1.5s', dx: '-46px', rot: '230deg', size: 15, op: 0.85, kind: 'flake' },
  { left: '69%', dur: '14s', delay: '-6.5s', dx: '36px', rot: '-170deg', size: 8, op: 0.68, kind: 'dot' },
  { left: '73%', dur: '12s', delay: '-9.5s', dx: '-54px', rot: '215deg', size: 12, op: 0.78, kind: 'star' },
  { left: '77%', dur: '18.5s', delay: '-13s', dx: '30px', rot: '-155deg', size: 9, op: 0.64, kind: 'dot' },
  { left: '81%', dur: '11s', delay: '-4.5s', dx: '-40px', rot: '205deg', size: 14, op: 0.82, kind: 'flake' },
  { left: '85%', dur: '15.5s', delay: '-8.5s', dx: '46px', rot: '-195deg', size: 7, op: 0.66, kind: 'dot' },
  { left: '89%', dur: '10s', delay: '-2.5s', dx: '-50px', rot: '250deg', size: 13, op: 0.84, kind: 'flake' },
  { left: '93%', dur: '16s', delay: '-11.5s', dx: '32px', rot: '-175deg', size: 10, op: 0.72, kind: 'star' },
  { left: '96%', dur: '13.5s', delay: '-5.5s', dx: '-38px', rot: '190deg', size: 7, op: 0.64, kind: 'dot' },
  { left: '15%', dur: '20s', delay: '-15s', dx: '28px', rot: '140deg', size: 6, op: 0.54, kind: 'dot' },
  { left: '34%', dur: '13.5s', delay: '-10.5s', dx: '-42px', rot: '-200deg', size: 8, op: 0.7, kind: 'dot' },
  { left: '47%', dur: '18s', delay: '-16s', dx: '40px', rot: '165deg', size: 11, op: 0.74, kind: 'flake' },
  { left: '63%', dur: '11.5s', delay: '-7.5s', dx: '-32px', rot: '-215deg', size: 9, op: 0.76, kind: 'dot' },
  { left: '79%', dur: '14.5s', delay: '-12.5s', dx: '36px', rot: '185deg', size: 12, op: 0.78, kind: 'flake' },
] as const;

const PETAL_COLORS: Record<AtmosphereMode, string[]> = {
  morning: ['#f7d6df', '#e2f2ec', '#fdf7e3', '#f4c5d2'],
  golden: ['#fce6d2', '#f7ccd8', '#e2eee6', '#fff2d6'],
  dusk: ['#f4d2dc', '#c6ece4', '#f7e5c2', '#daf2eb'],
  christmas: ['#ffffff', '#fff8e6', '#f7dfb0', '#f6f9ff'],
};

/** 莫奈花园飘浮水彩花瓣 / 巴黎圣诞冬夜浪漫飘雪层（28 枚多层雪晶与暖金星芒） */
export function MonetPetalsLayer({ atmosphere }: { atmosphere: AtmosphereMode }) {
  const colors = PETAL_COLORS[atmosphere];
  const isChristmas = atmosphere === 'christmas';
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-[6]"
      aria-hidden="true"
    >
      {isChristmas
        ? CHRISTMAS_SNOW_SPECS.slice(0, 12).map((p, idx) => (
            <span
              key={`snow-${idx}`}
              className={`monet-petal absolute -top-6 ${idx >= 8 ? 'hidden sm:block' : 'block'}`}
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  '--drift-dur': p.dur,
                  '--drift-delay': p.delay,
                  '--drift-x': p.dx,
                  '--drift-rot': p.rot,
                  '--petal-opacity': String(p.op),
                } as CSSProperties
              }
            >
              <svg viewBox="0 0 24 24" className="w-full h-full">
                {p.kind === 'flake' ? (
                  <g
                    stroke={colors[idx % colors.length]}
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    opacity="0.95"
                  >
                    <line x1="12" y1="2.5" x2="12" y2="21.5" />
                    <line x1="3.8" y1="7.2" x2="20.2" y2="16.8" />
                    <line x1="20.2" y1="7.2" x2="3.8" y2="16.8" />
                    <circle cx="12" cy="12" r="2.2" fill={colors[idx % colors.length]} stroke="none" />
                  </g>
                ) : p.kind === 'star' ? (
                  <path
                    d="M12 2 L13.8 9.2 L21 12 L13.8 14.8 L12 22 L10.2 14.8 L3 12 L10.2 9.2 Z"
                    fill={colors[idx % colors.length]}
                    fillOpacity="0.92"
                  />
                ) : (
                  <circle
                    cx="12"
                    cy="12"
                    r="6.2"
                    fill={colors[idx % colors.length]}
                    fillOpacity="0.88"
                  />
                )}
              </svg>
            </span>
          ))
        : PETAL_SPECS.slice(0, 8).map((p, idx) => (
            <span
              key={`petal-${idx}`}
              className="monet-petal absolute -top-6 block"
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${Math.round(p.size * 0.72)}px`,
                  '--drift-dur': p.dur,
                  '--drift-delay': p.delay,
                  '--drift-x': p.dx,
                  '--drift-rot': p.rot,
                  '--petal-opacity': String(p.op),
                } as CSSProperties
              }
            >
              <svg viewBox="0 0 24 18" className="w-full h-full">
                <path
                  d="M2 10 C5 2, 16 0, 22 7 C19 15, 9 18, 2 10 Z"
                  fill={colors[idx % colors.length]}
                  fillOpacity="0.88"
                />
              </svg>
            </span>
          ))}
    </div>
  );
}
