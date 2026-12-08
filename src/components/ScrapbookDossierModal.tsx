import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Gift,
  Lock,
  Ruler,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import type { AtmosphereMode, BoxConfig, FlowerStemPlacement } from '../types';
import { analyzeBouquet, PALETTE_MAP, STRUCTURE_MAP } from '../engine/botanicals';
import { DielineBlueprint } from './DielineBlueprint';
import { MonetPostcardStudio } from './MonetPostcardStudio';
import { BotanicalLineWatermark, PaperclipPin, RococoProp } from './RococoOrnaments';

type DossierTab = 'dieline' | 'recipe' | 'gift';

interface ScrapbookDossierModalProps {
  open: boolean;
  initialTab?: DossierTab;
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  pureBloomMode?: boolean;
  atmosphere?: AtmosphereMode;
  capture3D?: () => string | null;
  unlocked: boolean;
  copiedGiftLink: boolean;
  exportBusy: string | null;
  onClose: () => void;
  onRequestUnlock: () => void;
  onExportFloristRecipe: () => void;
  onExportGiftPoster: () => void;
  onCopyGiftLink: () => void;
  onOpenUnboxCeremony: () => void;
  onUpdateBox: (patch: Partial<BoxConfig>) => void;
  onNotify: (msg: string) => void;
}

