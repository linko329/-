import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { CheckoutPayload, PayMode, PricingSku } from '../types';
import { closePayOrder, queryPayOrderStatus } from '../lib/api';
import { RococoProp } from './RococoOrnaments';

interface PayModalProps {
  open: boolean;
  skus: PricingSku[];
  selectedSkuId: 'single_unlock' | 'pack_5';
  onSelectSku: (skuId: 'single_unlock' | 'pack_5') => void;
  quotaBalance: number;
  payMode: PayMode;
  checkout: CheckoutPayload | null;
  creatingOrder: boolean;
  onStartOrder: (skuId: 'single_unlock' | 'pack_5') => void;
  onUseQuota: () => void;
  onPaymentConfirmed: (data: {
    quotaBalance: number;
    designId: string | null;
    unlocked: boolean;
  }) => void;
  onOrderClosed?: () => void;
  onClose: () => void;
}

/**
 * 官方 SDK 规范：alipay.trade.page.pay 返回 HTML <form> 字符串，
 * 前端必须将其挂载到隐藏 DOM 并调用 form.submit() 提交跳转支付宝收银台，严禁直接赋值 window.location.href。
 * 修复：
 * 1. 不再挂载全屏白底遮罩（避免浏览器 BFCache 点“返回”时整屏白屏卡死）；
 * 2. 电脑端默认在新标签页（target="_blank"）打开支付宝收银台，不想付款直接关闭标签页即可回到原展台；
 * 3. 手机端在当前页无遮罩提交，并在 pageshow 时自动清理临时表单确保返回畅通。
 */
function cleanupAlipaySubmitForms() {
  document.querySelectorAll('[data-alipay-submit-form="1"]').forEach((el) => el.remove());
}

function submitAlipayPaymentHtml(paymentHtml: string, openInNewTab: boolean) {
  cleanupAlipaySubmitForms();
  const container = document.createElement('div');
  container.setAttribute('data-alipay-submit-form', '1');
  container.style.display = 'none';
  container.innerHTML = paymentHtml;
  document.body.appendChild(container);
  const form = container.querySelector('form');
  if (form) {
    if (openInNewTab) {
      form.setAttribute('target', '_blank');
    } else {
      form.removeAttribute('target');
    }
    form.submit();
  }
  if (openInNewTab) {
    window.setTimeout(cleanupAlipaySubmitForms, 1500);
  }
}

