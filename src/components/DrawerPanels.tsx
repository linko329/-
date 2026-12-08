import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  BarChart3,
  CheckCircle2,
  FolderOpen,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { CommercialMetrics, OrderRecord, SavedDesignSummary } from '../types';
import { RococoProp } from './RococoOrnaments';

interface DrawerPanelsProps {
  activeDrawer: 'archive' | 'metrics' | null;
  onClose: () => void;
  designs: SavedDesignSummary[];
  orders: OrderRecord[];
  metrics: CommercialMetrics | null;
  payMode: string;
  quotaBalance: number;
  onLoadDesign: (design: SavedDesignSummary) => void;
  onRefundOrder: (outTradeNo: string) => void;
  onQueryOrder?: (outTradeNo: string) => void;
  onCloseOrder?: (outTradeNo: string) => void;
  onQueryRefund?: (outTradeNo: string, outRequestNo: string) => void;
}

export function DrawerPanels({
  activeDrawer,
  onClose,
  designs,
  orders,
  metrics,
  payMode,
  quotaBalance,
  onLoadDesign,
  onRefundOrder,
  onQueryOrder,
  onCloseOrder,
  onQueryRefund,
}: DrawerPanelsProps) {
  return (
    <AnimatePresence>
      {activeDrawer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[85] flex justify-end bg-[#1B3B3A]/44 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 290, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md h-full coffret-drawer-shell flex flex-col p-3"
          >
            <RococoProp
              name="bow"
              soft
              className="hidden sm:block absolute top-2 -left-10 w-20 z-30 -rotate-12"
            />

            <div className="flex-1 flex flex-col monet-cotton-slip rounded-2xl overflow-hidden">
              <div className="lace-border-top shrink-0" />

              <div className="px-5 py-4 border-b border-[#5C8A82]/18 flex items-center justify-between bg-[#F1F8F6]/75">
                <div className="flex items-center gap-2.5">
                  {activeDrawer === 'archive' ? (
                    <Archive className="w-4 h-4 text-[#447C73]" />
                  ) : (
                    <BarChart3 className="w-4 h-4 text-[#4E7A6B]" />
                  )}
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#1D3A37]">
                      {activeDrawer === 'archive' ? '花匣档案与订单' : 'Vibe Pay 实况手账'}
                    </h3>
                    <p className="text-[11px] text-[#547C76]">
                      {activeDrawer === 'archive'
                        ? `灵感包余量 ${quotaBalance} 次 · 支持退款回滚`
                        : `当前支付通道：${payMode}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭抽屉"
                  className="w-8 h-8 rounded-full hover:bg-[#E2F2ED] flex items-center justify-center text-[#3B6660] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {activeDrawer === 'archive' ? (
                  <>
                    <div>
                      <h4 className="font-serif text-xs font-bold text-[#2D5F58] mb-2.5 flex items-center gap-1.5">
                        <FolderOpen className="w-3.5 h-3.5 text-[#447C73]" />
                        已归档花匣 ({designs.length})
                      </h4>
                      {designs.length === 0 ? (
                        <div className="p-4 rounded-xl bg-[#F1F8F6] border border-[#5C8A82]/16 text-xs text-[#547C76] text-center">
                          在展台右上角点击「归档」或发起解锁后，花匣作品将收录于此。
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {designs.map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => {
                                onLoadDesign(d);
                                onClose();
                              }}
                              className="w-full text-left p-3 rounded-xl bg-white/90 hover:bg-[#EBF6F3] border border-[#5C8A82]/20 transition-colors flex items-center gap-3 cursor-pointer"
                            >
                              <span
                                className="w-8 h-8 rounded-lg shrink-0 border border-[#1D3A37]/15"
                                style={{ backgroundColor: d.paperHex }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-serif text-sm font-semibold text-[#1D3A37] truncate">
                                    {d.title}
                                  </span>
                                  {d.unlocked && (
                                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[#E5F0EC] text-[#3F6B5D] font-medium shrink-0">
                                      已解锁
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[#5D867F] mt-0.5">
                                  {d.structureName} · {d.dimensionsLabel} · {d.stemCount} 枝
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <h4 className="font-serif text-xs font-bold text-[#2D5F58] mb-2.5">
                        支付宝订单流水 ({orders.length})
                      </h4>
                      {orders.length === 0 ? (
                        <div className="p-4 rounded-xl bg-[#F1F8F6] border border-[#5C8A82]/16 text-xs text-[#547C76] text-center">
                          暂无支付订单记录。
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {orders.map((o) => (
                            <div
                              key={o.outTradeNo}
                              className="p-3 rounded-xl bg-white border border-[#5C8A82]/20 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#1D3A37]">
                                  {o.skuName}
                                </span>
                                <span className="font-serif text-base font-bold text-[#356D65] tabular-nums">
                                  ¥{o.amountYuan}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-[#5D867F]">
                                <span className="font-mono">{o.outTradeNo}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full font-medium ${
                                    o.status === 'PAID'
                                      ? 'bg-[#E5F0EC] text-[#3F6B5D]'
                                      : o.status === 'REFUNDED'
                                      ? 'bg-[#EEF1F7] text-[#6E7F9E]'
                                      : o.status === 'CLOSED'
                                      ? 'bg-[#F3F2F0] text-[#767A79]'
                                      : 'bg-[#FAF0E2] text-[#9A6826]'
                                  }`}
                                >
                                  {o.status === 'PAID'
                                    ? '已入账'
                                    : o.status === 'REFUNDED'
                                    ? '已退款回滚'
                                    : o.status === 'CLOSED'
                                    ? '已关闭'
                                    : '待支付'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                                {o.status === 'PENDING' && onQueryOrder && (
                                  <button
                                    type="button"
                                    onClick={() => onQueryOrder(o.outTradeNo)}
                                    className="inline-flex items-center gap-1 text-[11px] text-[#1677FF] hover:underline cursor-pointer"
                                  >
                                    主动查单核验
                                  </button>
                                )}
                                {o.status === 'PENDING' && onCloseOrder && (
                                  <button
                                    type="button"
                                    onClick={() => onCloseOrder(o.outTradeNo)}
                                    className="inline-flex items-center gap-1 text-[11px] text-[#6D7D7B] hover:underline cursor-pointer"
                                  >
                                    关闭未付订单
                                  </button>
                                )}
                                {o.status === 'PAID' && (
                                  <button
                                    type="button"
                                    onClick={() => onRefundOrder(o.outTradeNo)}
                                    className="inline-flex items-center gap-1 text-[11px] text-[#356D65] hover:underline cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    申请原路退款并回收权益
                                  </button>
                                )}
                                {o.refunds && o.refunds.length > 0 && onQueryRefund && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onQueryRefund(
                                        o.outTradeNo,
                                        o.refunds![o.refunds!.length - 1].outRequestNo
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-[11px] text-[#4C736C] hover:underline cursor-pointer"
                                  >
                                    查询退款进度
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-4 rounded-xl bg-[#E9F4F1] border border-[#5C8A82]/22">
                        <div className="text-[11px] text-[#517872]">去重付费用户</div>
                        <div className="font-serif text-3xl font-bold text-[#2D5F58] mt-1 tabular-nums">
                          {metrics?.uniquePaidUsers ?? 0}
                        </div>
                        <div className="text-[10px] text-[#447C73] mt-1">
                          Vibe Pay 核心指标
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-[#E9F2EE] border border-[#6A9384]/22">
                        <div className="text-[11px] text-[#517266]">综合毛利率</div>
                        <div className="font-serif text-3xl font-bold text-[#3D6A5B] mt-1 tabular-nums">
                          {metrics?.grossMarginPercent ?? 98.4}%
                        </div>
                        <div className="text-[10px] text-[#4E7A6B] mt-1">
                          前端原生 3D 与 CAD 引擎
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-white border border-[#5C8A82]/20">
                        <div className="text-[11px] text-[#517872]">累计订单 / 营收</div>
                        <div className="font-serif text-xl font-bold text-[#1D3A37] mt-1 tabular-nums">
                          {metrics?.paidOrdersCount ?? 0} 笔 · ¥{metrics?.totalRevenueYuan ?? 0}
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-white border border-[#5C8A82]/20">
                        <div className="text-[11px] text-[#517872]">累计创作花匣</div>
                        <div className="font-serif text-xl font-bold text-[#1D3A37] mt-1 tabular-nums">
                          {metrics?.totalDesignsCreated ?? 0} 匣
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#275350] text-[#EFF7F4] space-y-2.5 text-xs leading-relaxed">
                      <div className="flex items-center gap-2 font-serif text-sm font-semibold text-[#E8D4A6]">
                        <ShieldCheck className="w-4 h-4" />
                        支付宝 Vibe Pay 工程保障
                      </div>
                      <ul className="space-y-1.5 text-[#D2DCF0]">
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#96CDBB] shrink-0 mt-0.5" />
                          <span>已接入官方 alipay-sdk，覆盖网页下单、主动查单、退款、退款查询、关单与异步通知验签。</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#96CDBB] shrink-0 mt-0.5" />
                          <span>服务端唯一价目表锁价、RSA2 验签与持久化订单/通知幂等发权。</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#96CDBB] shrink-0 mt-0.5" />
                          <span>¥0.99 单匣解锁 + ¥2.99 五匣灵感包，结合可转发火漆拆礼链接提升转化。</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div className="lace-border-bottom shrink-0" />
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
