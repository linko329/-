import crypto from 'node:crypto';
import { AlipaySdk } from 'alipay-sdk';
import { getConfig } from './env.mjs';
import { normalizeAmountText, parseAmountCents } from './store.mjs';

let cachedSdk = null;
let cachedSdkKey = '';

function detectPrivateKeyType(rawKey) {
  const text = String(rawKey || '').trim();
  if (/BEGIN\s+PRIVATE\s+KEY/i.test(text)) return 'PKCS8';
  if (/BEGIN\s+RSA\s+PRIVATE\s+KEY/i.test(text)) return 'PKCS1';
  const clean = text.replace(/\s+/g, '');
  const wrapped = clean.match(/.{1,64}/g)?.join('\n') || clean;
  try {
    crypto.createPrivateKey(`-----BEGIN RSA PRIVATE KEY-----\n${wrapped}\n-----END RSA PRIVATE KEY-----`);
    return 'PKCS1';
  } catch {
    try {
      crypto.createPrivateKey(`-----BEGIN PRIVATE KEY-----\n${wrapped}\n-----END PRIVATE KEY-----`);
      return 'PKCS8';
    } catch {
      return 'PKCS1';
    }
  }
}

function getAlipaySdkForConfig(cfg) {
  if (!cfg.hasAlipayCreds || !cfg.alipayAppId || !cfg.alipayPrivateKey || !cfg.alipayPublicKey) {
    throw new Error('支付宝运行时凭据未就绪，请检查项目沙箱或生产环境变量配置');
  }

  const fingerprint = `${cfg.envType}|${cfg.alipayAppId}|${cfg.alipayGateway}|${cfg.alipayPrivateKey.length}|${cfg.alipayPublicKey.length}`;
  if (cachedSdk && cachedSdkKey === fingerprint) {
    return cachedSdk;
  }

  // 自动识别 PKCS#1（非 Java）与 PKCS#8（Java）私钥格式，由官方 SDK 内部包装
  const keyType = detectPrivateKeyType(cfg.alipayPrivateKey);
  cachedSdk = new AlipaySdk({
    appId: cfg.alipayAppId,
    privateKey: cfg.alipayPrivateKey,
    alipayPublicKey: cfg.alipayPublicKey,
    gateway: cfg.alipayGateway,
    signType: 'RSA2',
    keyType,
    camelcase: false,
    timeout: 12000,
  });
  cachedSdkKey = fingerprint;
  return cachedSdk;
}

export function resolveRuntimeConfigByAppId(appId) {
  const cfg = getConfig();
  if (!cfg.hasAlipayCreds) return null;
  if (appId && String(appId).trim() !== cfg.alipayAppId) {
    return null;
  }
  return cfg;
}

export function generateOutTradeNo() {
  const ts = Date.now().toString();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PF${ts}${rand}`;
}

export function generateOutRequestNo(outTradeNo) {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RF${String(outTradeNo || '').slice(-10)}${Date.now().toString().slice(-6)}${rand}`;
}

/**
 * AI 网页应用收款唯一默认下单接口：alipay.trade.page.pay
 * 电脑网页与手机浏览器/H5 均走 pageExec('alipay.trade.page.pay', 'POST', requestOptions) 返回自动提交 HTML 表单。
 */