export function PayModal({
  open,
  skus,
  selectedSkuId,
  onSelectSku,
  quotaBalance,
  payMode,
  checkout,
  creatingOrder,
  onStartOrder,
  onUseQuota,
  onPaymentConfirmed,
  onOrderClosed,
  onClose,
}: PayModalProps) {
  const [closingOrder, setClosingOrder] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checkingRemote, setCheckingRemote] = useState(false);
  const [launchedCashier, setLaunchedCashier] = useState(false);

  const isMobileBrowser =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

  useEffect(() => {
    const onPageShow = () => cleanupAlipaySubmitForms();
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setClosingOrder(false);
      setCheckingRemote(false);
      setLaunchedCashier(false);
      cleanupAlipaySubmitForms();
    }
  }, [open]);

  // 电脑端新标签页打开支付宝后，切回本页时自动静默查一次单
  useEffect(() => {
    if (!open || !launchedCashier || !checkout?.outTradeNo) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        queryPayOrderStatus(checkout.outTradeNo)
          .then((res) => {
            if (res.order.status === 'PAID' || res.businessState === 'PAID') {
              onPaymentConfirmed({
                quotaBalance: res.quotaBalance,
                designId: res.designId,
                unlocked: res.unlocked,
              });
            }
          })
          .catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [checkout?.outTradeNo, launchedCashier, onPaymentConfirmed, open]);

  const handleSubmitPageForm = (forceSameTab = false) => {
    if (!checkout?.paymentHtml) return;
    setErrorMsg(null);
    const openInNewTab = !forceSameTab && !isMobileBrowser;
    setLaunchedCashier(true);
    submitAlipayPaymentHtml(checkout.paymentHtml, openInNewTab);
  };

  const handleCloseUnpaidOrder = async () => {
    if (!checkout) return;
    setClosingOrder(true);
    setErrorMsg(null);
    try {
      await closePayOrder(checkout.outTradeNo, '用户在收银台主动关闭未支付订单');
      onOrderClosed?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '关闭未支付订单失败');
    } finally {
      setClosingOrder(false);
    }
  };

  const handleCheckRemoteStatus = async () => {
    if (!checkout) return;
    setCheckingRemote(true);
    setErrorMsg(null);
    try {
      const res = await queryPayOrderStatus(checkout.outTradeNo);
      if (res.order.status === 'PAID' || res.businessState === 'PAID') {
        onPaymentConfirmed({
          quotaBalance: res.quotaBalance,
          designId: res.designId,
          unlocked: res.unlocked,
        });
      } else if (res.order.status === 'CLOSED' || res.businessState === 'CLOSED') {
        setErrorMsg('该笔订单已关闭，请重新发起支付');
      } else {
        setErrorMsg('暂未查到支付宝入账结果（当前状态：待付款），完成付款后再点一次即可自动解锁');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '主动查单失败');
    } finally {
      setCheckingRemote(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#1B3B3A]/60 overflow-y-auto overscroll-contain"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg max-h-[90dvh] coffret-drawer-shell rounded-2xl p-2 sm:p-2.5 overflow-visible my-auto flex flex-col"
          >
            <RococoProp name="waxseal" soft className="hidden sm:block w-12 h-12 absolute -top-5 -left-4 z-30" />
            <RococoProp name="butterfly" soft className="hidden sm:block w-14 absolute -top-5 right-10 z-30 rotate-12" />

            <div className="monet-cotton-slip rounded-xl overflow-hidden flex flex-col max-h-[calc(90dvh-20px)]">
              <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#F1F8F6]/90 border-b border-[#5C8A82]/18 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#1D3A37]">
                    永恒花房 · 馆藏封存与全套交付
                  </h3>
                  <p className="text-[11px] text-[#547C76] mt-0.5">
                    永久入驻玻璃展柜 · 零碳编号证书 · 高清双面明信片 · 1:1 实体刀版（支付宝官方收款）
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭收银台"
                  className="w-8 h-8 rounded-full hover:bg-[#E2F2ED] flex items-center justify-center text-[#3B6660] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain">
                {quotaBalance > 0 && !checkout && (
                  <div className="p-3.5 rounded-xl bg-[#E9F2EE] border border-[#6A9384]/30 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-serif font-bold text-[#2F594C]">
                        策展通行证余量：{quotaBalance} 次
                      </div>
                      <div className="text-[11px] text-[#4A7668] mt-0.5">
                        可直接抵扣 1 次，立即封存入柜并带走全部交付物
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onUseQuota}
                      className="px-3.5 py-2 rounded-lg bg-[#4A7668] hover:bg-[#3A6054] text-white text-xs font-medium shrink-0 cursor-pointer"
                    >
                      抵扣封存
                    </button>
                  </div>
                )}

                {!checkout ? (
                  <>
                    <div className="space-y-2.5">
                      {skus.map((sku) => {
                        const active = selectedSkuId === sku.skuId;
                        return (
                          <button
                            key={sku.skuId}
                            type="button"
                            onClick={() => onSelectSku(sku.skuId)}
                            className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                              active
                                ? 'border-[#356D65] bg-[#EBF6F3] shadow-xs'
                                : 'border-[#5C8A82]/22 bg-white hover:border-[#447C73]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-serif text-base font-bold text-[#1D3A37]">
                                    {sku.name}
                                  </span>
                                  {sku.badge && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#356D65] text-white">
                                      {sku.badge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#517872] mt-1 leading-relaxed">
                                  {sku.description}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-serif text-2xl font-bold text-[#2D5F58] tabular-nums">
                                  ¥{sku.priceYuan}
                                </div>
                                <div className="text-[11px] text-[#759C95] line-through tabular-nums">
                                  ¥{sku.originalPriceYuan}
                                </div>
                              </div>
                            </div>

                            <ul className="mt-3 pt-2.5 border-t border-[#5C8A82]/14 space-y-1 text-xs text-[#355E58]">
                              {sku.highlights.map((h, i) => (
                                <li key={i} className="flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-[#4E7A6B] shrink-0" />
                                  <span>{h}</span>
                                </li>
                              ))}
                            </ul>
                          </button>
                        );
                      })}
                    </div>

                    {errorMsg && (
                      <div className="p-3 rounded-lg bg-[#FAF0F3] text-[#8A465A] text-xs border border-[#D49FAE]/40">
                        {errorMsg}
                      </div>
                    )}

                    {/* 支付宝付款方式明确展示区（等待用户确认前往支付宝付款） */}
                    <div className="space-y-2">
                      <div className="text-xs font-serif font-semibold text-[#2E5953]">
                        选择支付方式
                      </div>
                      <div className="p-3.5 rounded-xl border-2 border-[#1677FF] bg-[#F2F7FF] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[#1677FF] text-white flex items-center justify-center font-bold text-lg shrink-0 shadow-xs">
                            支
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-[#16324F]">
                                支付宝（Alipay）
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#1677FF]/12 text-[#1677FF] text-[10px] font-medium">
                                官方推荐
                              </span>
                            </div>
                            <p className="text-[11px] text-[#4C6885] mt-0.5 truncate">
                              支持电脑网页扫码付款与手机浏览器 H5 快捷支付
                            </p>
                          </div>
                        </div>
                        <span
                          aria-label="已选择支付宝付款"
                          className="w-5 h-5 rounded-full bg-[#1677FF] text-white flex items-center justify-center shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>

                    <div className="pt-1 flex items-center justify-between text-xs text-[#476E68]">
                      <span>订单应付总额（服务端锁价）</span>
                      <span className="font-serif text-2xl font-bold text-[#1677FF] tabular-nums">
                        ¥{skus.find((s) => s.skuId === selectedSkuId)?.priceYuan || '0.99'}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={creatingOrder}
                      onClick={() => onStartOrder(selectedSkuId)}
                      className="w-full py-3 px-5 rounded-xl bg-[#1677FF] hover:bg-[#0D62DE] text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
                    >
                      {creatingOrder ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          正在向服务端创建支付宝订单...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          确认并使用支付宝付款（¥
                          {skus.find((s) => s.skuId === selectedSkuId)?.priceYuan || '0.99'}）
                        </>
                      )}
                    </button>
                  </>
                ) : checkout.checkoutType === 'page_form' && checkout.paymentHtml ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-[#F2F6FD] border border-[#1677FF]/25 space-y-2 text-xs text-[#264B47]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#1677FF]">
                          {payMode === 'alipay_sandbox'
                            ? '已生成支付宝沙箱官方收银台表单'
                            : '已生成支付宝官方网页收银台表单'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#1677FF]/12 text-[#1677FF] text-[10px] font-medium">
                          {payMode === 'alipay_sandbox' ? '沙箱联调' : '正式收单'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#3B625C]">
                        <span>商户订单号</span>
                        <span className="font-mono font-semibold text-[#1D3A37]">
                          {checkout.outTradeNo}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#3B625C]">
                        <span>服务端锁定应付金额</span>
                        <span className="font-serif text-xl font-bold text-[#1677FF] tabular-nums">
                          ¥{checkout.amountYuan}
                        </span>
                      </div>
                      <p className="pt-2 border-t border-[#1677FF]/15 text-[11px] text-[#466D67] leading-relaxed">
                        {isMobileBrowser
                          ? '点击下方按钮将跳转支付宝官方收银台；若取消付款，直接点浏览器返回即可回到主展台。'
                          : '点击下方按钮将在新标签页打开支付宝官方收银台，本页保持原样；若暂不付款直接关掉新标签页即可回到主展台！'}
                      </p>
                    </div>

                    {launchedCashier && !isMobileBrowser && (
                      <div className="p-3 rounded-xl bg-[#E8F5EF] border border-[#4E7A6B]/30 text-[11px] text-[#285649] leading-relaxed">
                        已在新标签页打开支付宝收银台。付完款切回本页会自动查单并开启<strong>立体火漆信封赠礼</strong>；如果暂不付款，直接点右下角返回主展台即可。
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSubmitPageForm(false)}
                      className="w-full py-3 rounded-xl bg-[#1677FF] hover:bg-[#0D62DE] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>
                        {launchedCashier
                          ? `重新打开支付宝收银台（¥${checkout.amountYuan}）`
                          : `前往支付宝收银台付款（¥${checkout.amountYuan}）`}
                      </span>
                    </button>

                    {!isMobileBrowser && launchedCashier && (
                      <button
                        type="button"
                        onClick={() => handleSubmitPageForm(true)}
                        className="w-full text-center text-[11px] text-[#527C75] hover:text-[#1D3A37] underline cursor-pointer"
                      >
                        如果浏览器拦截了新标签页，点此在当前页直接跳转
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={checkingRemote}
                        onClick={handleCheckRemoteStatus}
                        className="py-2.5 px-3 rounded-xl bg-[#2D5F58] hover:bg-[#224A45] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                      >
                        {checkingRemote ? '正在主动查单…' : '已付款，立即核验解锁'}
                      </button>
                      <button
                        type="button"
                        disabled={closingOrder}
                        onClick={handleCloseUnpaidOrder}
                        className="py-2.5 px-3 rounded-xl bg-[#EFF7F5] hover:bg-[#E1EFEA] border border-[#5C8A82]/28 text-[#365E58] text-xs font-medium cursor-pointer disabled:opacity-60"
                      >
                        {closingOrder ? '正在关单…' : '取消订单并返回'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full py-2 px-3 rounded-xl text-xs text-[#4C736C] hover:text-[#1D3A37] hover:bg-[#EFF7F5] transition-colors cursor-pointer"
                    >
                      先不付款，直接返回主界面
                    </button>

                    {errorMsg && (
                      <div className="p-3 rounded-lg bg-[#FAF0F3] text-[#8A465A] text-xs border border-[#D49FAE]/40">
                        {errorMsg}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-[#F2F6FD] border border-[#1677FF]/25 space-y-2 text-xs text-[#264B47]">
                      <p className="font-semibold text-sm text-[#1677FF]">
                        已生成支付宝官方收银台（{payMode === 'nowpay' ? '即刻收直连' : 'AI 网页应用收款'}）
                      </p>
                      <p>订单号：{checkout.outTradeNo} · 金额：¥{checkout.amountYuan}</p>
                    </div>

                    {checkout.payUrl && (
                      <a
                        href={checkout.payUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-3 rounded-xl bg-[#1677FF] hover:bg-[#0D62DE] text-white text-sm font-medium flex items-center justify-center gap-2"
                      >
                        <ExternalLink className="w-4 h-4" />
                        前往支付宝官方收银台付款
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={checkingRemote}
                      onClick={handleCheckRemoteStatus}
                      className="w-full py-2.5 rounded-xl bg-[#2D5F58] text-white text-xs font-medium cursor-pointer"
                    >
                      {checkingRemote ? '正在向支付宝网关对账...' : '已完成付款，立即核验解锁'}
                    </button>

                    {errorMsg && (
                      <div className="p-3 rounded-lg bg-[#FAF0F3] text-[#8A465A] text-xs">{errorMsg}</div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#618A83]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#4E7A6B]" />
                  <span>服务端锁价 · 官方 SDK RSA2 验签 · 支持订单查询与售后退款</span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
