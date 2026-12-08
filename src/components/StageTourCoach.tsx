import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';

export type TourTargetId =
  | 'stage'
  | 'ai'
  | 'coffret'
  | 'flora'
  | 'solo'
  | 'postcard'
  | 'shop'
  | 'gift'
  | 'gallery';

interface TourStepDef {
  id: TourTargetId;
  badge: string;
  title: string;
  body: string;
}

const TOUR_STEPS: TourStepDef[] = [
  {
    id: 'stage',
    badge: '新手教程 1 / 9',
    title: '全屏 3D 展台 · 旋转缩放与换器型',
    body: '点击此按钮随时回到全屏 3D 展台。电脑左键旋转、按住 Shift/空格+左键（或滚轮中键）上下平移、滚轮放大；手机单指旋转、双指缩放并上下拖动，顶部还能一键切「铭牌」特写与圣诞飘雪。',
  },
  {
    id: 'ai',
    badge: '新手教程 2 / 9',
    title: 'AI 花艺师 · 一句话免费配花',
    body: '点击魔棒图标打开 AI 配花：输入送礼对象、预算或氛围（如“送闺蜜的圣诞红金花束”），免费自动配好整束 3D 花礼并核算花市参考价。',
  },
  {
    id: 'coffret',
    badge: '新手教程 3 / 9',
    title: '盒匣工坊 · 纸色、丝带与器型定制',
    body: '点击立方体图标打开盒匣抽屉：自由挑选 4 款立体花器、微调长宽高尺寸、切换莫奈青碧 / 圣诞红金条纹纸材与多款丝带，也能一键套用馆藏样匣。',
  },
  {
    id: 'flora',
    badge: '新手教程 4 / 9',
    title: '亲手插花 · 27 种 3D 植物图鉴',
    body: '点击花朵图标进入插花工坊：在 27 种 3D 花材中自由增删枝数与调整构图，还能一键在「带叶自然原枝」与「纯花无叶」风格之间切换。',
  },
  {
    id: 'solo',
    badge: '新手教程 5 / 9',
    title: '单花 3D 鉴赏室 · 细看每一枝花',
    body: '点击眼睛图标可将任意一枝花单独放上 360° 标本转台，近距离端详立体花瓣、莫奈油画笔触与带叶/净茎两种花艺形态。',
  },
  {
    id: 'postcard',
    badge: '新手教程 6 / 9',
    title: '双面纪念明信片与花市省钱清单',
    body: '点击明信片图标可免费翻转预览莫奈晨雾 / 圣诞红金 / 奶杏暖阳三款双面波浪花边明信片，另附线下花市防被坑买花单（立省 ¥150+）与附赠折盒图纸。',
  },
  {
    id: 'shop',
    badge: '新手教程 7 / 9',
    title: '花礼权益与 ¥0.99 永久封存说明',
    body: '点击购物袋图标可随时查看完整交付权益与价目：全程创作与预览全免费，满意后仅需 ¥0.99 一次封存，即可永久带走无水印双面明信片、可寄出火漆信封与馆藏编号证书。',
  },
  {
    id: 'gift',
    badge: '新手教程 8 / 9',
    title: '独立可拆开的火漆立体信封 · 远程赠礼',
    body: '与明信片分开！点击礼物图标即可现场写上收信人称呼、署名与寄语，免费无限次亲手试拆预览；封存后一键复制链接，好友点开即可亲手撕开火漆印看 3D 花束绽放。',
  },
  {
    id: 'gallery',
    badge: '新手教程 9 / 9',
    title: '永恒花房 · 私人展柜、公共花廊与实况',
    body: '真花 7 天凋谢，这里的花永不枯萎！点击展柜图标可零碳收藏进玻璃展柜、展出到莫奈公共花廊收获点赞与留言，或搬同款上台二创（下方还能查看商业实况与重播扉页）。',
  },
];

interface StageTourCoachProps {
  open: boolean;
  step: number;
  allowSkip?: boolean;
  onStepChange: (step: number) => void;
  onSkip?: () => void;
  onComplete: () => void;
}

