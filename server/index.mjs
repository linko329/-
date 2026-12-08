import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { getConfig, ROOT_DIR } from './env.mjs';
import { getSkuById, listPublicSkus } from './pricing.mjs';
import {
  closeAlipayTrade,
  createVibePayCheckout,
  executeAlipayRefund,
  generateOutRequestNo,
  generateOutTradeNo,
  isPaidTradeNotification,
  queryAlipayRefundStatus,
  queryAlipayTradeStatus,
  validateNotifyBusinessFields,
  verifyAlipayParamsSignature,
} from './alipay.mjs';
import {
  addGalleryExhibitComment,
  createOrderRecord,
  getCommercialMetrics,
  getDesign,
  getOrCreateUser,
  getOrderRecord,
  isDesignUnlocked,
  listGalleryExhibits,
  listUserDesigns,
  listUserOrders,
  markOrderClosed,
  markOrderPaidIdempotent,
  normalizeAmountText,
  publishGalleryExhibit,
  recordNonPaidTradeEvent,
  recordNotifyEventOnce,
  saveDesign,
  toggleGalleryExhibitLike,
  unlockDesignWithQuota,
  upsertRefundAttempt,
} from './store.mjs';

const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendPlainText(res, statusCode, text) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function readRawBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('请求体过大，请精简数据后重试'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const raw = await readRawBody(req);
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('请求体不是合法 JSON');
  }
}

