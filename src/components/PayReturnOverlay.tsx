import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, RefreshCw, Ruler, ShieldAlert, Sparkles } from 'lucide-react';
import type { AtmosphereMode, BoxConfig, FlowerStemPlacement } from '../types';
import { verifyPayReturn } from '../lib/api';
import { MonetPostcardStudio } from './MonetPostcardStudio';
import { RococoProp } from './RococoOrnaments';

interface PayReturnOverlayProps {
  userId: string;
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  pureBloomMode?: boolean;
  atmosphere?: AtmosphereMode;
  capture3D: () => string | null;
  onUpdateBox: (patch: Partial<BoxConfig>) => void;
  onOpenDossier: (tab?: 'dieline' | 'recipe' | 'gift') => void;
  onNotify: (msg: string) => void;
  onPaymentVerified: (data: {
    quotaBalance: number;
    designId: string | null;
    unlocked: boolean;
  }) => void;
  onBackToStudio: () => void;
}

type ReturnVerifyView =
  | { kind: 'loading' }
  | { kind: 'neutral'; message: string }
  | {
      kind: 'paid';
      outTradeNo: string;
      amountYuan: string;
      skuName: string;
      alipayTradeNo?: string;
    }
  | { kind: 'pending'; outTradeNo: string; amountYuan?: string; detail: string }
  | { kind: 'error'; title: string; detail: string };

/**
 * AI 网页应用收款同步回跳结果页（GET /pay/return）
 * 严格遵循安全边界：不直接采信 URL 参数判定付款成功，必须先向服务端核验签名与主动查单结果。
 */
