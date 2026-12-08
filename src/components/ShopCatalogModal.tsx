import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  FileDown,
  Gift,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { BoxConfig, PricingSku } from '../types';
import { BOX_STRUCTURES } from '../engine/botanicals';
import { PaperclipPin, RococoProp } from './RococoOrnaments';

interface ShopCatalogModalProps {
  open: boolean;
  skus: PricingSku[];
  currentBox: BoxConfig;
  stemCount: number;
  marketCostYuan: number;
  quotaBalance: number;
  onSelectStructure: (id: BoxConfig['structure']) => void;
  onChooseSkuToPay: (skuId: 'single_unlock' | 'pack_5') => void;
  onClose: () => void;
}

const DELIVERABLE_FEATURES = [
  {
    icon: FileDown,
    title: '1:1 真实毫米工程刀版',
    desc: '随尺寸实时重算实线裁切、虚线压痕与 50mm 校准尺，支持 A4 打印或激光切割直接成型',
  },
  {
    icon: Palette,
    title: '线下花店防被坑配方单',
    desc: '列明花材品种、枝数、莫奈/圣诞色卡、口径与花市参考价，带去花店照着买立省百元',
  },
  {
    icon: Gift,
    title: '3:4 杂志级海报与火漆信笺',
    desc: '一键导出高清 3:4 莫奈风花礼海报，并生成可转发好友的 3D 火漆启封拆礼链接',
  },
];

