import { AnimatePresence, motion } from 'motion/react';
import { Compass, Leaf, X } from 'lucide-react';
import { RococoProp } from './RococoOrnaments';

interface WelcomeGuideCardProps {
  open: boolean;
  allowSkip?: boolean;
  onStartTour: () => void;
  onClose?: () => void;
}

/** 首次入馆法式画展海报级迎宾卡（首次须进入 9 步新手教程；完成后若误触重开可随时关闭跳过） */
export function WelcomeGuideCard({
  open,
  allowSkip = false,
  onStartTour,
  onClose,
}: WelcomeGuideCardProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={allowSkip ? onClose : undefined}
          className="fixed inset-0 z-[85] flex items-center justify-center p-2.5 sm:p-5 bg-[#15312F]/60 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="欢迎来到纸花匣"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[560px] scrapbook-canvas-board rounded-2xl p-2 sm:p-2.5 overflow-visible my-auto"
          >
            {allowSkip && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭迎宾导览"
                className="absolute top-4 right-4 z-40 w-7 h-7 rounded-full bg-white/92 hover:bg-white border border-[#5E8E85]/35 text-[#2D5851] flex items-center justify-center shadow-xs cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <RococoProp
              name="bow"
              soft
              className="hidden sm:block absolute -top-7 left-1/2 -translate-x-1/2 w-14 z-30"
            />
            <RococoProp
              name="butterfly"
              soft
              className="hidden sm:block absolute -top-4 -right-4 w-12 z-30 rotate-12"
            />

            <div className="monet-cotton-slip rounded-xl overflow-hidden max-h-[90vh] overflow-y-auto">
              <div className="lace-border-top" />

              {/* 顶部：法式美术馆展览海报三联画（纯 CSS 水彩晕染零等背景图，三张展示图已在开扉期预解码秒出！） */}
              <div
                className="relative px-4 sm:px-6 pt-5 pb-5 overflow-hidden border-b border-[#5E8E85]/22"
                style={{
                  background:
                    'radial-gradient(circle at 50% 28%, rgba(255,253,246,0.95) 0%, rgba(220,240,234,0.72) 55%, rgba(188,220,211,0.58) 100%)',
                }}
              >
                {/* 极细烫金画框内线 */}
                <div className="pointer-events-none absolute inset-2.5 rounded-lg border border-[#C9A45A]/32" />

                <div className="relative z-10 text-center space-y-0.5">
                  <div className="font-editorial text-[10px] tracking-[0.28em] uppercase text-[#5A837C]">
                    Exposition Florale · Giverny Atelier
                  </div>
                  <div className="flex items-baseline justify-center gap-2.5">
                    <span className="font-script text-4xl sm:text-[42px] text-[#1D3B38] leading-none">
                      Papier Flora
                    </span>
                    <span className="font-serif text-base sm:text-lg font-semibold text-[#2B5851] tracking-[0.2em]">
                      纸花匣
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs font-serif text-[#426C65] pt-0.5">
                    欢迎来到一座永不凋谢的 3D 环保数字花礼工坊
                  </p>
                </div>

                {/* 三联高定成品实景展陈：波浪双面明信片 × 永恒玻璃展柜 × 火漆立体信封 */}
                <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 sm:gap-3 items-end">
                  {/* 左：双面波浪花边明信片预览 */}
                  <div className="flex flex-col items-center -rotate-2 transition-transform hover:rotate-0">
                    <div className="w-full aspect-[4/3] rounded-lg bg-[#FDFBF6] border-2 border-dashed border-[#CBB38A]/75 p-1.5 shadow-[0_10px_22px_-10px_rgba(24,58,54,0.28)] relative overflow-hidden flex items-center justify-center">
                      <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#C97B8C]/75 border border-[#F7E3B5]" />
                      <img
                        src="/art/exhibit-monet.webp"
                        width={460}
                        height={345}
                        loading="eager"
                        decoding="sync"
                        fetchPriority="high"
                        alt="莫奈双面花边明信片"
                        className="w-full h-full object-contain"
                      />
                      <span className="absolute bottom-1 inset-x-1 text-center font-script text-[11px] text-[#35635C] leading-none">
                        Nymphéas
                      </span>
                    </div>
                    <span className="mt-1.5 text-[10px] font-serif font-semibold text-[#234C46]">
                      双面花边明信片
                    </span>
                    <span className="text-[9px] text-[#5B817A]">1680×1120 印刷级</span>
                  </div>

                  {/* 中：永恒花房玻璃展罩（圣诞红金 3D 花礼） */}
                  <div className="flex flex-col items-center z-10 -translate-y-1.5">
                    <div
                      className="w-full aspect-[4/4.3] rounded-t-[999px] rounded-b-lg border border-white/90 p-1.5 shadow-[0_16px_30px_-12px_rgba(68,26,38,0.34)] relative overflow-hidden flex items-center justify-center"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 42%, rgba(255,247,232,0.94) 0%, rgba(226,184,174,0.42) 64%, rgba(126,38,58,0.32) 100%)',
                      }}
                    >
                      <div className="absolute top-2 left-2.5 w-2 h-12 rounded-full bg-white/60 blur-[1.5px] -rotate-12 pointer-events-none" />
                      <img
                        src="/art/exhibit-noel.webp"
                        width={460}
                        height={494}
                        loading="eager"
                        decoding="sync"
                        fetchPriority="high"
                        alt="永恒花房玻璃展柜"
                        className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(40,18,24,0.18)]"
                      />
                      <span className="absolute bottom-1 px-1.5 py-0.5 rounded-full bg-[#1E3D3A]/82 text-[#FBF3E0] text-[8px] font-editorial tracking-wider">
                        NO.PF-2026
                      </span>
                    </div>
                    <span className="mt-1.5 text-[10px] font-serif font-semibold text-[#1D3A37]">
                      永恒花房玻璃展柜
                    </span>
                    <span className="text-[9px] text-[#4C7A6B]">零碳收藏 · 公共花廊</span>
                  </div>

                  {/* 右：独立可拆开的火漆立体信封 */}
                  <div className="flex flex-col items-center rotate-2 transition-transform hover:rotate-0">
                    <div className="w-full aspect-[4/3] rounded-lg bg-gradient-to-b from-[#FFFFFF] to-[#EFF5F3] border border-[#72A399]/45 shadow-[0_10px_22px_-10px_rgba(24,58,54,0.28)] relative overflow-hidden flex items-center justify-center">
                      <svg
                        viewBox="0 0 120 90"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        preserveAspectRatio="none"
                      >
                        <polyline
                          points="0,0 60,48 120,0"
                          fill="none"
                          stroke="#7BA9A0"
                          strokeOpacity="0.45"
                          strokeWidth="1.2"
                          strokeDasharray="3 3"
                        />
                        <line x1="0" y1="90" x2="48" y2="48" stroke="#7BA9A0" strokeOpacity="0.3" strokeWidth="1" />
                        <line x1="120" y1="90" x2="72" y2="48" stroke="#7BA9A0" strokeOpacity="0.3" strokeWidth="1" />
                      </svg>
                      <img
                        src="/art/prop-waxseal.webp"
                        width={126}
                        height={125}
                        loading="eager"
                        decoding="sync"
                        fetchPriority="high"
                        alt="火漆立体信封"
                        className="relative z-10 w-9 h-9 sm:w-10 sm:h-10 object-contain cutout-prop-soft mt-1"
                      />
                      <span className="absolute bottom-1 left-1.5 font-serif text-[8px] text-[#4E766F]">
                        Pour · 致挚友
                      </span>
                    </div>
                    <span className="mt-1.5 text-[10px] font-serif font-semibold text-[#234C46]">
                      火漆立体花信
                    </span>
                    <span className="text-[9px] text-[#5B817A]">好友亲手撕漆收花</span>
                  </div>
                </div>
              </div>

              {/* 下半区：克制高级的价值对比与唯一新手教程入口 */}
              <div className="px-4 sm:px-6 pt-4 pb-5 space-y-3.5 bg-[#FAF8F3]">
                <div className="rounded-xl bg-white/90 border border-[#C9A45A]/38 px-3.5 py-3 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-serif font-semibold text-[#1D3A37]">
                      <Leaf className="w-3.5 h-3.5 text-[#3B7C68] shrink-0" />
                      <span>为什么定制一匣永恒数字花礼？</span>
                    </div>
                    <p className="text-[11px] text-[#4B746D] leading-relaxed">
                      线下鲜花平均 <span className="font-semibold text-[#7A3547]">¥298</span> 且 7 天凋谢、产生约 3.2kg 冷链碳排；这里<strong className="text-[#1D3A37]">全程免费创作与试拆预览</strong>，满意后仅需 <strong className="text-[#285C54]">¥0.99</strong> 永久封存，一次带走以上全部成品与花市省钱清单。
                    </p>
                  </div>
                  <div className="shrink-0 text-right pl-2 border-l border-[#5E8E85]/18">
                    <div className="text-[10px] text-[#7D9B95] line-through tabular-nums">¥298 真花</div>
                    <div className="font-serif text-xl sm:text-2xl font-bold text-[#2D5F58] leading-tight tabular-nums">
                      ¥0.99
                    </div>
                    <div className="text-[9px] text-[#8E6A29] font-serif">永久封存全套</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={onStartTour}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#356D65] hover:bg-[#27554E] text-white text-xs sm:text-[13px] font-serif font-medium shadow-sm cursor-pointer transition-colors"
                  >
                    <Compass className="w-4 h-4 text-[#F4D99B]" />
                    <span>开始新手教程 · 认识全部功能（9 步）→</span>
                  </button>
                  <p className="text-center text-[10px] text-[#668B85] font-serif">
                    {allowSkip
                      ? '你已完成过新手教程，可直接点右上角关闭或重新温习一遍'
                      : '走完 20 秒完整教程，即可免费自由创作你的第一匣花礼'}
                  </p>
                  {allowSkip && onClose && (
                    <div className="text-center pt-0.5">
                      <button
                        type="button"
                        onClick={onClose}
                        className="text-[11px] font-serif text-[#567E77] hover:text-[#1D3A37] underline underline-offset-4 cursor-pointer"
                      >
                        跳过，返回展台
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="lace-border-bottom" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