export function ScrapbookDossierModal({
  open,
  initialTab = 'gift',
  box,
  stems,
  pureBloomMode = false,
  atmosphere = 'morning',
  capture3D,
  unlocked,
  copiedGiftLink,
  exportBusy,
  onClose,
  onRequestUnlock,
  onExportFloristRecipe,
  onExportGiftPoster,
  onCopyGiftLink,
  onOpenUnboxCeremony,
  onUpdateBox,
  onNotify,
}: ScrapbookDossierModalProps) {
  const [tab, setTab] = useState<DossierTab>(initialTab);
  const safeCapture3D = useCallback(() => capture3D?.() || null, [capture3D]);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);
  const analysis = analyzeBouquet(box, stems);
  const struct = STRUCTURE_MAP[box.structure];
  const palette = PALETTE_MAP[box.paperPalette];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-6 bg-[#1B3B3A]/62 overflow-y-auto"
        >
          {/* 视频二同款：雾蓝水彩洛可可拼贴手账画板 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[calc(100vw-24px)] sm:max-w-6xl max-h-[90dvh] scrapbook-canvas-board rounded-2xl overflow-visible my-auto"
          >
            {/* 底层白描植物暗纹 */}
            <BotanicalLineWatermark className="absolute right-4 bottom-2 w-80 h-80 text-white/30" />

            {/* 真实水彩破框物件贴纸（故意压出画板外缘，不遮挡任何文字） */}
            <RococoProp
              name="bow"
              className="hidden sm:block absolute -top-7 -left-7 w-20 z-30 -rotate-12"
            />
            <RococoProp
              name="butterfly"
              className="hidden sm:block absolute -top-5 right-24 w-15 z-30 rotate-12"
            />
            <RococoProp
              name="flora"
              className="hidden md:block absolute -bottom-11 -right-11 w-28 z-30 rotate-6 pointer-events-none"
            />
            <RococoProp
              name="scissors"
              className="hidden md:block absolute -bottom-8 -left-8 w-22 z-30 -rotate-12 pointer-events-none"
            />

            {/* 顶部手账标题笺与关闭钮（移动端单行不换行！） */}
            <div className="relative z-20 px-3.5 sm:pl-14 sm:pr-8 pt-4 sm:pt-5 pb-2.5 sm:pb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="monet-cotton-slip rounded-lg px-3 sm:px-4 py-1.5 -rotate-1 flex items-baseline gap-2.5 shrink-0">
                  <span className="font-serif text-base sm:text-xl font-bold text-[#1D3A37] whitespace-nowrap">
                    明信片与花礼手账
                  </span>
                  <span className="hidden sm:inline font-script text-2xl text-[#447C73] leading-none whitespace-nowrap">
                    Carte &amp; Atelier
                  </span>
                </div>
                <span className="hidden md:inline-block text-xs text-white/90 font-serif tracking-wide truncate">
                  {struct?.name} · {box.widthMm}×{box.depthMm}×{box.heightMm} mm
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="合上手账"
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-[#244945] border border-[#5E8E85]/35 text-xs font-serif shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>合上</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 移动端顶部紧凑三栏切换条（一点「明信片」首屏直接看明信片，无需下拉两屏！） */}
            <div className="relative z-20 px-3.5 pb-2 xl:hidden">
              <div className="flex items-center gap-1.5 p-1 rounded-full bg-white/88 border border-[#5C8A82]/25 shadow-2xs">
                {(
                  [
                    ['gift', '双面明信片', Gift],
                    ['recipe', '花市买花单', ScrollText],
                    ['dieline', '折盒图纸', Ruler],
                  ] as const
                ).map(([id, label, Icon]) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-full text-[11px] font-serif transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#356D65] text-white font-semibold shadow-2xs'
                          : 'text-[#2D5953] hover:bg-[#E7F4F0]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 主内容滚动区：移动端展页优先居顶，桌面端左拼贴目录卡 + 右核心纸页 */}
            <div className="relative z-20 px-3.5 sm:px-8 pb-6 pt-1.5 sm:pt-2 max-h-[calc(90dvh-116px)] xl:max-h-[calc(90dvh-76px)] overflow-y-auto overscroll-contain">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-start">
                {/* 左侧 3 栏：桌面端居左目录与成本便签，移动端自动退至核心内容下方 */}
                <div className="xl:col-span-3 order-2 xl:order-1 space-y-4">
                  <div className="hidden xl:block relative monet-cotton-slip rounded-xl p-4 sm:-rotate-1">
                    <PaperclipPin className="w-4 h-8 absolute -top-3.5 right-4" />
                    <div className="font-script text-2xl text-[#447C73] leading-none">Index</div>
                    <div className="text-[11px] text-[#648C85] mb-3">纸艺与花礼档案目录</div>

                    <div className="space-y-1.5">
                      {(
                        [
                          ['gift', '双面纪念明信片', 'Carte Postale', Gift],
                          ['recipe', '花市省钱买花单', 'Recette Florale', ScrollText],
                          ['dieline', '附赠 · 手作折盒图纸', 'Patron 1:1', Ruler],
                        ] as const
                      ).map(([id, title, sub, Icon]) => {
                        const active = tab === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setTab(id)}
                            className={`w-full text-left px-3 py-2.5 rounded-lg transition-all flex items-center gap-2.5 cursor-pointer ${
                              active
                                ? 'bg-[#3E7970] text-white shadow-xs'
                                : 'bg-[#F1F8F6]/80 hover:bg-[#E2F2ED] text-[#224642]'
                            }`}
                          >
                            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#447C73]'}`} />
                            <div className="min-w-0">
                              <div className="text-xs font-serif font-semibold truncate">{title}</div>
                              <div
                                className={`text-[10px] font-editorial italic truncate ${
                                  active ? 'text-white/80' : 'text-[#648C85]'
                                }`}
                              >
                                {sub}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 实景成本与权限便签卡（微倾 + 火漆贴纸） */}
                  <div className="relative monet-cotton-slip rounded-xl p-4 sm:rotate-1 space-y-3">
                    <RococoProp name="waxseal" soft className="w-11 h-11 absolute -top-4 -right-3" />
                    <div className="text-[11px] text-[#5B857E] font-serif">本匣实测花市成本</div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-serif text-2xl font-bold text-[#2D5F58] tabular-nums">
                        ¥{analysis.marketCostYuan}
                      </span>
                      <span className="text-xs text-[#739992] line-through tabular-nums">
                        花店 ¥{analysis.floristLowYuan}–{analysis.floristHighYuan}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#4E7A6B]">
                      照配方自购可省约 ¥{analysis.savingsYuan}+ · 饱满度 {analysis.fullnessPercent}%
                    </div>

                    <div className="pt-2 border-t border-[#5C8A82]/18">
                      {unlocked ? (
                        <div className="flex items-center gap-1.5 text-xs text-[#3F6B5D] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          全部高清导出已解锁
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onRequestUnlock}
                          className="w-full py-2 px-3 rounded-lg bg-[#1677FF] hover:bg-[#0D62DE] text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          支付宝 ¥0.99 解锁全部图纸
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 右侧 9 栏：当前展页（移动端优先展示！） */}
                <div className="xl:col-span-9 order-1 xl:order-2">
                  {tab === 'dieline' && (
                    <DielineBlueprint
                      box={box}
                      stems={stems}
                      pureBloomMode={pureBloomMode}
                      unlocked={unlocked}
                      onRequestUnlock={onRequestUnlock}
                      onNotify={onNotify}
                    />
                  )}

                  {tab === 'recipe' && (
                    <div className="monet-cotton-slip rounded-xl p-5 sm:p-7 space-y-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3.5 border-b border-[#5C8A82]/20">
                        <div>
                          <h3 className="font-serif text-xl font-bold text-[#1D3A37]">
                            线下花店「照着包」鲜花配方单
                          </h3>
                          <p className="text-xs text-[#527973] mt-0.5">
                            导出带色卡与单枝数量的长图，直接发给花店老板照单配花
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={exportBusy === 'recipe'}
                          onClick={onExportFloristRecipe}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#356D65] hover:bg-[#285650] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {exportBusy === 'recipe'
                            ? '正在绘制配方单...'
                            : unlocked
                            ? '下载花店配方长图 (.PNG)'
                            : '解锁并下载配方长图'}
                        </button>
                      </div>

                      {/* 莫奈色卡条 */}
                      <div className="flex flex-wrap items-center gap-2.5 p-3.5 rounded-lg bg-[#EFF7F4] border border-[#5C8A82]/18">
                        <span className="text-xs font-serif text-[#3B6660]">本匣配色色票：</span>
                        {analysis.swatches.map((sw, i) => (
                          <span
                            key={`${sw.hex}-${i}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-[#5C8A82]/20 text-[11px] text-[#244945]"
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-[#1D3A37]/15"
                              style={{ backgroundColor: sw.hex }}
                            />
                            {sw.name}
                          </span>
                        ))}
                      </div>

                      {/* 分组明细 */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {analysis.recipeGroups.map((group) => (
                          <div
                            key={group.category}
                            className="p-4 rounded-xl bg-white/85 border border-[#5C8A82]/18 space-y-2.5"
                          >
                            <div className="text-xs font-serif font-semibold text-[#447C73] pb-1.5 border-b border-[#5C8A82]/14">
                              {group.label}
                            </div>
                            <ul className="space-y-2">
                              {group.items.map((item) => (
                                <li
                                  key={item.meta.id}
                                  className="flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: item.meta.primaryHex }}
                                    />
                                    <span className="text-[#1D3A37] truncate">{item.meta.name}</span>
                                  </div>
                                  <span className="tabular-nums text-[#447C73] shrink-0">
                                    ×{item.count} · ¥{item.subtotalMarket}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>

                      <div className="text-xs text-[#466E68] flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#5C8A82]/16">
                        <span>
                          推荐纸材：{palette?.name}（{box.paperGsm}g）· {struct?.recommendedPaper}
                        </span>
                        <span className="font-serif italic text-[#356D65]">
                          花语：{analysis.floriographyLine}
                        </span>
                      </div>
                    </div>
                  )}

                  {tab === 'gift' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
                      <div className="lg:col-span-7 order-2 lg:order-1 monet-cotton-slip rounded-xl p-4 sm:p-6 space-y-4">
                        <div className="pb-2.5 border-b border-[#5C8A82]/18">
                          <h3 className="font-serif text-lg font-bold text-[#1D3A37]">
                            花匣铭牌与手写赠言
                          </h3>
                          <p className="text-xs text-[#547C76] mt-0.5">
                            实时烫印于 3D 花盒正面椭圆铭牌、赠礼海报与好友启封信笺
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <label className="space-y-1 text-xs text-[#3B6660]">
                            <span>盒身铭牌主标题</span>
                            <input
                              type="text"
                              value={box.boxTitle}
                              onChange={(e) => onUpdateBox({ boxTitle: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-[#5C8A82]/28 bg-white text-[#1D3A37] text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs text-[#3B6660]">
                            <span>铭牌副题</span>
                            <input
                              type="text"
                              value={box.boxSubtitle}
                              onChange={(e) => onUpdateBox({ boxSubtitle: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-[#5C8A82]/28 bg-white text-[#1D3A37] text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs text-[#3B6660]">
                            <span>受礼人称呼</span>
                            <input
                              type="text"
                              value={box.recipient}
                              onChange={(e) => onUpdateBox({ recipient: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-[#5C8A82]/28 bg-white text-[#1D3A37] text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs text-[#3B6660]">
                            <span>赠礼人落款</span>
                            <input
                              type="text"
                              value={box.sender}
                              onChange={(e) => onUpdateBox({ sender: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-[#5C8A82]/28 bg-white text-[#1D3A37] text-sm"
                            />
                          </label>
                        </div>

                        <label className="block space-y-1 text-xs text-[#3B6660]">
                          <span>手写花信寄语</span>
                          <textarea
                            rows={3}
                            value={box.dedication}
                            onChange={(e) => onUpdateBox({ dedication: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-[#5C8A82]/28 bg-white text-[#1D3A37] text-sm leading-relaxed"
                          />
                        </label>
                      </div>

                      <div className="lg:col-span-5 order-1 lg:order-2 monet-cotton-slip rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
                        <div className="space-y-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="font-serif text-base font-bold text-[#1D3A37] whitespace-nowrap">
                              高清莫奈纪念明信片
                            </h4>
                            <span className="hidden sm:inline font-script text-2xl text-[#447C73] leading-none whitespace-nowrap">
                              Carte Postale
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4C746D] leading-relaxed">
                            左侧修改收礼人称呼与祝福语，右侧实时自动合成「整束花语 + 3D 花束合影 + 纸花匣火漆落款」高清明信片。
                          </p>
                          <MonetPostcardStudio
                            box={box}
                            stems={stems}
                            pureBloomMode={pureBloomMode}
                            atmosphere={atmosphere}
                            capture3D={safeCapture3D}
                            unlocked={unlocked}
                            editable={false}
                            compact
                            onRequestUnlock={onRequestUnlock}
                            onNotify={onNotify}
                          />
                        </div>

                        <div className="space-y-2 pt-2 border-t border-[#5C8A82]/16">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenUnboxCeremony();
                            }}
                            className="w-full py-2 px-4 rounded-lg bg-[#EBF5F2] hover:bg-[#D9ECE7] border border-[#5C8A82]/28 text-[#1D3A37] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#356D65]" />
                            进入「破火漆 3D 开盒仪式」
                          </button>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={onCopyGiftLink}
                              className="py-2 px-2.5 rounded-lg bg-[#FAF9F5] hover:bg-[#EFF7F4] border border-[#5C8A82]/26 text-[#244945] text-[11px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            >
                              {copiedGiftLink ? (
                                <Check className="w-3.5 h-3.5 text-[#3F6B5D]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#447C73]" />
                              )}
                              <span>{copiedGiftLink ? '已复制链接' : '复制拆礼链接'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={exportBusy === 'poster'}
                              onClick={onExportGiftPoster}
                              className="py-2 px-2.5 rounded-lg bg-[#FAF9F5] hover:bg-[#EFF7F4] border border-[#5C8A82]/26 text-[#244945] text-[11px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
                            >
                              <Download className="w-3.5 h-3.5 text-[#447C73]" />
                              <span>{exportBusy === 'poster' ? '排版中...' : '3:4 竖版海报'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
