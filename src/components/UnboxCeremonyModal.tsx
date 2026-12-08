import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Archive, Check, Copy, Image, Leaf, Lock, Mail, RotateCcw, Sparkles, X } from 'lucide-react';
import type { AtmosphereMode, BoxConfig, FlowerStemPlacement } from '../types';
import { BOTANICAL_MAP, STRUCTURE_MAP } from '../engine/botanicals';
import { encodeGiftShareUrl } from '../engine/exporters';
import { FoldStage3D, type FoldStage3DHandle } from './FoldStage3D';
import { MonetPostcardStudio } from './MonetPostcardStudio';
import { BotanicalLineWatermark, RococoProp } from './RococoOrnaments';

interface UnboxCeremonyModalProps {
  open: boolean;
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  pureBloomMode?: boolean;
  atmosphere?: AtmosphereMode;
  isRecipientMode?: boolean;
  unlocked?: boolean;
  captureStage3D?: () => string | null;
  onRequestUnlock?: () => void;
  onUpdateBox?: (patch: Partial<BoxConfig>) => void;
  onSaveToCabinet?: () => void;
  onOpenPostcardStudio?: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function UnboxCeremonyModal({
  open,
  box,
  stems,
  pureBloomMode = false,
  atmosphere = 'morning',
  isRecipientMode = false,
  unlocked = false,
  captureStage3D,
  onRequestUnlock,
  onUpdateBox,
  onSaveToCabinet,
  onOpenPostcardStudio,
  onClose,
  onNotify,
}: UnboxCeremonyModalProps) {
  const [giftFormat, setGiftFormat] = useState<'envelope' | 'postcard'>('envelope');
  const [stage, setStage] = useState<'sealed' | 'opening' | 'blooming'>('sealed');
  const [animFold, setAnimFold] = useState(0.14);
  const [copied, setCopied] = useState(false);
  const [savedToCabinet, setSavedToCabinet] = useState(false);
  const stage3DRef = useRef<FoldStage3DHandle | null>(null);
  const safeCaptureForPostcard = useCallback(
    () => stage3DRef.current?.captureDataUrl() || captureStage3D?.() || null,
    [captureStage3D]
  );

  const struct = STRUCTURE_MAP[box.structure];
  const carbonSavedKg = Number((2.2 + Math.max(1, stems.length) * 0.09).toFixed(1));
  const bloomSummary = useMemo(() => {
    const names = Array.from(
      new Set(stems.map((s) => BOTANICAL_MAP[s.botanicalId]?.name).filter(Boolean))
    );
    return names.slice(0, 6).join(' · ');
  }, [stems]);

  useEffect(() => {
    if (!open) {
      setGiftFormat('envelope');
      setStage('sealed');
      setAnimFold(0.14);
      setCopied(false);
      setSavedToCabinet(false);
    }
  }, [open]);

  // 信封启封两段式仪式：火漆破封 + 三角封舌 3D 翻开 + 花信抽出 -> 自动切换 3D 花匣绽放
  useEffect(() => {
    if (stage !== 'opening') return;
    const timer = window.setTimeout(() => {
      setStage('blooming');
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'blooming') return;
    let raf = 0;
    const start = performance.now();
    const duration = 1600;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimFold(0.12 + eased * 0.88);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage]);

  const handleBreakSeal = () => {
    if (stage !== 'sealed') return;
    setStage('opening');
  };

  const handleCopyShareLink = async () => {
    if (!isRecipientMode && !unlocked && onRequestUnlock) {
      onNotify('先花 ¥0.99 盖上永恒火漆封存，即可生成永久可拆开的信封链接，并同步解锁高清双面明信片！');
      onRequestUnlock();
      return;
    }
    try {
      const link = encodeGiftShareUrl({ box, stems, pureBloomMode, atmosphere });
      await navigator.clipboard.writeText(link);
      setCopied(true);
      onNotify('可拆开的火漆信封链接已复制！发给好友点开即可亲手撕开火漆收花');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      onNotify('复制失败，请手动复制地址栏链接');
    }
  };

  const isEnvelopeOpen = stage === 'opening';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[82] flex items-center justify-center p-3 sm:p-6 bg-[#1A3938]/56 backdrop-blur-sm overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl scrapbook-canvas-board rounded-2xl p-2.5 sm:p-3 overflow-visible shadow-2xl my-auto"
          >
            {/* 破框水彩饰物（绝不挡文字） */}
            <RococoProp
              name="butterfly"
              className="hidden sm:block absolute -top-6 left-10 w-15 z-30 -rotate-12"
            />
            <RococoProp
              name="flora"
              className="hidden sm:block absolute -bottom-7 -right-6 w-28 z-30 rotate-6"
            />

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭赠礼剧场"
              className="absolute top-4 right-4 sm:top-5 sm:right-5 z-40 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/92 hover:bg-white border border-[#5E8E85]/35 text-[#1D3A37] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="rounded-xl overflow-hidden relative bg-[#EBF5F2] max-h-[88vh] overflow-y-auto">
              {/* 赠礼人专属顶部形式选择器：火漆立体信封 vs 双面波浪明信片（二者独立清晰切换！） */}
              {!isRecipientMode && (
                <div className="sticky top-0 z-30 px-3.5 sm:px-6 py-2.5 pr-12 sm:pr-16 bg-[#F6FAF8]/95 backdrop-blur-md border-b border-[#5E8E85]/20 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-xs sm:text-sm font-bold text-[#1D3A37]">
                      选择赠礼形式
                    </span>
                    <span className="hidden sm:inline text-[11px] text-[#5B837C]">
                      · 两种独立心意呈现，任选其一或一次封存全带走
                    </span>
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-full bg-white border border-[#5E8E85]/28 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setGiftFormat('envelope')}
                      className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-serif transition-all cursor-pointer ${
                        giftFormat === 'envelope'
                          ? 'bg-[#356D65] text-white font-medium shadow-2xs'
                          : 'text-[#39665F] hover:bg-[#EAF4F0]'
                      }`}
                    >
                      <Mail className="w-3 h-3" />
                      <span>火漆立体信封</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGiftFormat('postcard')}
                      className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-serif transition-all cursor-pointer ${
                        giftFormat === 'postcard'
                          ? 'bg-[#356D65] text-white font-medium shadow-2xs'
                          : 'text-[#39665F] hover:bg-[#EAF4F0]'
                      }`}
                    >
                      <Image className="w-3 h-3" />
                      <span>双面纪念明信片</span>
                    </button>
                  </div>
                </div>
              )}

              <AnimatePresence mode="wait">
                {!isRecipientMode && giftFormat === 'postcard' ? (
                  <motion.div
                    key="gift-postcard-stage"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="p-4 sm:p-6 bg-[#FAF9F5] grid grid-cols-1 md:grid-cols-12 gap-5 items-start"
                  >
                    <div className="md:col-span-5 space-y-3">
                      <div>
                        <div className="font-editorial text-[10px] tracking-[0.24em] uppercase text-[#5C857E]">
                          Carte Postale · 双面纪念明信片
                        </div>
                        <h3 className="font-serif text-lg font-bold text-[#1D3A37] mt-0.5">
                          送给 TA 一张印刷级双面波浪明信片
                        </h3>
                        <p className="text-xs text-[#4C756E] leading-relaxed mt-1">
                          正面定格你刚配好的 3D 雕塑花束，背面印上手写寄语与火漆印。支持莫奈晨雾、圣诞红金、奶杏暖阳三款风格，发图或线下打印装框都超有质感。
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F2FAF7] border border-[#5E8E85]/22 p-3.5 text-xs text-[#3B6660] space-y-1.5">
                        <div className="font-serif font-semibold text-[#1D3A37]">
                          想让 TA 亲手撕开火漆收花？
                        </div>
                        <p className="text-[11px] leading-relaxed">
                          也可以随时切回上方「火漆立体信封」模式，生成互动拆礼链接发给异地好友。
                        </p>
                        <button
                          type="button"
                          onClick={() => setGiftFormat('envelope')}
                          className="mt-1 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white hover:bg-[#E7F3EE] border border-[#5E8E85]/30 text-[11px] font-serif text-[#285851] cursor-pointer"
                        >
                          <Mail className="w-3 h-3" />
                          <span>切回火漆立体信封模式</span>
                        </button>
                      </div>
                    </div>
                    <div className="md:col-span-7">
                      <MonetPostcardStudio
                        box={box}
                        stems={stems}
                        pureBloomMode={pureBloomMode}
                        atmosphere={atmosphere}
                        capture3D={safeCaptureForPostcard}
                        unlocked={unlocked}
                        editable={Boolean(onUpdateBox)}
                        onUpdateBox={onUpdateBox}
                        onRequestUnlock={onRequestUnlock}
                        onNotify={onNotify}
                      />
                    </div>
                  </motion.div>
                ) : stage !== 'blooming' ? (
                  <motion.div
                    key="envelope-stage"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, scale: 1.03, transition: { duration: 0.4 } }}
                    className="relative px-3.5 sm:px-10 py-5 sm:py-10 min-h-[450px] sm:min-h-[580px] flex flex-col items-center justify-center overflow-hidden"
                    style={
                      atmosphere === 'christmas'
                        ? {
                            background:
                              'radial-gradient(circle at 52% 36%, rgba(248,220,168,0.44) 0%, rgba(146,42,64,0.68) 54%, rgba(34,54,46,0.92) 100%)',
                          }
                        : {
                            backgroundImage: `linear-gradient(180deg, rgba(234,247,243,0.72), rgba(192,224,215,0.76)), url('/art/bg-${atmosphere}.jpg')`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                          }
                    }
                  >
                    <BotanicalLineWatermark className="absolute -left-12 -bottom-12 w-80 h-80 text-white/45" />

                    {/* 顶部温柔引导笺 */}
                    <div className="relative z-10 text-center mb-4 sm:mb-8 space-y-1">
                      <div
                        className={`font-script text-2xl sm:text-4xl leading-none ${
                          atmosphere === 'christmas' ? 'text-[#FDF4E2]' : 'text-[#285751]'
                        }`}
                      >
                        {atmosphere === 'christmas' ? 'Une Lettre de Noël' : 'Une Lettre de Giverny'}
                      </div>
                      <p
                        className={`text-[11px] sm:text-xs font-serif tracking-wider px-1 ${
                          atmosphere === 'christmas' ? 'text-[#F5E4C8]' : 'text-[#3B6660]'
                        }`}
                      >
                        {isRecipientMode
                          ? `你收到一封来自「${box.sender || '好友'}」的火漆花信 · 轻触火漆印亲手拆开`
                          : '独立可拆开的火漆立体信封（与明信片分开）· 写好寄语一键复制发给 TA'}
                      </p>
                    </div>

                    {/* 真实立体折叠法式水彩棉纸信封（含莫奈睡莲内衬、三角翻折封舌、邮票邮戳与抽出花笺） */}
                    <div
                      className="relative w-full max-w-[500px] aspect-[1.52/1] select-none"
                      style={{ perspective: '1300px' }}
                    >
                      {/* 信封左后侧插着的真实莫奈花枝与丝带蝴蝶结 */}
                      <RococoProp
                        name="flora"
                        soft
                        className="hidden sm:block absolute -left-14 -bottom-6 w-28 z-0 -rotate-[22deg]"
                      />
                      <RococoProp
                        name="bow"
                        soft
                        className="hidden sm:block absolute -left-8 -top-9 w-20 z-30 -rotate-[18deg]"
                      />
                      <RococoProp
                        name="pen"
                        soft
                        className="hidden sm:block absolute -right-12 -bottom-5 w-16 z-30 rotate-[24deg]"
                      />

                      {/* 信封投影底座 */}
                      <div
                        className="absolute inset-x-4 -bottom-4 h-7 rounded-full blur-xl pointer-events-none"
                        style={{ background: 'rgba(42, 58, 98, 0.28)' }}
                      />

                      {/* 1. 信封背板与莫奈《睡莲》华丽内衬（封舌翻开后显露） */}
                      <div
                        className="absolute inset-0 rounded-lg overflow-hidden border border-[#65978E]/45 shadow-[0_24px_54px_-18px_rgba(22,56,52,0.34)]"
                        style={{
                          backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.16), rgba(110,162,150,0.20)), url('/art/bg-morning.jpg')`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      />

                      {/* 2. 藏在信封口袋里的内页棉纸花信（启封时优雅上抽露出标题与寄语） */}
                      <motion.div
                        initial={{ y: 12, opacity: 0.92 }}
                        animate={
                          isEnvelopeOpen
                            ? { y: -74, opacity: 1 }
                            : { y: 10, opacity: 0.92 }
                        }
                        transition={{ duration: 0.72, delay: isEnvelopeOpen ? 0.24 : 0, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-x-3 sm:inset-x-5 top-2 sm:top-3 bottom-3 sm:bottom-4 rounded-md bg-[#FDFCF8] border border-[#72A49A]/35 px-3.5 sm:px-6 py-2.5 sm:py-4 flex flex-col items-center text-center shadow-md z-10"
                        style={{
                          boxShadow:
                            'inset 0 0 0 4px #fdfcf8, inset 0 0 0 5px rgba(116,164,154,0.30), 0 8px 20px rgba(42,58,96,0.12)',
                        }}
                      >
                        <span className="font-editorial italic text-[10px] sm:text-[11px] text-[#5A847D] tracking-[0.18em]">
                          {box.recipient || '致 亲爱的你'}
                        </span>
                        <span className="font-script text-2xl sm:text-4xl text-[#1D3B38] leading-tight mt-0.5">
                          {box.boxTitle || 'Nymphéas'}
                        </span>
                        <span className="text-[10px] sm:text-[11px] text-[#4C756E] font-serif mt-0.5 sm:mt-1 line-clamp-2 max-w-[260px] sm:max-w-[300px]">
                          “{box.dedication}”
                        </span>
                      </motion.div>

                      {/* 3. 信封前口袋（左右与底部真实折纸三角折痕 + 邮票与地址落款） */}
                      <div className="absolute inset-0 rounded-lg overflow-hidden z-20 pointer-events-none">
                        {/* 左三角折翼 */}
                        <div
                          className="absolute inset-0"
                          style={{
                            clipPath: 'polygon(0 0, 50% 54%, 0 100%)',
                            background: 'linear-gradient(135deg, #fbfaf6 0%, #eef2f9 100%)',
                          }}
                        />
                        {/* 右三角折翼 */}
                        <div
                          className="absolute inset-0"
                          style={{
                            clipPath: 'polygon(100% 0, 100% 100%, 50% 54%)',
                            background: 'linear-gradient(225deg, #fbfaf6 0%, #eaf0f8 100%)',
                          }}
                        />
                        {/* 底部大三角口袋（带柔蓝紫纸折阴影，绝不用纯黑） */}
                        <div
                          className="absolute inset-0"
                          style={{
                            clipPath: 'polygon(0 100%, 50% 45%, 100% 100%)',
                            background: 'linear-gradient(180deg, #f3f6fc 0%, #fdfcf9 32%, #f4f7fc 100%)',
                            filter: 'drop-shadow(0 -3px 8px rgba(32, 72, 66, 0.14))',
                          }}
                        />

                        {/* 精细折痕线条 SVG */}
                        <svg
                          viewBox="0 0 500 328"
                          className="absolute inset-0 w-full h-full"
                          preserveAspectRatio="none"
                        >
                          <line x1="0" y1="328" x2="250" y2="148" stroke="#6E9F95" strokeOpacity="0.34" strokeWidth="1.2" />
                          <line x1="500" y1="328" x2="250" y2="148" stroke="#6E9F95" strokeOpacity="0.34" strokeWidth="1.2" />
                          <rect
                            x="6"
                            y="6"
                            width="488"
                            height="316"
                            rx="6"
                            fill="none"
                            stroke="#76A69C"
                            strokeOpacity="0.28"
                            strokeWidth="1"
                          />
                        </svg>

                        {/* 左下角法式手写收件人名签 */}
                        <div className="absolute left-3 sm:left-7 bottom-2.5 sm:bottom-5 text-left max-w-[52%]">
                          <div className="font-editorial italic text-[8px] sm:text-[10px] tracking-[0.16em] text-[#69938B] uppercase">
                            Pour · 收信人
                          </div>
                          <div className="font-serif text-xs sm:text-base font-semibold text-[#1D3A37] mt-0.5 truncate">
                            {box.recipient || '致 亲爱的你'}
                          </div>
                          <div className="text-[9px] sm:text-[11px] text-[#567E78] mt-0.5 truncate">
                            {struct?.name} · {stems.length} 枝手选花材
                          </div>
                        </div>

                        {/* 右下角吉维尼花礼邮票 + 圆形雾蓝邮戳 */}
                        <div className="absolute right-3 sm:right-6 bottom-2.5 sm:bottom-5 flex items-end gap-1 sm:gap-2">
                          {/* 复古圆形法式邮戳 */}
                          <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-11 sm:h-11 text-[#5A8A81]/60 -rotate-12 mb-0.5">
                            <circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
                            <circle cx="32" cy="32" r="21" fill="none" stroke="currentColor" strokeWidth="0.9" />
                            <text x="32" y="29" textAnchor="middle" fontSize="7" fontFamily="Georgia,serif" fill="currentColor" letterSpacing="1.2">
                              GIVERNY
                            </text>
                            <line x1="16" y1="33" x2="48" y2="33" stroke="currentColor" strokeWidth="0.7" />
                            <text x="32" y="42" textAnchor="middle" fontSize="6.2" fontFamily="Georgia,serif" fill="currentColor">
                              PAPIER FLORA
                            </text>
                          </svg>

                          {/* 锯齿边莫奈睡莲小邮票 */}
                          <div
                            className="p-0.5 sm:p-1 bg-[#FFFDF9] border border-dashed border-[#72A399]/70 shadow-xs rotate-2"
                            style={{ boxShadow: '0 4px 10px rgba(28,66,60,0.14)' }}
                          >
                            <div
                              className="w-7 h-9 sm:w-11 sm:h-14 overflow-hidden relative"
                              style={{
                                backgroundImage: "url('/art/bg-morning.jpg')",
                                backgroundSize: 'cover',
                                backgroundPosition: 'right bottom',
                              }}
                            >
                              <span className="absolute bottom-0.5 right-0.5 text-[6px] sm:text-[7px] font-serif text-[#1D3A37] bg-white/80 px-0.5">
                                1899
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 4. 顶部大三角封舌（真实 3D rotateX 向上翻开！） */}
                      <motion.div
                        initial={{ rotateX: 0 }}
                        animate={{ rotateX: isEnvelopeOpen ? -174 : 0 }}
                        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                        style={{
                          transformOrigin: 'top center',
                          transformStyle: 'preserve-3d',
                          zIndex: isEnvelopeOpen ? 8 : 25,
                        }}
                        className="absolute inset-x-0 top-0 h-[58%] pointer-events-none"
                      >
                        {/* 封舌正面：奶白压纹棉纸 + 内圈微蕾丝细线 */}
                        <div
                          className="absolute inset-0"
                          style={{
                            backfaceVisibility: 'hidden',
                            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                            background: 'linear-gradient(180deg, #ffffff 0%, #f5f7fc 70%, #e7eef9 100%)',
                            filter: 'drop-shadow(0 8px 12px rgba(28, 66, 60, 0.16))',
                          }}
                        >
                          <svg
                            viewBox="0 0 500 190"
                            className="w-full h-full"
                            preserveAspectRatio="none"
                          >
                            <polygon
                              points="16,6 484,6 250,178"
                              fill="none"
                              stroke="#76A69C"
                              strokeOpacity="0.38"
                              strokeWidth="1.2"
                              strokeDasharray="4 4"
                            />
                          </svg>
                        </div>

                        {/* 封舌背面（翻开后可见莫奈睡莲雾蓝内衬！） */}
                        <div
                          className="absolute inset-0"
                          style={{
                            backfaceVisibility: 'hidden',
                            transform: 'rotateX(180deg)',
                            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                            backgroundImage: "url('/art/bg-morning.jpg')",
                            backgroundSize: 'cover',
                            backgroundPosition: 'center top',
                          }}
                        />
                      </motion.div>

                      {/* 5. 中央雾蓝花雕火漆印（不加遮挡雕花的硬字，轻触即破封！） */}
                      <motion.button
                        type="button"
                        onClick={handleBreakSeal}
                        whileHover={{ scale: 1.09 }}
                        whileTap={{ scale: 0.92 }}
                        animate={
                          isEnvelopeOpen
                            ? { opacity: 0, scale: 1.28, y: -18 }
                            : { opacity: 1, scale: 1, y: 0 }
                        }
                        transition={{ duration: 0.36 }}
                        aria-label="轻触睡莲粉黛火漆印启封花匣"
                        className="absolute left-1/2 top-[51%] sm:top-[56%] -translate-x-1/2 -translate-y-1/2 z-30 group cursor-pointer focus:outline-none"
                      >
                        {/* 柔和雾蓝呼吸光晕 */}
                        <span className="absolute -inset-1.5 sm:-inset-2.5 rounded-full bg-[#D8899C]/32 blur-md group-hover:bg-[#C87489]/45 transition-colors" />
                        <img
                          src="/art/prop-waxseal.webp"
                          width={126}
                          height={125}
                          alt="睡莲粉黛火漆印"
                          decoding="async"
                          className="relative w-12 h-12 sm:w-20 sm:h-20 cutout-prop transition-transform"
                        />
                      </motion.button>
                    </div>

                    {/* 底部：收礼人一键拆封 / 赠礼人现场写信并一键复制火漆信封链接 */}
                    <motion.div
                      animate={{ opacity: isEnvelopeOpen ? 0 : 1 }}
                      className="relative z-20 mt-5 sm:mt-7 w-full max-w-[500px] flex flex-col items-center gap-3"
                    >
                      {isRecipientMode ? (
                        <>
                          <button
                            type="button"
                            onClick={handleBreakSeal}
                            className="px-6 py-2.5 rounded-full bg-[#356D65] hover:bg-[#285650] text-white text-xs font-serif tracking-wider shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>轻触火漆印 · 亲手拆开《{box.boxTitle || 'Nymphéas'}》</span>
                          </button>
                          <span
                            className={`text-[11px] font-serif ${
                              atmosphere === 'christmas' ? 'text-[#F5E4C8]' : 'text-[#507871]'
                            }`}
                          >
                            寄自：{box.sender || '纸花匣 · Papier Flora'} · 永不凋谢的环保花信
                          </span>
                        </>
                      ) : (
                        <div className="w-full rounded-xl bg-[#FDFBF7]/94 backdrop-blur-md border border-[#5E8E85]/32 p-3.5 shadow-sm space-y-2.5">
                          {onUpdateBox && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={box.recipient}
                                onChange={(e) => onUpdateBox({ recipient: e.target.value })}
                                placeholder="收信人称呼（如：致 林晓）"
                                maxLength={24}
                                className="px-3 py-1.5 rounded-lg bg-white border border-[#5E8E85]/28 text-xs text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
                              />
                              <input
                                type="text"
                                value={box.sender}
                                onChange={(e) => onUpdateBox({ sender: e.target.value })}
                                placeholder="你的署名（如：想你的小周）"
                                maxLength={24}
                                className="px-3 py-1.5 rounded-lg bg-white border border-[#5E8E85]/28 text-xs text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
                              />
                              <input
                                type="text"
                                value={box.dedication}
                                onChange={(e) => onUpdateBox({ dedication: e.target.value })}
                                placeholder="写进信封的一句真心话…"
                                maxLength={120}
                                className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-white border border-[#5E8E85]/28 text-xs text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
                              />
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <button
                              type="button"
                              onClick={handleCopyShareLink}
                              className="flex-1 py-2 px-4 rounded-full bg-[#356D65] hover:bg-[#27554E] text-white text-xs font-serif font-medium flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                            >
                              {copied ? (
                                <Check className="w-3.5 h-3.5 text-[#C6F2E5]" />
                              ) : unlocked ? (
                                <Copy className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-[#F4D99B]" />
                              )}
                              <span>
                                {copied
                                  ? '已复制火漆信封链接，发给 TA 点开拆封！'
                                  : unlocked
                                  ? '一键复制「可打开的火漆信封」链接'
                                  : '¥0.99 封缄寄出 · 生成可拆火漆信封'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={handleBreakSeal}
                              className="py-2 px-3.5 rounded-full bg-[#FBF4E2] hover:bg-[#F4E6C1] border border-[#C9A45A]/55 text-[#7A581D] text-xs font-serif flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>免费试拆预览</span>
                            </button>
                          </div>
                          {!unlocked && (
                            <div className="text-[10px] text-center text-[#5D837C] font-serif">
                              免费写信与无限次试拆预览 · 一次 ¥0.99 封存同步解锁信封寄出 + 无水印明信片 + 展柜编号
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="blooming"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="grid grid-cols-1 md:grid-cols-12 min-h-[540px]"
                  >
                    {/* 左 7 栏：莫奈氛围 3D 绽放舞台 */}
                    <div
                      className="md:col-span-7 relative min-h-[340px] md:min-h-[540px]"
                      style={{
                        backgroundImage:
                          atmosphere === 'christmas'
                            ? "radial-gradient(circle at 58% 36%, rgba(248,208,136,0.34), rgba(110,32,48,0.52) 55%, rgba(28,50,42,0.92)), url('/art/bg-dusk.jpg')"
                            : `url('/art/bg-${atmosphere}.jpg')`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    >
                      <FoldStage3D
                        ref={stage3DRef}
                        box={box}
                        stems={stems}
                        pureBloomMode={pureBloomMode}
                        foldProgress={animFold}
                        atmosphere={atmosphere}
                        autoRotate
                        interactive
                        initialPreset="threeQuarter"
                      />
                      <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between text-[11px] text-[#1D3A37] bg-white/80 backdrop-blur-xs px-3.5 py-1.5 rounded-full pointer-events-none">
                        <span>拖动可 360° 端详这只定制花匣</span>
                        <span className="tabular-nums font-serif">立体成型 {Math.round(animFold * 100)}%</span>
                      </div>
                    </div>

                    {/* 右 5 栏：纯粹的法式手写花信内笺（与明信片独立分开，聚焦拆信收花的情绪仪式！） */}
                    <div className="md:col-span-5 p-5 sm:p-6 flex flex-col justify-between bg-[#FAF9F5] border-l border-[#5C8A82]/18 max-h-[640px] overflow-y-auto">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-editorial text-[10px] tracking-[0.24em] uppercase text-[#5C857E]">
                              Lettre Florale · 拆封花信
                            </div>
                            <div className="font-script text-3xl text-[#33665E] leading-tight mt-0.5">
                              {box.boxTitle || 'Nymphéas'}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF5F0] border border-[#5E8E85]/28 text-[#2B5D54] text-[10px] font-serif">
                            <Leaf className="w-3 h-3" />
                            <span>零碳 -{carbonSavedKg}kg</span>
                          </span>
                        </div>

                        {/* 信封抽出的棉纸手写信笺 */}
                        <div
                          className="rounded-xl bg-[#FFFDF8] border border-[#5E8E85]/28 p-4 sm:p-5 space-y-3 relative"
                          style={{
                            boxShadow:
                              'inset 0 0 0 4px #fffdf8, inset 0 0 0 5px rgba(104,154,144,0.22), 0 10px 26px -14px rgba(24,58,54,0.2)',
                          }}
                        >
                          <div className="font-serif text-sm font-semibold text-[#1D3A37]">
                            {box.recipient || '致 亲爱的你'}：
                          </div>
                          <p className="font-serif text-[13px] text-[#2F5751] leading-[1.95] whitespace-pre-wrap">
                            {box.dedication ||
                              '把这匣永不凋谢的立体花信封进信封寄给你，愿它替我常伴你案头。'}
                          </p>
                          <div className="pt-2 border-t border-dashed border-[#5E8E85]/22 flex items-center justify-between text-xs font-serif text-[#4C756E]">
                            <span>{struct?.name} · {stems.length} 枝永恒花材</span>
                            <span className="font-semibold text-[#1D3A37]">
                              —— {box.sender || '纸花匣'}
                            </span>
                          </div>
                        </div>

                        {bloomSummary && (
                          <div className="rounded-lg bg-[#F2FAF7] border border-[#5E8E85]/18 px-3.5 py-2.5 text-[11px] text-[#436D66] leading-relaxed">
                            <span className="font-serif font-semibold text-[#1D3A37]">
                              信中花材：
                            </span>
                            {bloomSummary}
                          </div>
                        )}
                      </div>

                      <div className="pt-4 space-y-2 border-t border-[#5C8A82]/18 mt-4">
                        {isRecipientMode ? (
                          <>
                            {onSaveToCabinet && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSaveToCabinet();
                                  setSavedToCabinet(true);
                                }}
                                className="w-full py-2.5 px-4 rounded-full bg-[#356D65] hover:bg-[#27554E] text-white text-xs font-serif font-medium flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                              >
                                {savedToCabinet ? (
                                  <Check className="w-3.5 h-3.5 text-[#C6F2E5]" />
                                ) : (
                                  <Archive className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {savedToCabinet
                                    ? '已收进我的永恒花房展柜！'
                                    : '将这封花信收进我的永恒展柜'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={onClose}
                              className="w-full py-2 px-4 rounded-full bg-[#FBF4E2] hover:bg-[#F3E4BD] border border-[#C9A45A]/55 text-[#7A581D] text-xs font-serif font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>我也折一匣永恒花礼回赠给 TA</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={handleCopyShareLink}
                              className="w-full py-2.5 px-4 rounded-full bg-[#356D65] hover:bg-[#27554E] text-white text-xs font-serif font-medium flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                            >
                              {copied ? (
                                <Check className="w-3.5 h-3.5 text-[#C6F2E5]" />
                              ) : unlocked ? (
                                <Copy className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-[#F4D99B]" />
                              )}
                              <span>
                                {copied
                                  ? '已复制火漆信封链接，直接粘贴发给 TA 吧！'
                                  : unlocked
                                  ? '复制「可打开的火漆信封」链接发给好友'
                                  : '¥0.99 永久封缄 · 生成可寄出的火漆信封链接'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setStage('sealed')}
                              className="w-full py-2 px-3.5 rounded-full bg-[#EAF5F1] hover:bg-[#D9ECE6] border border-[#5C8A82]/28 text-[#1D3A37] text-xs font-serif flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-[#447C73]" />
                              <span>重新封口 · 修改称呼与寄语</span>
                            </button>
                          </>
                        )}

                        {onOpenPostcardStudio && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenPostcardStudio();
                            }}
                            className="w-full py-1.5 px-3 rounded-lg text-[#547C76] hover:text-[#1D3A37] hover:bg-[#EFF7F4] text-[11px] font-serif text-center transition-colors cursor-pointer"
                          >
                            另需保存/打印双面花边纪念明信片？前往手账制作 →
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
