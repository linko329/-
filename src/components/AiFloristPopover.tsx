import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Gift, Loader2, Lock, RefreshCw, Ruler, ScrollText, Sparkles, Wand2, X } from 'lucide-react';
import type { BoxConfig } from '../types';
import { analyzeBouquet } from '../engine/botanicals';
import {
  AI_FLORIST_QUICK_PROMPTS,
  runAiFloristDesign,
  type AiFloristBriefResult,
} from '../engine/aiFlorist';
import { PaperclipPin } from './RococoOrnaments';

interface AiFloristPopoverProps {
  open: boolean;
  box: BoxConfig;
  isDarkStage: boolean;
  coffretOpen?: boolean;
  initialPrompt?: string;
  unlocked?: boolean;
  quotaBalance?: number;
  onApplyDesign: (result: AiFloristBriefResult) => void;
  onRequestUnlock?: () => void;
  onOpenDossier?: (tab?: 'dieline' | 'recipe' | 'gift') => void;
  onClose: () => void;
}

export function AiFloristPopover({
  open,
  box,
  isDarkStage,
  coffretOpen = false,
  initialPrompt = '',
  unlocked = false,
  quotaBalance = 0,
  onApplyDesign,
  onRequestUnlock,
  onOpenDossier,
  onClose,
}: AiFloristPopoverProps) {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<AiFloristBriefResult | null>(null);
  const [variationSeed, setVariationSeed] = useState(0);
  const autoRanRef = useRef(false);

  useEffect(() => {
    if (!open || !initialPrompt.trim() || autoRanRef.current) return;
    autoRanRef.current = true;
    setPrompt(initialPrompt);
    const result = runAiFloristDesign(initialPrompt, box, 0);
    setLastResult(result);
    onApplyDesign(result);
  }, [open, initialPrompt, box, onApplyDesign]);

  const handleGenerate = (textOverride?: string, forceVariation = false) => {
    const query = (textOverride ?? prompt).trim();
    if (!query || busy) return;
    const nextSeed = forceVariation ? variationSeed + 1 : textOverride ? 0 : variationSeed;
    if (textOverride) setPrompt(textOverride);
    setVariationSeed(nextSeed);
    setBusy(true);
    window.setTimeout(() => {
      const result = runAiFloristDesign(query, box, nextSeed);
      setLastResult(result);
      onApplyDesign(result);
      setBusy(false);
    }, 280);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className={`fixed bottom-[90px] sm:bottom-[96px] left-3 right-3 z-40 flex justify-center pointer-events-none transition-all duration-500 ${
            coffretOpen ? 'lg:pl-[430px]' : 'md:pl-[74px]'
          }`}
        >
          <div
            className="relative pointer-events-auto w-full max-w-[700px] max-h-[calc(100vh-146px)] overflow-y-auto rounded-2xl p-3.5 sm:p-4 border backdrop-blur-md shadow-2xl"
            style={{
              backgroundColor: isDarkStage
                ? 'rgba(252, 249, 243, 0.95)'
                : 'rgba(252, 252, 248, 0.95)',
              borderColor: 'rgba(92, 138, 130, 0.34)',
              boxShadow: '0 24px 54px -20px rgba(24, 52, 48, 0.32)',
            }}
          >
            <PaperclipPin className="hidden sm:block w-4 h-8 absolute -top-3.5 left-6" />

            {/* 顶栏 */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-baseline gap-2.5 pl-0 sm:pl-6">
                <span className="inline-flex items-center gap-1.5 font-serif text-sm sm:text-base font-bold text-[#1D3A37]">
                  <Wand2 className="w-4 h-4 text-[#356D65]" />
                  AI 花艺师 · 一句话定制花礼
                </span>
                <span className="hidden sm:inline font-script text-xl text-[#447C73] leading-none">
                  Atelier IA
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭 AI 花艺师"
                className="w-7 h-7 rounded-full bg-[#EDF6F3] hover:bg-[#DCECE7] text-[#356D65] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 输入框 */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenerate();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="例如：送给刚毕业的闺蜜，预算 80，想要温柔莫奈蓝粉纯花抱抱桶…"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#5C8A82]/32 bg-white text-xs sm:text-sm text-[#1D3A37] placeholder:text-[#7A9C95] focus:outline-none focus:border-[#356D65]"
              />
              <button
                type="submit"
                disabled={busy || !prompt.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#356D65] hover:bg-[#27544E] disabled:opacity-50 text-white text-xs sm:text-sm font-serif font-medium transition-colors cursor-pointer shrink-0 shadow-xs"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>正在配花…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>立即定制上台</span>
                  </>
                )}
              </button>
            </form>

            {/* 4 条一键灵感试玩标签（桌面端单行齐整） */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-serif text-[#5C837C]">灵感：</span>
              {AI_FLORIST_QUICK_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={busy}
                  onClick={() => handleGenerate(item.prompt)}
                  className="px-2.5 py-0.5 rounded-full bg-[#EEF7F4] hover:bg-[#DCEEE8] border border-[#5E8E85]/26 text-[11px] font-serif text-[#244E48] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* 花艺师实时方案拆解回执 + 顺滑「AI 配花 → 支付宝解锁」价值转化条 */}
            {lastResult && (() => {
              const resultAnalysis = analyzeBouquet({ ...box, ...lastResult.boxPatch }, lastResult.stems);
              const savings = Math.max(28, resultAnalysis.savingsYuan);
              return (
                <div className="mt-2.5 pt-2.5 border-t border-[#5C8A82]/18 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-xs font-serif font-semibold text-[#1D3A37] mr-0.5">
                          {lastResult.headline}
                        </span>
                        {lastResult.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded-full bg-[#EBF5F2] text-[#2F615A] text-[10px] font-medium tabular-nums whitespace-nowrap"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-[#4C736C] leading-snug">
                        {lastResult.reasoning}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 self-start">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleGenerate(undefined, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#EFF7F4] border border-[#5C8A82]/30 text-[#2C5E57] text-[11px] font-serif whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <RefreshCw className={`w-3 h-3 ${busy ? 'animate-spin' : ''}`} />
                        <span>换一套搭配</span>
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-3 py-1 rounded-full bg-[#EFF7F4] hover:bg-[#DFEFEA] border border-[#5C8A82]/26 text-[#244945] text-[11px] font-serif whitespace-nowrap cursor-pointer transition-colors"
                      >
                        先赏 3D 花匣
                      </button>
                    </div>
                  </div>

                  {/* 商业闭环价值卡片：清晰展示花市自购省多少钱 + 付款立刻获得的三大交付物 */}
                  <div className="rounded-xl p-2.5 sm:p-3 bg-gradient-to-r from-[#EEF7F4] via-[#F7FBF9] to-[#FBF5EC] border border-[#5C8A82]/26 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="font-serif font-semibold text-[#1D3A37] tabular-nums">
                          花市自购约 ¥{resultAnalysis.marketCostYuan}
                        </span>
                        <span className="text-[#789D96] line-through tabular-nums">
                          花店同款 ¥{resultAnalysis.floristLowYuan}–{resultAnalysis.floristHighYuan}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full bg-[#FCECE7] text-[#A24136] text-[10px] font-semibold tabular-nums">
                          照单自购省约 ¥{savings}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#477069]">
                        <span className="inline-flex items-center gap-1">
                          <Ruler className="w-3 h-3 text-[#356D65]" />
                          1:1 折盒刀版
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ScrollText className="w-3 h-3 text-[#356D65]" />
                          完整花材配方单
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Gift className="w-3 h-3 text-[#C9788D]" />
                          高清莫奈纪念明信片
                        </span>
                      </div>
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDossier?.('dieline');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#356D65] hover:bg-[#27544E] text-white text-xs font-serif font-medium shadow-xs transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>已解锁 · 领取刀版与明信片</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRequestUnlock?.();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1677FF] hover:bg-[#0D62DE] text-white text-[11px] sm:text-xs font-medium text-center leading-snug shadow-xs transition-colors cursor-pointer shrink-0 w-full sm:w-auto"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {quotaBalance > 0
                            ? `花市自购省 ¥${savings} · 抵扣 1 次额度立即解锁`
                            : `花市自购省 ¥${savings} · ¥0.99 解锁 1:1 折盒刀版与完整花材配方`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