export async function createVibePayCheckout({ order, sku, returnUrl }) {
  const cfg = getConfig();
  const normalizedAmount = normalizeAmountText(order.amountYuan);
  if (!normalizedAmount) {
    throw new Error('订单金额格式非法，必须为精确到分的十进制元金额');
  }

  const effectiveReturnUrl = returnUrl || `${cfg.appBaseUrl}/pay/return`;

  if (cfg.payMode === 'alipay_sandbox' || cfg.payMode === 'alipay_basic') {
    const alipaySdk = getAlipaySdkForConfig(cfg);
    const requestOptions = {
      returnUrl: effectiveReturnUrl,
      bizContent: {
        out_trade_no: order.outTradeNo,
        total_amount: normalizedAmount,
        subject: `纸花匣 Papier Flora - ${sku.name}`,
        product_code: 'FAST_INSTANT_TRADE_PAY',
      },
    };
    // notify_url 为可选参数：仅当显式配置了公网 HTTP/HTTPS 地址时传入，未配置时省略并由服务端主动查单兜底
    if (cfg.notifyUrl) {
      requestOptions.notifyUrl = cfg.notifyUrl;
    }

    const paymentHtml = alipaySdk.pageExec(
      'alipay.trade.page.pay',
      'POST',
      requestOptions
    );

    if (typeof paymentHtml !== 'string' || !paymentHtml.includes('<form')) {
      throw new Error('支付宝页面支付表单生成失败，请检查运行时配置');
    }

    return {
      payMode: cfg.payMode,
      envType: cfg.envType,
      checkoutType: 'page_form',
      paymentHtml,
      outTradeNo: order.outTradeNo,
      amountYuan: normalizedAmount,
      skuName: sku.name,
      returnUrl: effectiveReturnUrl,
      notifyConfigured: Boolean(cfg.notifyUrl),
    };
  }

  if (cfg.payMode === 'nowpay') {
    const outProductId =
      sku.skuId === 'pack_5' ? cfg.nowpayProductPack5 : cfg.nowpayProductSingle;
    if (!outProductId) {
      throw new Error(
        '已启用 PAY_MODE=nowpay，但未配置即刻收商品 ID（ALIPAY_NOWPAY_PRODUCT_SINGLE / PACK5）'
      );
    }
    const alipaySdk = getAlipaySdkForConfig(cfg);
    const bizContent = {
      out_product_id: outProductId,
      out_order_no: order.outTradeNo,
      user_id: order.userId,
      return_url: effectiveReturnUrl,
    };
    const reqParams = { bizContent };
    if (cfg.notifyUrl) reqParams.notifyUrl = cfg.notifyUrl;
    const node = await alipaySdk.exec('alipay.aipay.nowpaydirect.purchase.create', reqParams);
    if (node.code !== '10000') {
      throw new Error(`即刻收下单失败：${node.sub_msg || node.msg || '未知错误'}`);
    }
    return {
      payMode: 'nowpay',
      envType: cfg.envType,
      checkoutType: 'redirect',
      payUrl: node.purchase_url || node.pay_url || '',
      outTradeNo: order.outTradeNo,
      amountYuan: normalizedAmount,
      skuName: sku.name,
      returnUrl: effectiveReturnUrl,
    };
  }

  throw new Error('当前未检测到有效的支付宝沙箱或生产配置，请先完成配置准备');
}

/**
 * 统一收单交易查询：alipay.trade.query
 * 显式映射业务状态，待支付或交易尚未落库（ACQ.TRADE_NOT_EXIST）不抛 500。
 */
export async function queryAlipayTradeStatus(outTradeNo, tradeNo = '') {
  const cfg = getConfig();
  if (cfg.payMode !== 'alipay_sandbox' && cfg.payMode !== 'alipay_basic') {
    return null;
  }
  const alipaySdk = getAlipaySdkForConfig(cfg);
  const bizContent = tradeNo ? { trade_no: tradeNo } : { out_trade_no: outTradeNo };
  const result = await alipaySdk.exec('alipay.trade.query', { bizContent });

  if (result.code === '10000') {
    const tradeStatus = String(result.trade_status || '');
    const businessState =
      {
        TRADE_SUCCESS: 'PAID',
        TRADE_FINISHED: 'PAID',
        WAIT_BUYER_PAY: 'PENDING_PAYMENT',
        TRADE_CLOSED: 'CLOSED',
      }[tradeStatus] || 'UNKNOWN';

    return {
      ok: true,
      businessState,
      tradeStatus,
      alipayTradeNo: result.trade_no || '',
      outTradeNo: result.out_trade_no || outTradeNo,
      buyerId: result.buyer_user_id || result.buyer_open_id || '',
      totalAmount: normalizeAmountText(result.total_amount),
      sendPayDate: result.send_pay_date || '',
    };
  }

  // 用户刚跳往收银台尚未扫码/登录时，支付宝会返回 ACQ.TRADE_NOT_EXIST，此时应视为待支付而非系统异常
  if (result.sub_code === 'ACQ.TRADE_NOT_EXIST') {
    return {
      ok: true,
      businessState: 'PENDING_PAYMENT',
      tradeStatus: 'WAIT_BUYER_PAY',
      alipayTradeNo: '',
      outTradeNo,
      buyerId: '',
      totalAmount: null,
      subCode: result.sub_code,
      subMsg: result.sub_msg || '交易尚未在收银台创建',
    };
  }

  return {
    ok: false,
    businessState: 'UNKNOWN',
    tradeStatus: '',
    code: result.code,
    subCode: result.sub_code || '',
    subMsg: result.sub_msg || result.msg || '查询返回未知状态',
  };
}