export function ShopCatalogModal({
  open,
  skus,
  currentBox,
  stemCount,
  marketCostYuan,
  quotaBalance,
  onSelectStructure,
  onChooseSkuToPay,
  onClose,
}: ShopCatalogModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[82] flex items-center justify-center p-3 sm:p-6 bg-[#1B3B3A]/52 backdrop-blur-sm overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl coffret-drawer-shell rounded-2xl p-2.5 overflow-visible my-auto"
          >
            <RococoProp name="bow" soft className="hidden sm:block w-16 absolute -top-5 -left-5 z-30 -rotate-12" />
            <RococoProp name="butterfly" soft className="hidden sm:block w-14 absolute -top-5 right-12 z-30 rotate-12" />

            <div className="monet-cotton-slip rounded-xl overflow-hidden flex flex-col max-h-[93vh]">
              <div className="lace-border-top shrink-0" />

              {/* 顶栏 */}
              <div className="px-6 py-3 bg-[#F1F8F6]/90 border-b border-[#5C8A82]/18 flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="inline-flex items-center gap-2 font-serif text-lg sm:text-xl font-bold text-[#1D3A37]">
                    <ShoppingBag className="w-5 h-5 text-[#356D65]" />
                    纸花匣 · 花礼工具商品橱窗
                  </span>
                  <span className="hidden sm:inline font-script text-2xl text-[#447C73] leading-none">
                    Boutique Papier Flora
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭商品橱窗"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white hover:bg-[#E7F4F0] border border-[#5E8E85]/30 text-xs font-serif text-[#2F5B55] cursor-pointer"
                >
                  <span>返回展台</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 主内容区 */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                {/* 当前在制花匣规格卡 */}
                <div className="relative rounded-xl bg-[#EEF7F4] border border-[#5E8E85]/26 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <PaperclipPin className="hidden sm:block w-3.5 h-7 absolute -top-3 right-6" />
                  <div>
                    <div className="text-[11px] font-editorial tracking-[0.18em] uppercase text-[#4B7971]">
                      当前定制花匣 · Active Atelier Design
                    </div>
                    <div className="font-serif text-sm sm:text-base font-bold text-[#1D3A37] mt-0.5">
                      《{currentBox.boxTitle || 'Nymphéas'}》 · {currentBox.widthMm}×{currentBox.depthMm}×{currentBox.heightMm} mm · 已插 {stemCount} 枝
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#5C8A82]/25 text-[#356D65] tabular-nums">
                      花市配花参考 ¥{marketCostYuan}
                    </span>
                    {quotaBalance > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-[#356D65] text-white tabular-nums">
                        可用灵感额度：{quotaBalance} 次
                      </span>
                    )}
                  </div>
                </div>

                {/* 核心在线工具交付商品（明码标价 + 购买去支付入口） */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-serif text-base font-bold text-[#1D3A37]">
                      可选数字交付套餐（支付宝即时开通）
                    </h3>
                    <span className="text-[11px] text-[#547C76]">
                      付款后自动解锁下载，支持订单查询与售后退款
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {skus.map((sku) => (
                      <div
                        key={sku.skuId}
                        className={`relative rounded-2xl p-4 border flex flex-col justify-between transition-all ${
                          sku.recommended
                            ? 'bg-gradient-to-b from-[#EDF7F4] to-white border-[#356D65] shadow-md'
                            : 'bg-white border-[#5C8A82]/26 shadow-xs'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-serif text-base font-bold text-[#1D3A37]">
                                  {sku.name}
                                </span>
                                {sku.badge && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                      sku.recommended
                                        ? 'bg-[#356D65] text-white'
                                        : 'bg-[#F4EAEF] text-[#8A3B53]'
                                    }`}
                                  >
                                    {sku.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#517872] mt-1.5 leading-relaxed">
                                {sku.description}
                              </p>
                            </div>
                            <div className="text-right shrink-0 pl-2">
                              <div className="font-serif text-3xl font-bold text-[#265851] tabular-nums">
                                ¥{sku.priceYuan}
                              </div>
                              <div className="text-[11px] text-[#7A9E97] line-through tabular-nums">
                                原价 ¥{sku.originalPriceYuan}
                              </div>
                            </div>
                          </div>

                          <ul className="mt-3 pt-2.5 border-t border-[#5C8A82]/15 space-y-1.5 text-xs text-[#2E5751]">
                            {sku.highlights.map((h, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#3F7B6C] shrink-0 mt-0.5" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={() => onChooseSkuToPay(sku.skuId)}
                          className={`mt-3.5 w-full py-2.5 px-4 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            sku.recommended
                              ? 'bg-[#1677FF] hover:bg-[#0D62DE] text-white shadow-xs'
                              : 'bg-[#356D65] hover:bg-[#27544E] text-white'
                          }`}
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>立即购买 · 去支付宝付款（¥{sku.priceYuan}）</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 四款支持定制的立体花器模板一览 */}
                <div className="pt-1">
                  <h3 className="font-serif text-sm font-bold text-[#1D3A37] mb-2.5">
                    支持全部 4 款立体花器工程刀版与莫奈 / 圣诞主题
                  </h3>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {BOX_STRUCTURES.map((st) => {
                      const active = currentBox.structure === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onSelectStructure(st.id)}
                          className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#E5F4EF] border-[#356D65] shadow-xs'
                              : 'bg-white/90 hover:bg-[#F2FAF7] border-[#5C8A82]/22'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-serif text-xs font-bold text-[#1D3A37]">
                              {st.name}
                            </span>
                            {active && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#356D65] text-white">
                                当前
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#5B837C] mt-1 tabular-nums">
                            {st.defaultDims.widthMm}×{st.defaultDims.depthMm}×{st.defaultDims.heightMm} mm
                          </div>
                          <div className="text-[10px] text-[#6B8E88] mt-0.5 line-clamp-2">
                            {st.shortDesc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 交付物价值说明 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {DELIVERABLE_FEATURES.map((f) => {
                    const Icon = f.icon;
                    return (
                      <div
                        key={f.title}
                        className="p-3 rounded-xl bg-white/85 border border-[#5C8A82]/18 space-y-1"
                      >
                        <div className="inline-flex items-center gap-1.5 font-serif text-xs font-bold text-[#1D3A37]">
                          <Icon className="w-3.5 h-3.5 text-[#356D65]" />
                          {f.title}
                        </div>
                        <p className="text-[11px] text-[#547C76] leading-relaxed">{f.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 底部合规保障条 */}
              <div className="px-6 py-3 bg-[#EFF8F5]/90 border-t border-[#5C8A82]/18 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4C756E]">
                <div className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#356D65]" />
                  <span>支付宝官方网页收银台收款 · 服务端唯一价目表核价 · 付款后即时解锁数字文件</span>
                </div>
                <span>在线工具类数字交付服务 · 支持原路售后退款</span>
              </div>

              <div className="lace-border-bottom shrink-0" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
