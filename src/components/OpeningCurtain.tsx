import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  getBlenderPreloadProgress,
  onBlenderPreloadProgress,
  preloadBlenderBotanicals,
  type BlenderPreloadState,
} from '../engine/monetFlowers3D';
import { BotanicalLineWatermark, RococoProp } from './RococoOrnaments';

interface OpeningCurtainProps {
  playSignal?: number;
  /** 调试或预览模式下保持定格，等待点击才开启 */
  holdOpen?: boolean;
  /** 对开画扉拉开后触发（用于衔接柔和的迎宾导览卡） */
  onOpened?: () => void;
}

export function OpeningCurtain({ playSignal = 0, holdOpen = false, onOpened }: OpeningCurtainProps) {
  const [visible, setVisible] = useState(true);
  const [minDwellDone, setMinDwellDone] = useState(false);
  const [preload, setPreload] = useState<BlenderPreloadState>(() => getBlenderPreloadProgress());
  const notifiedOpenRef = useRef(false);

  useEffect(() => {
    if (!visible && !notifiedOpenRef.current) {
      notifiedOpenRef.current = true;
      onOpened?.();
    }
  }, [visible, onOpened]);

  useEffect(() => {
    // 先把迎宾海报的 3 张小图（明信片 / 玻璃展柜 / 火漆）提前拉入浏览器缓存并解码，避免进站后三联海报空白等待！
    const warmUrls = [
      '/art/prop-waxseal.webp',
      '/art/prop-bow.webp',
      '/art/prop-butterfly.webp',
      '/art/prop-flora.webp',
      '/art/exhibit-monet.webp',
      '/art/exhibit-noel.webp',
    ];
    warmUrls.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });

    // 让开扉小图先抢跑 200ms 带宽，再启动 3D .glb 预加载，手机弱网下开场火漆扉页秒出不卡顿！
    const glbStartTimer = window.setTimeout(() => {
      preloadBlenderBotanicals();
    }, 200);
    const unsub = onBlenderPreloadProgress((st) => {
      setPreload(st);
    });
    return () => {
      window.clearTimeout(glbStartTimer);
      unsub();
    };
  }, []);

  useEffect(() => {
    setVisible(true);
    setMinDwellDone(false);
    if (holdOpen) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dwellTimer = window.setTimeout(() => setMinDwellDone(true), reduced ? 280 : 950);
    // 安全上限：弱网最多 12.5s 自动推开画扉（首屏 6 款核心模型通常 1~2.5s 即全部就绪）
    const hardCapTimer = window.setTimeout(() => setVisible(false), 12500);
    return () => {
      window.clearTimeout(dwellTimer);
      window.clearTimeout(hardCapTimer);
    };
  }, [playSignal, holdOpen]);

  // 当首屏 6 款核心 Blender 3D 花材与花器预加载就绪 + 最短氛围停留完成后，预留 360ms 让 WebGL 首帧着色器编译完成再轻启画扉！
  useEffect(() => {
    if (holdOpen || !visible) return;
    if (preload.ready && minDwellDone) {
      const openTimer = window.setTimeout(() => setVisible(false), 360);
      return () => window.clearTimeout(openTimer);
    }
  }, [holdOpen, visible, preload.ready, minDwellDone]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`curtain-${playSignal}`}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.48, delay: 0.12, ease: [0.22, 1, 0.36, 1] } }}
          onClick={() => {
            if (preload.ready || minDwellDone) setVisible(false);
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center cursor-pointer overflow-hidden select-none"
          role="dialog"
          aria-label="纸花匣莫奈对开扉页"
        >
          {/* 左扉：纯 CSS 莫奈吉维尼雾蓝硫酸棉纸对开门（0 字节零等图，秒开零延迟） */}
          <motion.div
            initial={{ x: 0 }}
            exit={{ x: '-100%', transition: { duration: 0.56, ease: [0.22, 1, 0.36, 1] } }}
            className="absolute inset-y-0 left-0 w-1/2 overflow-hidden border-r border-[#65968D]/38"
            style={{
              willChange: 'transform',
              transform: 'translateZ(0)',
              background:
                'radial-gradient(circle at 82% 38%, rgba(255,253,246,0.78) 0%, rgba(210,234,227,0.45) 42%, transparent 72%), linear-gradient(115deg, #E8F4F0 0%, #C2E0D8 55%, #9BC4BA 100%)',
            }}
          >
            <BotanicalLineWatermark className="absolute -left-10 bottom-6 w-96 h-96 text-white/45" />
            {/* 左侧门框细双线 */}
            <div className="absolute inset-5 right-3 border border-white/60 pointer-events-none" />
            <div className="absolute inset-7 right-5 border border-[#5E8E85]/25 pointer-events-none" />
            {/* 门缝垂直蕾丝细边 */}
            <div
              className="absolute inset-y-0 right-0 w-3 opacity-85 pointer-events-none"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='22' viewBox='0 0 11 22'%3E%3Cpath d='M11 0 C4.5 0 1 4.8 1 11 C1 17.2 4.5 22 11 22 Z' fill='%23fbfaf7' fill-opacity='0.94' stroke='%236b9d92' stroke-opacity='0.4' stroke-width='0.8'/%3E%3Ccircle cx='6.5' cy='11' r='1.5' fill='%237eada2' fill-opacity='0.4'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'repeat-y',
              }}
            />
          </motion.div>

          {/* 右扉：纯 CSS 莫奈吉维尼雾蓝硫酸棉纸对开门（0 字节零等图，秒开零延迟） */}
          <motion.div
            initial={{ x: 0 }}
            exit={{ x: '100%', transition: { duration: 0.56, ease: [0.22, 1, 0.36, 1] } }}
            className="absolute inset-y-0 right-0 w-1/2 overflow-hidden border-l border-[#65968D]/38"
            style={{
              willChange: 'transform',
              transform: 'translateZ(0)',
              background:
                'radial-gradient(circle at 18% 38%, rgba(255,253,246,0.78) 0%, rgba(210,234,227,0.45) 42%, transparent 72%), linear-gradient(245deg, #E8F4F0 0%, #C2E0D8 55%, #9BC4BA 100%)',
            }}
          >
            <BotanicalLineWatermark className="absolute -right-8 top-6 w-96 h-96 text-white/45 rotate-180" />
            <div className="absolute inset-5 left-3 border border-white/60 pointer-events-none" />
            <div className="absolute inset-7 left-5 border border-[#5E8E85]/25 pointer-events-none" />
            {/* 门缝垂直蕾丝细边 */}
            <div
              className="absolute inset-y-0 left-0 w-3 opacity-85 pointer-events-none"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='22' viewBox='0 0 11 22'%3E%3Cpath d='M0 0 C6.5 0 10 4.8 10 11 C10 17.2 6.5 22 0 22 Z' fill='%23fbfaf7' fill-opacity='0.94' stroke='%236b9d92' stroke-opacity='0.4' stroke-width='0.8'/%3E%3Ccircle cx='4.5' cy='11' r='1.5' fill='%237eada2' fill-opacity='0.4'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'repeat-y',
              }}
            />
          </motion.div>

          {/* 中央洛可可珍珠椭圆徽章 + 丝带蝴蝶结 + 莫奈睡莲花簇 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.07, y: -12, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 flex flex-col items-center text-center px-6"
          >
            {/* 悬垂椭圆法式棉纸徽章 */}
            <div className="relative">
              {/* 顶部珍珠雾蓝丝带蝴蝶结（高挂于椭圆冠顶，飘带轻垂而不压住字） */}
              <RococoProp
                name="bow"
                priority
                className="absolute -top-[72px] sm:-top-[82px] left-1/2 -translate-x-1/2 w-24 sm:w-28 z-30"
              />

              {/* 左下莫奈睡莲与玫瑰花簇（360 窄屏略缩小外移，绝不压住文字） */}
              <RococoProp
                name="flora"
                priority
                className="absolute -bottom-11 -left-7 min-[420px]:-bottom-9 min-[420px]:-left-10 sm:-left-14 w-20 min-[420px]:w-28 sm:w-32 z-30 -rotate-12"
              />

              {/* 右上停落的雾蓝水彩蝶 */}
              <RococoProp
                name="butterfly"
                priority
                className="absolute -top-4 -right-8 sm:-right-12 w-16 sm:w-18 z-30 rotate-12"
              />

              {/* 椭圆棉纸铭牌主体（轻量双层投影，避免 5 层超大 inset+spread 阴影拖慢合成） */}
              <div
                className="relative w-[min(320px,calc(100vw-32px))] sm:w-[420px] px-6 sm:px-12 pt-14 sm:pt-16 pb-10 sm:pb-12 rounded-[999px] bg-[#FAF9F5]/96 border border-[#65978E]/45 flex flex-col items-center"
                style={{
                  boxShadow:
                    'inset 0 0 0 6px rgba(250,249,245,0.96), inset 0 0 0 7.5px rgba(104,154,144,0.44), 0 18px 36px -14px rgba(24,60,56,0.24)',
                }}
              >
                <div className="font-editorial text-[10px] sm:text-[11px] tracking-[0.28em] text-[#5A847D] uppercase">
                  Giverny · Atelier de Pliage
                </div>

                <div className="font-script text-[54px] sm:text-[68px] text-[#1E3C39] leading-[0.9] mt-2">
                  Papier Flora
                </div>

                <div className="flex items-center gap-3 mt-2.5">
                  <span className="w-7 h-px bg-[#76A69C]/60" />
                  <span className="font-serif text-lg sm:text-xl font-semibold text-[#1D3A37] tracking-[0.32em] pl-[0.32em]">
                    纸花匣
                  </span>
                  <span className="w-7 h-px bg-[#76A69C]/60" />
                </div>

                <p className="text-xs text-[#2D5851] font-serif font-medium leading-relaxed mt-3.5 max-w-[290px]">
                  欢迎来到纸花匣 · 永不凋谢的 3D 环保纸艺花礼工坊
                </p>
                <p className="text-[11px] text-[#567E77] mt-1">
                  AI 定制花束 · 双面明信片 · 玻璃展柜 · 火漆赠礼
                </p>

                {/* 真实 3D 模型加载进度条（等花材与花匣同时装配好再一次性丝滑开扉，杜绝“花先出、桶后出”！） */}
                <div className="mt-5 w-full max-w-[232px] space-y-2">
                  <div className="h-1.5 w-full rounded-full bg-[#DCECE7] overflow-hidden border border-[#65978E]/22">
                    <div
                      className="h-full rounded-full transition-all duration-300 ease-out"
                      style={{
                        width: `${Math.max(8, preload.percent)}%`,
                        background: 'linear-gradient(90deg, #4F8C82 0%, #C9A863 100%)',
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2 text-[11px] text-[#4E766F] font-serif">
                    <img
                      src="/art/prop-waxseal.webp"
                      width={126}
                      height={125}
                      alt=""
                      loading="eager"
                      decoding="sync"
                      fetchPriority="high"
                      className="w-5 h-5 cutout-prop-soft"
                    />
                    <span className="tabular-nums">
                      {preload.ready
                        ? '3D 花材与花匣已就绪 · 正在轻启画扉'
                        : `正在雕琢 3D 花材与高定花匣 · ${preload.loaded}/${preload.total}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