/**
 * 统一收单交易退款：alipay.trade.refund
 * 严格定点数金额校验，按 out_request_no 幂等防重；区分 fund_change=Y 与需后续查单确认。
 */
export async function executeAlipayRefund({ order, refundAmountYuan, outRequestNo, reason }) {
  const cfg = getConfig();
  const normalizedRefund = normalizeAmountText(refundAmountYuan || order.amountYuan);
  const refundCents = parseAmountCents(normalizedRefund);
  const orderCents = parseAmountCents(order.amountYuan);
  if (refundCents === null || orderCents === null || refundCents <= 0) {
    throw new Error('退款金额格式无效');
  }
  const alreadyRefundedCents = Number(order.refundedCents || 0);
  if (alreadyRefundedCents + refundCents > orderCents) {
    throw new Error('累计退款金额不能超过原订单实付金额');
  }

  if (cfg.payMode !== 'alipay_sandbox' && cfg.payMode !== 'alipay_basic') {
    throw new Error('当前支付模式不支持支付宝网关退款');
  }

  const alipaySdk = getAlipaySdkForConfig(cfg);
  const bizContent = {
    out_trade_no: order.outTradeNo,
    refund_amount: normalizedRefund,
    refund_reason: reason || '用户申请退款（纸花匣售后保障）',
    out_request_no: outRequestNo,
  };
  if (order.alipayTradeNo && !String(order.alipayTradeNo).startsWith('LOCAL_')) {
    bizContent.trade_no = order.alipayTradeNo;
  }

  const result = await alipaySdk.exec('alipay.trade.refund', { bizContent });
  if (result.code !== '10000') {
    throw new Error(`支付宝退款受理失败：${result.sub_msg || result.msg || '未知错误'}`);
  }

  const fundChange = String(result.fund_change || '').toUpperCase();
  return {
    refundedByGateway: true,
    outRequestNo,
    refundAmountYuan: normalizedRefund,
    fundChange,
    refundConfirmed: fundChange === 'Y',
    refundFee: normalizeAmountText(result.refund_fee) || normalizedRefund,
    alipayTradeNo: result.trade_no || order.alipayTradeNo || '',
  };
}

/**
 * 统一收单交易退款查询：alipay.trade.fastpay.refund.query
 * 仅 refund_status === 'REFUND_SUCCESS' 表示退款成功。
 */
export async function queryAlipayRefundStatus({ outTradeNo, tradeNo = '', outRequestNo }) {
  if (!outRequestNo) {
    throw new Error('查询退款状态必须提供 out_request_no');
  }
  const cfg = getConfig();
  if (cfg.payMode !== 'alipay_sandbox' && cfg.payMode !== 'alipay_basic') {
    throw new Error('当前支付模式不支持支付宝退款查询');
  }

  const alipaySdk = getAlipaySdkForConfig(cfg);
  const bizContent = {
    out_request_no: outRequestNo,
    ...(tradeNo ? { trade_no: tradeNo } : { out_trade_no: outTradeNo }),
  };
  const result = await alipaySdk.exec('alipay.trade.fastpay.refund.query', { bizContent });
  if (result.code !== '10000') {
    return {
      ok: false,
      refundSuccess: false,
      refundStatus: 'UNKNOWN',
      outRequestNo,
      subCode: result.sub_code || '',
      subMsg: result.sub_msg || result.msg || '退款查询失败',
    };
  }

  const refundStatus = String(result.refund_status || 'UNKNOWN');
  return {
    ok: true,
    refundSuccess: refundStatus === 'REFUND_SUCCESS',
    refundStatus,
    outTradeNo: result.out_trade_no || outTradeNo,
    outRequestNo: result.out_request_no || outRequestNo,
    refundAmount: normalizeAmountText(result.refund_amount),
    totalAmount: normalizeAmountText(result.total_amount),
  };
}