function resolveRequestOrigin(req, cfg) {
  if (cfg.explicitAppBaseUrl) return cfg.explicitAppBaseUrl;
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${cfg.port}`)
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function serveStaticFile(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    sendJson(res, 200, {
      service: 'Papier Flora API Server',
      hint: '开发模式请访问 Vite 前端 (http://localhost:5173)，或先执行 pnpm build 再访问本端口。',
    });
    return;
  }

  let safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  if (safePath === '/' || safePath === '\\' || safePath === '') {
    safePath = 'index.html';
  }
  let filePath = path.join(DIST_DIR, safePath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // 单页应用历史路由兜底（含 /pay/return 直接 GET 访问与刷新）
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';

  // 音频文件支持标准 HTTP Range（206 Partial Content），确保 iOS Safari 与手机浏览器流畅秒播与循环
  if (ext === '.mp3' || ext === '.ogg') {
    const stat = fs.statSync(filePath);
    const total = stat.size;
    const range = req.headers.range;
    if (range) {
      const match = String(range).match(/bytes=(\d*)-(\d*)/);
      const start = match && match[1] ? Number(match[1]) : 0;
      const end = match && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (start >= total || end >= total || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': mime,
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': total,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  const compressible =
    ext === '.html' ||
    ext === '.js' ||
    ext === '.css' ||
    ext === '.svg' ||
    ext === '.json' ||
    ext === '.glb';
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const useGzip = compressible && /\bgzip\b/i.test(acceptEncoding);

  const isHashedOrImmutable =
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/models/') ||
    pathname.startsWith('/audio/');
  const cacheControl =
    ext === '.html'
      ? 'no-cache'
      : isHashedOrImmutable
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=3600';

  const headers = {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
    Vary: 'Accept-Encoding',
  };
  if (useGzip) {
    headers['Content-Encoding'] = 'gzip';
  }
  res.writeHead(200, headers);
  const stream = fs.createReadStream(filePath);
  if (useGzip) {
    stream.pipe(zlib.createGzip({ level: 6 })).pipe(res);
  } else {
    stream.pipe(res);
  }
}

/**
 * 主动向支付宝网关核验订单状态并执行幂等发权
 */
async function syncOrderStatusWithAlipay(outTradeNo) {
  let order = getOrderRecord(outTradeNo);
  if (!order) return { found: false, order: null, remote: null };

  let remote = null;
  if (order.status === 'PENDING') {
    try {
      remote = await queryAlipayTradeStatus(outTradeNo);
      if (remote && remote.ok) {
        if (remote.businessState === 'PAID') {
          const amountMatched =
            !remote.totalAmount ||
            normalizeAmountText(order.amountYuan) === normalizeAmountText(remote.totalAmount);
          if (amountMatched) {
            markOrderPaidIdempotent(outTradeNo, {
              alipayTradeNo: remote.alipayTradeNo,
              buyerId: remote.buyerId || order.userId,
              paidAmountYuan: remote.totalAmount || order.amountYuan,
            });
            order = getOrderRecord(outTradeNo);
          }
        } else if (remote.businessState === 'CLOSED') {
          recordNonPaidTradeEvent(outTradeNo, 'TRADE_CLOSED');
          order = getOrderRecord(outTradeNo);
        }
      }
    } catch (err) {
      console.warn('[Alipay Active Query]', err.message);
    }
  }
  return { found: true, order, remote };
}

async function handleApi(req, res, url) {
  const method = req.method || 'GET';
  const pathname = url.pathname;
  const cfg = getConfig();

  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      service: 'Papier Flora · 纸花匣',
      payMode: cfg.payMode,
      envType: cfg.envType,
      requestedPayMode: cfg.requestedPayMode,
      hasAlipayCreds: cfg.hasAlipayCreds,
      notifyConfigured: Boolean(cfg.notifyUrl),
      skus: listPublicSkus(),
      metrics: getCommercialMetrics(),
    });
  }

  if (method === 'GET' && pathname === '/api/user/state') {
    const userId = url.searchParams.get('userId') || 'guest_atelier';
    const user = getOrCreateUser(userId);
    return sendJson(res, 200, {
      ok: true,
      user: {
        userId: user.userId,
        quotaBalance: user.quotaBalance,
        unlockedDesignIds: user.unlockedDesignIds || [],
        unlockedCount: (user.unlockedDesignIds || []).length,
      },
      designs: listUserDesigns(user.userId),
      orders: listUserOrders(user.userId),
      metrics: getCommercialMetrics(),
    });
  }

  // 保存或更新花匣设计档案
  if (method === 'POST' && pathname === '/api/designs') {
    const body = await readJsonBody(req);
    const userId = String(body.userId || 'guest_atelier').slice(0, 64);
    getOrCreateUser(userId);

    const existing = body.id ? getDesign(String(body.id)) : null;
    const designId = existing
      ? existing.id
      : `pf_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;

    const now = new Date().toISOString();
    const saved = saveDesign({
      id: designId,
      userId,
      title: String(body.title || '未命名法式花匣').slice(0, 48),
      structure: String(body.structure || 'hex_hatbox'),
      structureName: String(body.structureName || '法式圆形抱抱桶'),
      dimensionsLabel: String(body.dimensionsLabel || '144 × 124 × 132 mm'),
      stemCount: Number(body.stemCount || 0),
      estimatedCostYuan: Number(body.estimatedCostYuan || 0),
      paperHex: String(body.paperHex || '#76A49A'),
      snapshot: body.snapshot || null,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    });

    return sendJson(res, 200, {
      ok: true,
      design: {
        ...saved,
        unlocked: isDesignUnlocked(userId, saved.id),
      },
      metrics: getCommercialMetrics(),
    });
  }

  // 使用 5 次灵感包余额即时解锁当前花匣
  const quotaUnlockMatch = pathname.match(/^\/api\/designs\/([^/]+)\/unlock-with-quota$/);
  if (method === 'POST' && quotaUnlockMatch) {
    const designId = decodeURIComponent(quotaUnlockMatch[1]);
    const body = await readJsonBody(req);
    const userId = String(body.userId || 'guest_atelier').slice(0, 64);
    const result = unlockDesignWithQuota(userId, designId);
    if (!result.ok) {
      return sendJson(res, 400, result);
    }
    return sendJson(res, 200, {
      ok: true,
      designId,
      unlocked: true,
      quotaBalance: result.quotaBalance,
      metrics: getCommercialMetrics(),
    });
  }

  // 创建支付宝 AI 网页应用收款订单（alipay.trade.page.pay POST 表单，严格服务端计价）
  if (method === 'POST' && pathname === '/api/pay/create') {
    const body = await readJsonBody(req);
    const userId = String(body.userId || 'guest_atelier').slice(0, 64);
    const sku = getSkuById(body.skuId);
    if (!sku) {
      return sendJson(res, 400, { ok: false, error: '无效的商品套餐 ID' });
    }
    const designId = body.designId ? String(body.designId) : null;
    if (designId && !getDesign(designId)) {
      return sendJson(res, 404, { ok: false, error: '关联的花匣档案不存在，请先保存设计' });
    }

    getOrCreateUser(userId);
    const outTradeNo = generateOutTradeNo();
    const requestOrigin = resolveRequestOrigin(req, cfg);
    const returnUrl = `${requestOrigin}/pay/return`;

    const order = createOrderRecord({
      outTradeNo,
      userId,
      designId,
      skuId: sku.skuId,
      skuName: sku.name,
      amountYuan: sku.priceYuan,
      quotaGrant: sku.quotaGrant,
      payMode: cfg.payMode,
      envType: cfg.envType,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });

    const checkout = await createVibePayCheckout({
      order,
      sku,
      returnUrl,
    });

    return sendJson(res, 200, {
      ok: true,
      order,
      checkout,
    });
  }

  // 同步回跳页核验接口：先验证同步回跳签名（如存在）与订单归属，再以服务端主动查单或已验签通知结果为准
  if (method === 'GET' && pathname === '/api/pay/return-verify') {
    const rawParams = Object.fromEntries(url.searchParams.entries());
    const outTradeNo = String(rawParams.out_trade_no || rawParams.outTradeNo || '').trim();
    const requestUserId = String(rawParams.userId || '').trim();

    if (!outTradeNo) {
      return sendJson(res, 200, {
        ok: true,
        state: 'NEUTRAL',
        message: '未检测到待核验的支付宝回跳订单，您可直接返回纸花匣展台继续创作或下单。',
      });
    }

    // 同步回跳如带有支付宝签名，必须先通过官方 SDK 验签，绝不信任伪造或篡改参数
    const verifyParams = { ...rawParams };
    delete verifyParams.userId;
    if (verifyParams.sign) {
      const signResult = verifyAlipayParamsSignature(verifyParams);
      if (!signResult.ok) {
        return sendJson(res, 400, {
          ok: false,
          state: 'INVALID_SIGNATURE',
          error: '同步回跳参数验签未通过，已拒绝直接采信页面参数',
        });
      }
    }

    const existingOrder = getOrderRecord(outTradeNo);
    if (!existingOrder) {
      return sendJson(res, 404, {
        ok: false,
        state: 'NOT_FOUND',
        error: '未找到对应的商户订单记录',
      });
    }

    // 若无支付宝签名，则校验订单归属当前浏览器用户会话，防任意篡改订单号探测
    if (!verifyParams.sign && requestUserId && existingOrder.userId !== requestUserId) {
      return sendJson(res, 403, {
        ok: false,
        state: 'FORBIDDEN',
        error: '该订单不属于当前访客会话，无法查验',
      });
    }

    // 同步回跳参数不作为支付成功依据，强制通过服务端 alipay.trade.query 主动确认
    const { order, remote } = await syncOrderStatusWithAlipay(outTradeNo);
    const user = getOrCreateUser(order.userId);
    const unlocked = order.designId ? isDesignUnlocked(order.userId, order.designId) : false;

    const state =
      order.status === 'PAID'
        ? 'PAID'
        : order.status === 'CLOSED'
        ? 'CLOSED'
        : order.status === 'REFUNDED'
        ? 'REFUNDED'
        : remote?.businessState || 'PENDING_PAYMENT';

    return sendJson(res, 200, {
      ok: true,
      state,
      order,
      designId: order.designId,
      unlocked,
      quotaBalance: user.quotaBalance,
      alipayTradeStatus: remote?.tradeStatus || order.lastAlipayTradeStatus || '',
      metrics: getCommercialMetrics(),
    });
  }

  // 主动查单（alipay.trade.query）
  const payStatusMatch = pathname.match(/^\/api\/pay\/status\/([^/]+)$/);
  if (method === 'GET' && payStatusMatch) {
    const outTradeNo = decodeURIComponent(payStatusMatch[1]);
    const { found, order, remote } = await syncOrderStatusWithAlipay(outTradeNo);
    if (!found || !order) {
      return sendJson(res, 404, { ok: false, error: '订单不存在' });
    }

    const user = getOrCreateUser(order.userId);
    const unlocked = order.designId ? isDesignUnlocked(order.userId, order.designId) : false;
    const businessState =
      order.status === 'PAID'
        ? 'PAID'
        : order.status === 'CLOSED'
        ? 'CLOSED'
        : order.status === 'REFUNDED'
        ? 'REFUNDED'
        : remote?.businessState || 'PENDING_PAYMENT';

    return sendJson(res, 200, {
      ok: true,
      businessState,
      alipayTradeStatus: remote?.tradeStatus || '',
      order,
      designId: order.designId,
      unlocked,
      quotaBalance: user.quotaBalance,
      metrics: getCommercialMetrics(),
    });
  }

  // 交易关闭（alipay.trade.close）：关闭未付款交易
  if (method === 'POST' && pathname === '/api/pay/close') {
    const body = await readJsonBody(req);
    const outTradeNo = String(body.outTradeNo || '').trim();
    const order = getOrderRecord(outTradeNo);
    if (!order) {
      return sendJson(res, 404, { ok: false, error: '订单不存在' });
    }
    if (order.status === 'PAID') {
      return sendJson(res, 400, { ok: false, error: '该订单已支付，无法关闭交易' });
    }

    const closeRes = await closeAlipayTrade(outTradeNo, order.alipayTradeNo || '');
    if (!closeRes.ok) {
      return sendJson(res, 400, { ok: false, error: closeRes.subMsg || '关闭交易失败' });
    }

    const localRes = markOrderClosed(outTradeNo, String(body.reason || '用户取消未支付订单'));
    return sendJson(res, 200, {
      ok: true,
      order: localRes.order,
      gatewayResult: closeRes,
      metrics: getCommercialMetrics(),
    });
  }

  // 禁止在支付宝沙箱/生产模式下调用任何伪造付款旁路
  if (method === 'POST' && pathname === '/api/pay/sandbox/confirm') {
    return sendJson(res, 403, {
      ok: false,
      error: '已启用支付宝官方收银台验签链路，禁止使用本地模拟确认接口，请在支付宝收银台完成付款并经主动查单或异步通知核验',
    });
  }

  // 支付宝异步通知 Webhook（严格解析 application/x-www-form-urlencoded 原始表单参数）
  if (method === 'POST' && pathname === '/api/pay/alipay/notify') {
    const raw = await readRawBody(req);
    const params = Object.fromEntries(new URLSearchParams(raw).entries());

    const signCheck = verifyAlipayParamsSignature(params);
    if (!signCheck.ok) {
      console.warn('[Alipay Notify] 验签失败:', signCheck.reason);
      return sendPlainText(res, 400, 'fail');
    }

    const order = getOrderRecord(params.out_trade_no);
    if (!order || !validateNotifyBusinessFields({ order, params, config: signCheck.config })) {
      console.warn('[Alipay Notify] 业务字段核验未通过:', {
        out_trade_no: params.out_trade_no || '',
        trade_status: params.trade_status || '',
      });
      return sendPlainText(res, 400, 'fail');
    }

    const isPaid = isPaidTradeNotification(params);
    const inserted = recordNotifyEventOnce({
      notifyId: params.notify_id,
      tradeNo: params.trade_no,
      outTradeNo: params.out_trade_no,
      tradeStatus: params.trade_status,
      eventType: isPaid ? 'PAYMENT' : params.out_biz_no ? 'REFUND_OR_BIZ' : 'TRADE_STATUS',
    });
    if (!inserted) {
      return sendPlainText(res, 200, 'success');
    }

    if (isPaid) {
      const result = markOrderPaidIdempotent(params.out_trade_no, {
        alipayTradeNo: params.trade_no,
        buyerId: params.buyer_id || params.buyer_open_id || '',
        paidAmountYuan: params.total_amount,
      });
      if (!result.ok) {
        console.error('[Alipay Notify] 履约幂等入账未通过:', result.error);
        return sendPlainText(res, 400, 'fail');
      }
    } else {
      // 退款、关单、待付等非付款成功通知绝不标记订单已支付
      recordNonPaidTradeEvent(params.out_trade_no, params.trade_status, {
        outBizNo: params.out_biz_no,
      });
    }

    return sendPlainText(res, 200, 'success');
  }

  // 统一收单交易退款（alipay.trade.refund）
  if (method === 'POST' && pathname === '/api/pay/refund') {
    const body = await readJsonBody(req);
    const outTradeNo = String(body.outTradeNo || '').trim();
    const reason = String(body.reason || '用户申请退款（纸花匣售后保障）').slice(0, 80);
    const order = getOrderRecord(outTradeNo);
    if (!order) {
      return sendJson(res, 404, { ok: false, error: '订单不存在' });
    }
    if (order.status !== 'PAID') {
      return sendJson(res, 400, { ok: false, error: '仅已支付订单支持申请退款' });
    }

    const requestedAmount = body.refundAmountYuan ? normalizeAmountText(body.refundAmountYuan) : order.amountYuan;
    if (!requestedAmount) {
      return sendJson(res, 400, { ok: false, error: '退款金额格式非法' });
    }

    // 同一次退款重试复用原 out_request_no，新退款生成唯一新编号
    const existingPending = (order.refunds || []).find(
      (r) => r.status === 'PENDING_CONFIRM' && r.refundAmountYuan === requestedAmount
    );
    const outRequestNo =
      String(body.outRequestNo || '').trim() ||
      existingPending?.outRequestNo ||
      generateOutRequestNo(outTradeNo);

    const gatewayRefund = await executeAlipayRefund({
      order,
      refundAmountYuan: requestedAmount,
      outRequestNo,
      reason,
    });

    const result = upsertRefundAttempt(outTradeNo, {
      outRequestNo,
      refundAmountYuan: gatewayRefund.refundAmountYuan,
      reason,
      status: gatewayRefund.refundConfirmed ? 'REFUND_SUCCESS' : 'PENDING_CONFIRM',
      fundChange: gatewayRefund.fundChange,
    });
    if (!result.ok) {
      return sendJson(res, 400, result);
    }

    return sendJson(res, 200, {
      ok: true,
      refundConfirmed: gatewayRefund.refundConfirmed,
      outRequestNo,
      fundChange: gatewayRefund.fundChange,
      order: result.order,
      designId: result.order.designId,
      unlocked: result.order.designId
        ? isDesignUnlocked(result.order.userId, result.order.designId)
        : false,
      quotaBalance: result.quotaBalance,
      metrics: getCommercialMetrics(),
    });
  }

  // 统一收单交易退款查询（alipay.trade.fastpay.refund.query）
  if (method === 'GET' && pathname === '/api/pay/refund-query') {
    const outTradeNo = String(url.searchParams.get('outTradeNo') || '').trim();
    const outRequestNo = String(url.searchParams.get('outRequestNo') || '').trim();
    if (!outTradeNo || !outRequestNo) {
      return sendJson(res, 400, { ok: false, error: '缺少 outTradeNo 或 outRequestNo 参数' });
    }
    const order = getOrderRecord(outTradeNo);
    if (!order) {
      return sendJson(res, 404, { ok: false, error: '订单不存在' });
    }

    const q = await queryAlipayRefundStatus({
      outTradeNo,
      tradeNo: order.alipayTradeNo || '',
      outRequestNo,
    });

    let updatedOrder = order;
    let quotaBalance = getOrCreateUser(order.userId).quotaBalance;
    if (q.ok && q.refundSuccess) {
      const saved = upsertRefundAttempt(outTradeNo, {
        outRequestNo,
        refundAmountYuan: q.refundAmount || order.amountYuan,
        reason: order.refundReason || '退款查询确认成功',
        status: 'REFUND_SUCCESS',
        fundChange: 'Y',
      });
      if (saved.ok) {
        updatedOrder = saved.order;
        quotaBalance = saved.quotaBalance;
      }
    }

    return sendJson(res, 200, {
      ok: true,
      refundSuccess: q.refundSuccess,
      refundStatus: q.refundStatus,
      outRequestNo,
      order: updatedOrder,
      quotaBalance,
      metrics: getCommercialMetrics(),
    });
  }

  // 永恒花房 · 莫奈公共花廊（查询展品 + 累计减碳统计）
  if (method === 'GET' && pathname === '/api/gallery') {
    const userId = String(url.searchParams.get('userId') || '').trim();
    const data = listGalleryExhibits(userId);
    return sendJson(res, 200, {
      ok: true,
      exhibits: data.exhibits,
      stats: data.stats,
    });
  }

  // 永恒花房 · 一键公开展出花匣到莫奈花廊
  if (method === 'POST' && pathname === '/api/gallery/publish') {
    const body = await readJsonBody(req);
    const result = publishGalleryExhibit(body);
    return sendJson(res, 200, {
      ok: true,
      exhibit: result.exhibit,
      stats: result.stats,
    });
  }

  // 永恒花房 · 花廊展品真实点赞（防刷重复切换）
  if (method === 'POST' && /^\/api\/gallery\/[^/]+\/like$/.test(pathname)) {
    const exhibitId = decodeURIComponent(pathname.split('/')[3] || '');
    const body = await readJsonBody(req);
    const result = toggleGalleryExhibitLike(exhibitId, body.userId);
    if (!result) {
      return sendJson(res, 404, { ok: false, error: '该展品不存在或已撤展' });
    }
    return sendJson(res, 200, { ok: true, ...result });
  }

  // 永恒花房 · 花廊展品真实留言与花艺祝福
  if (method === 'POST' && /^\/api\/gallery\/[^/]+\/comment$/.test(pathname)) {
    const exhibitId = decodeURIComponent(pathname.split('/')[3] || '');
    const body = await readJsonBody(req);
    const result = addGalleryExhibitComment(exhibitId, {
      author: body.author,
      text: body.text,
    });
    if (!result) {
      return sendJson(res, 404, { ok: false, error: '该展品不存在或已撤展' });
    }
    if (result.error) {
      return sendJson(res, 400, { ok: false, error: result.error });
    }
    return sendJson(res, 200, { ok: true, ...result });
  }

  return sendJson(res, 404, { ok: false, error: `未知接口：${method} ${pathname}` });
}

const cfg = getConfig();
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }
    serveStaticFile(req, res, url.pathname);
  } catch (err) {
    console.error('[Papier Flora Server Error]', err);
    if (!res.headersSent) {
      sendJson(res, 500, { ok: false, error: err.message || '服务内部异常，请稍后重试' });
    }
  }
});

server.listen(cfg.port, '0.0.0.0', () => {
  console.log(
    `[纸花匣 Papier Flora] 服务已启动: http://0.0.0.0:${cfg.port} | 支付模式: ${cfg.payMode} (${cfg.envType})`
  );
});