export function PayReturnOverlay({
  userId,
  box,
  stems,
  pureBloomMode = false,
  atmosphere = 'morning',
  capture3D,
  onUpdateBox,
  onOpenDossier,
  onNotify,
  onPaymentVerified,
  onBackToStudio,
}: PayReturnOverlayProps) {
  const [view, setView] = useState<ReturnVerifyView>({ kind: 'loading' });
  const [retrying, setRetrying] = useState(false);

  const runVerify = useCallback(async () => {
    setRetrying(true);
    try {
      const res = await verifyPayReturn(window.location.search, userId);
      if (res.state === 'NEUTRAL') {
        setView({
          kind: 'neutral',
          message:
            res.message ||
            '尚未检测到待核验的支付宝回跳订单，您可直接返回纸花匣展台继续创作或下单。',
        });
        return;
      }

      if (res.state === 'PAID' && res.order) {
        onPaymentVerified({
          quotaBalance: res.quotaBalance ?? 0,
          designId: res.designId ?? null,
          unlocked: Boolean(res.unlocked),
        });
        setView({
          kind: 'paid',
          outTradeNo: res.order.outTradeNo,
          amountYuan: res.order.amountYuan,
          skuName: res.order.skuName,
          alipayTradeNo: res.order.alipayTradeNo,
        });
        return;
      }

      if (res.order) {
        setView({
          kind: 'pending',
          outTradeNo: res.order.outTradeNo,
          amountYuan: res.order.amountYuan,
          detail:
            res.state === 'CLOSED'
              ? '该笔交易已关闭，无法继续付款。'
              : '服务端暂未确认到最终入账回执。如您刚在支付宝完成付款，请稍候 2 秒点击「重新主动查单」。',
        });
        return;
      }

      setView({
        kind: 'error',
        title: '无法确认支付结果',
        detail: res.error || '订单核验未返回明确结果，请返回展台查看档案订单列表。',
      });
    } catch (err) {
      setView({
        kind: 'error',
        title: '支付结果核验未通过',
        detail:
          err instanceof Error
            ? err.message
            : '回跳参数签名或订单归属核验失败，已安全拦截。',
      });
    } finally {
      setRetrying(false);
    }
  }, [onPaymentVerified, userId]);

  useEffect(() => {
    runVerify();
  }, [runVerify]);

  return (
    <div
      role="dialog"
      aria-label="支付宝支付结果核验"
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#1B3B3A]/56 backdrop-blur-md"
    >
      <div className={`relative w-full ${view.kind === 'paid' ? 'max-w-xl' : 'max-w-md'} coffret-drawer-shell rounded-2xl p-2.5 overflow-visible max-h-[92vh] flex flex-col`}>
        <RococoProp name="waxseal" soft className="w-12 h-12 absolute -top-5 -left-4 z-30" />
        <RococoProp name="butterfly" soft className="w-14 absolute -top-5 right-8 z-30 rotate-12" />

        <div className="monet-cotton-slip rounded-xl overflow-hidden flex flex-col min-h-0">
          <div className="px-6 py-4 bg-[#F1F8F6]/90 border-b border-[#5C8A82]/18 shrink-0">
            <div className="text-[11px] font-editorial tracking-[0.22em] uppercase text-[#4B7971]">
              Papier Flora · Alipay Return
            </div>
            <h2 className="font-serif text-lg font-bold text-[#1D3A37] mt-0.5">
              支付结果服务端核验
            </h2>
          </div>

          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            {view.kind === 'loading' && (
              <div className="py-6 flex flex-col items-center text-center gap-3">
                <Loader2 className="w-8 h-8 text-[#356D65] animate-spin" />
                <div className="font-serif text-base font-semibold text-[#1D3A37]">
                  正在向服务端核验支付结果…
                </div>
                <p className="text-xs text-[#547C76] leading-relaxed">
                  同步回跳仅作支付结束提示，正在调用支付宝交易查询与签名核验确认入账状态。
                </p>
              </div>
            )}

            {view.kind === 'neutral' && (
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-4 rounded-xl bg-[#EFF7F5] border border-[#5C8A82]/25">
                  <Sparkles className="w-5 h-5 text-[#356D65] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-serif text-sm font-bold text-[#1D3A37]">
                      支付回跳核验页就绪
                    </div>
                    <p className="text-xs text-[#4C736C] leading-relaxed">{view.message}</p>
                  </div>
                </div>
              </div>
            )}

            {view.kind === 'paid' && (
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-4 rounded-xl bg-[#E8F5EF] border border-[#4E7A6B]/35">
                  <CheckCircle2 className="w-5 h-5 text-[#2F6A56] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-serif text-sm font-bold text-[#1D3A37]">
                      支付宝付款已核验入账
                    </div>
                    <p className="text-xs text-[#376357] leading-relaxed">
                      {view.skuName}（¥{view.amountYuan}）已确认完成并解锁全部 1:1 毫米刀版、鲜花配方单与赠礼海报。
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 border border-[#5C8A82]/20 p-3 text-xs space-y-1.5 text-[#3A625C]">
                  <div className="flex justify-between gap-2">
                    <span>商户订单号</span>
                    <span className="font-mono text-[#1D3A37]">{view.outTradeNo}</span>
                  </div>
                  {view.alipayTradeNo && (
                    <div className="flex justify-between gap-2">
                      <span>支付宝交易号</span>
                      <span className="font-mono text-[#1D3A37] truncate max-w-[240px]">
                        {view.alipayTradeNo}
                      </span>
                    </div>
                  )}
                </div>

                {/* 解锁即赠：高清莫奈纪念明信片即时定制与保存 */}
                <div className="rounded-xl bg-[#F7FBF9] border border-[#5C8A82]/26 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-serif text-sm font-bold text-[#1D3A37] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#C9788D]" />
                      <span>立即生成高清莫奈纪念明信片</span>
                    </div>
                    <span className="text-[10px] font-serif text-[#4E7A6B] bg-[#E8F5EF] px-2 py-0.5 rounded-full">
                      已随单解锁
                    </span>
                  </div>
                  <MonetPostcardStudio
                    box={box}
                    stems={stems}
                    pureBloomMode={pureBloomMode}
                    atmosphere={atmosphere}
                    capture3D={capture3D}
                    unlocked
                    editable
                    compact
                    onUpdateBox={onUpdateBox}
                    onNotify={onNotify}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onBackToStudio();
                    onOpenDossier('dieline');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#EBF5F2] hover:bg-[#D9ECE7] border border-[#5C8A82]/30 text-[#1D3A37] text-xs font-serif font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5 text-[#356D65]" />
                  <span>前往领取 1:1 真实毫米折盒刀版与鲜花配方单</span>
                </button>
              </div>
            )}

            {view.kind === 'pending' && (
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-4 rounded-xl bg-[#FBF5EA] border border-[#C6A266]/35">
                  <Clock className="w-5 h-5 text-[#8A6529] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-serif text-sm font-bold text-[#1D3A37]">
                      正在等待支付状态确认
                    </div>
                    <p className="text-xs text-[#6B5430] leading-relaxed">{view.detail}</p>
                    <p className="text-[11px] font-mono text-[#7C653E]">
                      订单号：{view.outTradeNo}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={retrying}
                  onClick={runVerify}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#356D65] hover:bg-[#27544E] text-white text-xs font-serif font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
                  <span>{retrying ? '正在主动查单…' : '重新主动查单核验'}</span>
                </button>
              </div>
            )}

            {view.kind === 'error' && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-[#FAF0F3] border border-[#D49FAE]/45">
                <ShieldAlert className="w-5 h-5 text-[#8E3C54] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-serif text-sm font-bold text-[#6F2A3E]">{view.title}</div>
                  <p className="text-xs text-[#7E4253] leading-relaxed">{view.detail}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onBackToStudio}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1D3A37] hover:bg-[#294E4A] text-white text-xs font-serif font-medium transition-colors cursor-pointer"
            >
              返回纸花匣 3D 展台
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