/**
 * 统一收单交易关闭：alipay.trade.close
 * 用于关闭未付款交易（关闭后不可继续支付）。
 */
export async function closeAlipayTrade(outTradeNo, tradeNo = '') {
  const cfg = getConfig();
  if (cfg.payMode !== 'alipay_sandbox' && cfg.payMode !== 'alipay_basic') {
    throw new Error('当前支付模式不支持支付宝交易关闭');
  }

  const alipaySdk = getAlipaySdkForConfig(cfg);
  const bizContent = tradeNo ? { trade_no: tradeNo } : { out_trade_no: outTradeNo };
  const result = await alipaySdk.exec('alipay.trade.close', { bizContent });

  if (result.code === '10000') {
    return {
      ok: true,
      closed: true,
      outTradeNo: result.out_trade_no || outTradeNo,
      alipayTradeNo: result.trade_no || '',
    };
  }

  // 若用户在收银台尚未生成交易，本地也可安全关闭该待付订单
  if (result.sub_code === 'ACQ.TRADE_NOT_EXIST') {
    return {
      ok: true,
      closed: true,
      notCreatedInAlipay: true,
      outTradeNo,
      subCode: result.sub_code,
      subMsg: result.sub_msg || '支付宝侧尚未创建交易，已直接关闭本地订单',
    };
  }

  return {
    ok: false,
    closed: false,
    outTradeNo,
    subCode: result.sub_code || '',
    subMsg: result.sub_msg || result.msg || '关闭交易失败',
  };
}

/**
 * 使用当前安装的 alipay-sdk@4.14.0 的 checkNotifySignV2(params) 执行官方验签
 * 验签前按 params.app_id 匹配本地运行时支付配置，不信任未配置或错配的 app_id。
 */
export function verifyAlipayParamsSignature(params) {
  if (!params || !params.sign) return { ok: false, reason: '缺少签名参数' };
  const cfg = resolveRuntimeConfigByAppId(params.app_id);
  if (!cfg) {
    return { ok: false, reason: '通知 app_id 与当前运行时支付配置不匹配' };
  }
  try {
    const alipaySdk = getAlipaySdkForConfig(cfg);
    if (typeof alipaySdk.checkNotifySignV2 !== 'function') {
      throw new Error('当前 alipay-sdk 版本缺少 checkNotifySignV2 方法');
    }
    const passed = Boolean(alipaySdk.checkNotifySignV2(params));
    return { ok: passed, config: cfg, reason: passed ? '' : '支付宝 RSA2 验签未通过' };
  } catch (err) {
    return { ok: false, reason: err.message || '验签执行异常' };
  }
}

export function validateNotifyBusinessFields({ order, params, config }) {
  if (!order || !params || !config) return false;
  if (String(params.app_id || '').trim() !== config.alipayAppId) return false;
  if (String(params.out_trade_no || '').trim() !== order.outTradeNo) return false;

  const expectedAmount = normalizeAmountText(order.amountYuan);
  const actualAmount = normalizeAmountText(params.total_amount);
  if (!expectedAmount || !actualAmount || expectedAmount !== actualAmount) return false;

  // 若运行时配置显式存在 sellerId / sellerEmail，则必须与通知中的归属字段一致
  if (config.alipaySellerId || config.alipaySellerEmail) {
    const sellerMatched = Boolean(
      (config.alipaySellerId && String(params.seller_id || '').trim() === config.alipaySellerId) ||
        (config.alipaySellerEmail &&
          String(params.seller_email || '').trim() === config.alipaySellerEmail)
    );
    if (!sellerMatched) return false;
  }

  return true;
}

export function isPaidTradeNotification(params) {
  const paidStatus =
    params.trade_status === 'TRADE_SUCCESS' || params.trade_status === 'TRADE_FINISHED';
  return Boolean(paidStatus && !params.out_biz_no && !params.gmt_refund && !params.refund_fee);
}