/** 完整 9 步场景内聚光灯新手教程（首次必须走完；走过一遍后误触重开允许随时跳过） */
export function StageTourCoach({
  open,
  step,
  allowSkip = false,
  onStepChange,
  onSkip,
  onComplete,
}: StageTourCoachProps) {
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [dockTop, setDockTop] = useState<number | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardH, setCardH] = useState(172);
  const current = TOUR_STEPS[Math.max(0, Math.min(TOUR_STEPS.length - 1, step))];

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(`[data-tour="${current.id}"]`)
      );
      const visible = nodes.find((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < window.innerHeight;
      });
      if (visible) {
        const r = visible.getBoundingClientRect();
        setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
        const dockEl = visible.closest('.rococo-lace-bar') as HTMLElement | null;
        setDockTop(dockEl ? dockEl.getBoundingClientRect().top : null);
      } else {
        setRect(null);
        setDockTop(null);
      }
    };
    measure();
    const t = window.setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, [open, current.id]);

  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const measured = Math.ceil(cardRef.current.getBoundingClientRect().height);
    if (measured > 40 && Math.abs(measured - cardH) > 2) {
      setCardH(measured);
    }
  }, [open, step, viewport.w, viewport.h, cardH]);

  if (!open) return null;

  const vw = viewport.w;
  const vh = viewport.h;
  const isMobile = vw < 640;
  const cardW = isMobile ? Math.min(284, vw - 24) : Math.min(356, vw - 28);
  const pad = isMobile ? 5 : 7;
  const safeGap = isMobile ? 14 : 18;

  let cardLeft = (vw - cardW) / 2;
  let cardTop = Math.max(76, (vh - cardH) * 0.42);

  if (rect) {
    if (rect.left < 105 && vw >= 768) {
      // PC 左侧竖栏按钮 -> 气泡稳稳停靠在左侧图标正右方，顺着竖栏一路平滑滑落！
      cardLeft = rect.left + rect.width + 22;
      cardTop = Math.max(18, Math.min(vh - cardH - 18, rect.top + rect.height / 2 - cardH / 2));
    } else {
      const centerX = rect.left + rect.width / 2;
      cardLeft = Math.max(12, Math.min(vw - cardW - 12, centerX - cardW / 2));
      const spotTop = rect.top - pad;
      const spotBottom = rect.top + rect.height + pad;
      // 若目标位于底部操作栏内，移动端优先避开整条底栏，绝不遮挡按钮或折展滑块
      const effectiveTopAnchor =
        isMobile && dockTop !== null && rect.top > vh * 0.55
          ? Math.min(spotTop, dockTop - 4)
          : spotTop;
      const spaceAbove = effectiveTopAnchor - 12;
      const spaceBelow = vh - spotBottom - 12;

      if (rect.top > vh * 0.48 && spaceAbove >= cardH + safeGap) {
        cardTop = Math.max(12, effectiveTopAnchor - safeGap - cardH);
      } else if (spaceBelow >= cardH + safeGap) {
        cardTop = Math.min(vh - cardH - 12, spotBottom + safeGap);
      } else if (spaceAbove >= spaceBelow) {
        cardTop = Math.max(12, effectiveTopAnchor - safeGap - cardH);
      } else {
        cardTop = Math.min(vh - cardH - 12, spotBottom + safeGap);
      }
    }
  }

  const isFirst = step <= 0;
  const isLast = step >= TOUR_STEPS.length - 1;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[92] pointer-events-auto"
        role="dialog"
        aria-modal="true"
        aria-label="纸花匣完整新手教程"
      >
        {/* 聚光灯柔和遮罩层（首次必须走完；已过一遍后再误触点空白即可跳过） */}
        {rect ? (
          <motion.div
            key={`spot-${current.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={allowSkip ? onSkip : undefined}
            className="fixed inset-0"
          >
            <div
              className="fixed rounded-full pointer-events-none transition-all duration-300 ease-out"
              style={{
                left: rect.left - pad,
                top: rect.top - pad,
                width: rect.width + pad * 2,
                height: rect.height + pad * 2,
                boxShadow:
                  '0 0 0 9999px rgba(17, 41, 39, 0.48), 0 0 0 3px rgba(244, 214, 146, 0.96), 0 0 24px rgba(244, 214, 146, 0.65)',
              }}
            />
          </motion.div>
        ) : (
          <div
            className="fixed inset-0 bg-[#112927]/48"
            onClick={allowSkip ? onSkip : undefined}
          />
        )}

        {/* 法式棉纸分步指引气泡卡 */}
        <motion.div
          ref={cardRef}
          key={`coach-card-${step}`}
          initial={{ opacity: 0, x: rect && rect.left < 105 && vw >= 768 ? -10 : 0, y: rect && rect.left < 105 && vw >= 768 ? 0 : 10, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          style={{ left: cardLeft, top: cardTop, width: cardW }}
          className="fixed z-[94] rounded-2xl bg-[#FDFBF7] border border-[#679990]/48 shadow-[0_24px_56px_-14px_rgba(14,38,36,0.45)] overflow-hidden"
        >
          <div className="lace-border-top" />
          <div className="p-3 sm:p-4 space-y-2 sm:space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-block px-2 sm:px-2.5 py-0.5 rounded-full bg-[#EAF5F1] text-[#2F635B] text-[10px] font-serif font-semibold">
                  {current.badge}
                </span>
                {allowSkip && onSkip ? (
                  <button
                    type="button"
                    onClick={onSkip}
                    className="inline-flex items-center gap-0.5 text-[10px] text-[#5C847D] hover:text-[#1D3A37] font-serif cursor-pointer"
                  >
                    <span>跳过教程</span>
                    <X className="w-3 h-3" />
                  </button>
                ) : (
                  <span className="text-[9.5px] sm:text-[10px] text-[#6B918B] font-serif">
                    {isMobile ? '走完即可自由创作' : '走完教程即可自由开始创作'}
                  </span>
                )}
              </div>
              <h3 className="font-serif text-[13px] sm:text-sm font-bold text-[#1D3A37] mt-1 sm:mt-1.5 leading-snug">
                {current.title}
              </h3>
            </div>

            <p className="text-[11px] sm:text-xs text-[#426C65] leading-[1.55] sm:leading-relaxed">
              {current.body}
            </p>

            {/* 进度圆点 + 仅保留上一步 / 下一步 / 完成教程 */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#5E8E85]/14">
              <div className="flex items-center gap-1">
                {TOUR_STEPS.map((s, idx) => (
                  <span
                    key={s.id}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === step
                        ? 'w-3.5 sm:w-4 bg-[#356D65]'
                        : idx < step
                        ? 'w-1.5 bg-[#6EA39A]'
                        : 'w-1.5 bg-[#C5DDD8]'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!isFirst && (
                  <button
                    type="button"
                    onClick={() => onStepChange(step - 1)}
                    className="inline-flex items-center gap-0.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full bg-[#EEF6F3] hover:bg-[#DFEFE9] text-[#2B5A53] text-[10.5px] sm:text-[11px] font-serif cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>上一步</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (isLast) {
                      onComplete();
                    } else {
                      onStepChange(step + 1);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-[#356D65] hover:bg-[#27554E] text-white text-[10.5px] sm:text-[11px] font-serif font-medium cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <span>{isLast ? (isMobile ? '完成，开始创作' : '完成新手教程，开始创作') : '下一步'}</span>
                  {isLast ? <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <ArrowRight className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
