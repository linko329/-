import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './env.mjs';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(ROOT_DIR, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export function normalizeAmountText(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  const match = text.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  return `${BigInt(match[1]).toString()}.${(match[2] || '').padEnd(2, '0')}`;
}

export function parseAmountCents(value) {
  const normalized = normalizeAmountText(value);
  if (!normalized) return null;
  const [yuan, fen] = normalized.split('.');
  return Number(BigInt(yuan) * 100n + BigInt(fen));
}

export function formatCentsToYuan(cents) {
  const safe = Math.max(0, Math.round(Number(cents) || 0));
  const yuan = Math.floor(safe / 100);
  const fen = String(safe % 100).padStart(2, '0');
  return `${yuan}.${fen}`;
}

function createSeededGallery() {
  return [
    {
      id: 'ex_monet_001',
      collectorNo: 'PF-2026-0001',
      title: '睡莲晨雾 · 致初见',
      authorName: '林溪 · 吉维尼馆藏',
      caption: '截取莫奈莲池的一缕青碧晨光，不枯萎、不耗冷链，愿案头常有静谧清光。',
      structure: 'hex_hatbox',
      structureName: '法式圆形抱抱桶',
      atmosphere: 'morning',
      paperHex: '#7EA99F',
      accentHex: '#D994A3',
      stemCount: 17,
      carbonSavedKg: 3.4,
      sealed: true,
      presetId: 'giverny_mist',
      snapshot: null,
      thumbnailDataUrl: '/art/exhibit-monet.webp',
      likes: 28,
      likedBy: [],
      comments: [
        {
          id: 'cm_01',
          author: '苏晚',
          text: '青碧抱抱桶配粉芍药太莫奈了，转成明信片发给异地闺蜜她直接设成壁纸！',
          createdAt: '2026-12-06T09:20:00.000Z',
        },
        {
          id: 'cm_02',
          author: '阿泽',
          text: '比起 7 天就枯掉的真花，这种带碳减排编号的永恒展品更有纪念意义。',
          createdAt: '2026-12-07T06:15:00.000Z',
        },
      ],
      createdAt: '2026-12-06T08:00:00.000Z',
    },
    {
      id: 'ex_noel_002',
      collectorNo: 'PF-2026-0002',
      title: '巴黎圣诞炉火 · Noël',
      authorName: 'Claire · 冬日策展',
      caption: '波尔多红金条纹花匣盛放诺贝松、冬青红果与朱顶红，把暖冬炉火永久封存。',
      structure: 'hex_hatbox',
      structureName: '法式圆形抱抱桶',
      atmosphere: 'christmas',
      paperHex: '#7A2036',
      accentHex: '#E0BD74',
      stemCount: 15,
      carbonSavedKg: 3.8,
      sealed: true,
      presetId: 'noel_paris',
      snapshot: null,
      thumbnailDataUrl: '/art/exhibit-noel.webp',
      likes: 21,
      likedBy: [],
      comments: [
        {
          id: 'cm_03',
          author: '小棠',
          text: '红金配色配双面花边明信片绝了，圣诞夜直接发火漆链接给朋友拆！',
          createdAt: '2026-12-07T11:30:00.000Z',
        },
      ],
      createdAt: '2026-12-06T12:30:00.000Z',
    },
    {
      id: 'ex_bridal_003',
      collectorNo: 'PF-2026-0003',
      title: '纯花蜜桃拿铁 · Ladurée',
      authorName: '念安 · 纪念日私藏',
      caption: '全花头无叶满匣，拿铁大丽花与蜜桃康乃馨相拥，留住这一天的温柔刻度。',
      structure: 'arch_window',
      structureName: '法式云朵手捧花束',
      atmosphere: 'golden',
      paperHex: '#EDE4D6',
      accentHex: '#C9788D',
      stemCount: 16,
      carbonSavedKg: 3.5,
      sealed: true,
      presetId: 'pure_monet_blooms',
      snapshot: null,
      thumbnailDataUrl: '/art/exhibit-pure.webp',
      likes: 16,
      likedBy: [],
      comments: [
        {
          id: 'cm_04',
          author: '周屿',
          text: '照着里面的花市配方去花市买真花，才花了 90 块，花店同款要 298！',
          createdAt: '2026-12-07T14:05:00.000Z',
        },
      ],
      createdAt: '2026-12-07T04:10:00.000Z',
    },
    {
      id: 'ex_dusk_004',
      collectorNo: 'PF-2026-0004',
      title: '暮夜紫鸢尾 · 塞纳星光',
      authorName: '知微 · 夜游画廊',
      caption: '蓝调暮夜下的一束鸢尾与白蝶兰，送给跨时区也能准时收到的晚安。',
      structure: 'tote',
      structureName: '法式丝带手提鲜花袋',
      atmosphere: 'dusk',
      paperHex: '#354A63',
      accentHex: '#92A8D8',
      stemCount: 14,
      carbonSavedKg: 3.1,
      sealed: true,
      presetId: 'giverny_mist',
      snapshot: null,
      thumbnailDataUrl: '/art/exhibit-dusk.webp',
      likes: 14,
      likedBy: [],
      comments: [],
      createdAt: '2026-12-07T10:00:00.000Z',
    },
  ];
}

function createEmptyStore() {
  return {
    users: {},
    designs: {},
    orders: {},
    processedTradeNos: {},
    notifyEvents: {},
    gallery: createSeededGallery(),
  };
}

function ensureStoreFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(createEmptyStore(), null, 2), 'utf8');
  }
}

let cache = null;

function loadStore() {
  if (cache) return cache;
  ensureStoreFile();
  try {
    const text = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(text);
    cache = {
      users: parsed.users || {},
      designs: parsed.designs || {},
      orders: parsed.orders || {},
      processedTradeNos: parsed.processedTradeNos || {},
      notifyEvents: parsed.notifyEvents || {},
      gallery:
        Array.isArray(parsed.gallery) && parsed.gallery.length > 0
          ? parsed.gallery.map((item) => {
              if (!item.thumbnailDataUrl) {
                if (item.id === 'ex_monet_001') return { ...item, thumbnailDataUrl: '/art/exhibit-monet.webp' };
                if (item.id === 'ex_noel_002') return { ...item, thumbnailDataUrl: '/art/exhibit-noel.webp' };
                if (item.id === 'ex_bridal_003') return { ...item, thumbnailDataUrl: '/art/exhibit-pure.webp' };
                if (item.id === 'ex_dusk_004') return { ...item, thumbnailDataUrl: '/art/exhibit-dusk.webp' };
              }
              return item;
            })
          : createSeededGallery(),
    };
  } catch {
    cache = createEmptyStore();
  }
  return cache;
}

function persistStore() {
  ensureStoreFile();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(cache, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function getOrCreateUser(userId) {
  const store = loadStore();
  const safeId = String(userId || 'guest_atelier').slice(0, 64);
  if (!store.users[safeId]) {
    store.users[safeId] = {
      userId: safeId,
      quotaBalance: 0,
      unlockedDesignIds: [],
      createdAt: new Date().toISOString(),
    };
    persistStore();
  }
  return store.users[safeId];
}

export function saveDesign(design) {
  const store = loadStore();
  store.designs[design.id] = design;
  persistStore();
  return design;
}

export function getDesign(designId) {
  const store = loadStore();
  return store.designs[designId] || null;
}

export function listUserDesigns(userId) {
  const store = loadStore();
  const user = getOrCreateUser(userId);
  const unlockedSet = new Set(user.unlockedDesignIds || []);
  return Object.values(store.designs)
    .filter((d) => d.userId === user.userId)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
    .slice(0, 24)
    .map((d) => ({
      id: d.id,
      title: d.title,
      structure: d.structure,
      structureName: d.structureName,
      dimensionsLabel: d.dimensionsLabel,
      stemCount: d.stemCount,
      estimatedCostYuan: d.estimatedCostYuan,
      paperHex: d.paperHex,
      unlocked: unlockedSet.has(d.id),
      createdAt: d.createdAt,
      updatedAt: d.updatedAt || d.createdAt,
      snapshot: d.snapshot,
    }));
}

export function isDesignUnlocked(userId, designId) {
  const user = getOrCreateUser(userId);
  return (user.unlockedDesignIds || []).includes(designId);
}

export function unlockDesignWithQuota(userId, designId) {
  const store = loadStore();
  const user = getOrCreateUser(userId);
  const design = store.designs[designId];
  if (!design) {
    return { ok: false, error: '未找到对应的花匣档案' };
  }
  if (user.unlockedDesignIds.includes(designId)) {
    return { ok: true, alreadyUnlocked: true, quotaBalance: user.quotaBalance };
  }
  if (user.quotaBalance <= 0) {
    return { ok: false, error: '当前可用灵感包余额不足，请先购买解锁' };
  }
  user.quotaBalance -= 1;
  user.unlockedDesignIds.push(designId);
  persistStore();
  return { ok: true, alreadyUnlocked: false, quotaBalance: user.quotaBalance };
}

export function createOrderRecord(order) {
  const store = loadStore();
  store.orders[order.outTradeNo] = {
    ...order,
    refundedCents: 0,
    refunds: [],
  };
  persistStore();
  return store.orders[order.outTradeNo];
}

export function getOrderRecord(outTradeNo) {
  const store = loadStore();
  return store.orders[outTradeNo] || null;
}

export function listUserOrders(userId) {
  const store = loadStore();
  return Object.values(store.orders)
    .filter((o) => o.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 24);
}

/**
 * 持久化异步通知事件幂等记录（基于 notify_id / 交易事件复合键）
 * @returns {boolean} true 表示首次写入，false 表示重复通知
 */
export function recordNotifyEventOnce({ notifyId, tradeNo, outTradeNo, tradeStatus, eventType }) {
  const store = loadStore();
  const key = notifyId
    ? `nid:${notifyId}`
    : `evt:${outTradeNo || ''}:${tradeNo || ''}:${tradeStatus || ''}:${eventType || ''}`;
  if (store.notifyEvents[key]) {
    return false;
  }
  store.notifyEvents[key] = {
    notifyId: notifyId || null,
    tradeNo: tradeNo || null,
    outTradeNo: outTradeNo || null,
    tradeStatus: tradeStatus || null,
    eventType: eventType || 'TRADE',
    receivedAt: new Date().toISOString(),
  };
  persistStore();
  return true;
}

export function recordNonPaidTradeEvent(outTradeNo, tradeStatus, detail = {}) {
  const store = loadStore();
  const order = store.orders[outTradeNo];
  if (!order) return null;
  order.lastAlipayTradeStatus = tradeStatus;
  order.lastEventAt = new Date().toISOString();
  if (tradeStatus === 'TRADE_CLOSED' && order.status === 'PENDING') {
    order.status = 'CLOSED';
    order.closedAt = order.lastEventAt;
  }
  if (detail.outBizNo) {
    order.lastRefundNotifyBizNo = detail.outBizNo;
  }
  persistStore();
  return order;
}

export function markOrderClosed(outTradeNo, reason = '商户关闭未支付订单') {
  const store = loadStore();
  const order = store.orders[outTradeNo];
  if (!order) return { ok: false, error: '订单不存在' };
  if (order.status === 'PAID') {
    return { ok: false, error: '订单已支付，无法关闭交易（如需退回请走退款流程）' };
  }
  if (order.status === 'CLOSED') {
    return { ok: true, idempotentHit: true, order };
  }
  order.status = 'CLOSED';
  order.closedAt = new Date().toISOString();
  order.closeReason = reason;
  persistStore();
  return { ok: true, idempotentHit: false, order };
}

export function markOrderPaidIdempotent(outTradeNo, { alipayTradeNo, buyerId, paidAmountYuan } = {}) {
  const store = loadStore();
  const order = store.orders[outTradeNo];
  if (!order) {
    return { ok: false, error: '订单不存在' };
  }

  if (order.status === 'PAID') {
    const user = getOrCreateUser(order.userId);
    return { ok: true, idempotentHit: true, order, quotaBalance: user.quotaBalance };
  }

  if (order.status === 'REFUNDED' || order.status === 'CLOSED') {
    return { ok: false, error: '订单已关闭或已退款，无法再次支付入账' };
  }

  if (paidAmountYuan !== undefined && paidAmountYuan !== null && String(paidAmountYuan).trim() !== '') {
    const expectedAmount = normalizeAmountText(order.amountYuan);
    const actualAmount = normalizeAmountText(paidAmountYuan);
    if (!expectedAmount || !actualAmount || expectedAmount !== actualAmount) {
      return { ok: false, error: '实付金额与服务端订单金额不一致，已拒绝发权' };
    }
  }

  const tradeKey = alipayTradeNo || `LOCAL_${outTradeNo}`;
  if (store.processedTradeNos[tradeKey]) {
    const user = getOrCreateUser(order.userId);
    return { ok: true, idempotentHit: true, order, quotaBalance: user.quotaBalance };
  }

  const user = getOrCreateUser(order.userId);
  order.status = 'PAID';
  order.alipayTradeNo = tradeKey;
  order.buyerId = buyerId || order.userId;
  order.paidAt = new Date().toISOString();
  store.processedTradeNos[tradeKey] = outTradeNo;

  const alreadyUnlocked = order.designId
    ? user.unlockedDesignIds.includes(order.designId)
    : true;

  if (order.skuId === 'pack_5') {
    if (order.designId && !alreadyUnlocked) {
      user.unlockedDesignIds.push(order.designId);
      user.quotaBalance += Math.max(0, (order.quotaGrant || 5) - 1);
    } else {
      user.quotaBalance += order.quotaGrant || 5;
    }
  } else if (order.designId && !alreadyUnlocked) {
    user.unlockedDesignIds.push(order.designId);
  }

  persistStore();
  return { ok: true, idempotentHit: false, order, quotaBalance: user.quotaBalance };
}

export function upsertRefundAttempt(outTradeNo, { outRequestNo, refundAmountYuan, reason, status, fundChange }) {
  const store = loadStore();
  const order = store.orders[outTradeNo];
  if (!order) return { ok: false, error: '订单不存在' };
  if (!Array.isArray(order.refunds)) order.refunds = [];

  const refundCents = parseAmountCents(refundAmountYuan);
  const orderCents = parseAmountCents(order.amountYuan);
  if (refundCents === null || orderCents === null || refundCents <= 0) {
    return { ok: false, error: '退款金额格式无效' };
  }

  let rec = order.refunds.find((r) => r.outRequestNo === outRequestNo);
  const confirmedOtherCents = order.refunds
    .filter((r) => r.outRequestNo !== outRequestNo && r.status === 'REFUND_SUCCESS')
    .reduce((sum, r) => sum + (parseAmountCents(r.refundAmountYuan) || 0), 0);

  if (confirmedOtherCents + refundCents > orderCents) {
    return { ok: false, error: '累计退款金额超出原订单实付金额，已拦截' };
  }

  const now = new Date().toISOString();
  if (!rec) {
    rec = {
      outRequestNo,
      refundAmountYuan: formatCentsToYuan(refundCents),
      reason,
      status: status || 'PENDING_CONFIRM',
      fundChange: fundChange || null,
      createdAt: now,
      updatedAt: now,
    };
    order.refunds.push(rec);
  } else {
    rec.status = status || rec.status;
    rec.fundChange = fundChange ?? rec.fundChange;
    rec.updatedAt = now;
  }

  if (rec.status === 'REFUND_SUCCESS') {
    rec.confirmedAt = rec.confirmedAt || now;
    const totalConfirmedCents = order.refunds
      .filter((r) => r.status === 'REFUND_SUCCESS')
      .reduce((sum, r) => sum + (parseAmountCents(r.refundAmountYuan) || 0), 0);
    order.refundedCents = totalConfirmedCents;
    if (totalConfirmedCents >= orderCents && order.status !== 'REFUNDED') {
      order.status = 'REFUNDED';
      order.refundedAt = now;
      order.refundReason = reason;
      const user = getOrCreateUser(order.userId);
      if (order.designId) {
        user.unlockedDesignIds = user.unlockedDesignIds.filter((id) => id !== order.designId);
      }
      if (order.skuId === 'pack_5') {
        const grantedLeft = Math.max(0, (order.quotaGrant || 5) - 1);
        user.quotaBalance = Math.max(0, user.quotaBalance - grantedLeft);
      }
    }
  }

  persistStore();
  const user = getOrCreateUser(order.userId);
  return { ok: true, order, refundRecord: rec, quotaBalance: user.quotaBalance };
}

export function markOrderRefunded(outTradeNo, reason = '用户申请售后退款（纸花匣保障）', outRequestNo = '') {
  const order = getOrderRecord(outTradeNo);
  if (!order) return { ok: false, error: '订单不存在' };
  const reqNo = outRequestNo || `RF_${outTradeNo}`;
  return upsertRefundAttempt(outTradeNo, {
    outRequestNo: reqNo,
    refundAmountYuan: order.amountYuan,
    reason,
    status: 'REFUND_SUCCESS',
    fundChange: 'Y',
  });
}

export function getCommercialMetrics() {
  const store = loadStore();
  const allOrders = Object.values(store.orders);
  const paidOrders = allOrders.filter((o) => o.status === 'PAID');
  const uniqueBuyers = new Set(paidOrders.map((o) => o.buyerId || o.userId));
  const totalRevenueCents = paidOrders.reduce((sum, o) => sum + (parseAmountCents(o.amountYuan) || 0), 0);
  const totalRevenueYuan = totalRevenueCents / 100;
  const allDesigns = Object.values(store.designs);
  const estimatedInfraCostYuan = allDesigns.length * 0.01;
  const grossMarginPercent =
    totalRevenueYuan > 0
      ? Math.max(0, Math.min(99.5, ((totalRevenueYuan - estimatedInfraCostYuan) / totalRevenueYuan) * 100))
      : 98.4;

  return {
    totalDesignsCreated: allDesigns.length,
    paidOrdersCount: paidOrders.length,
    uniquePaidUsers: uniqueBuyers.size,
    totalRevenueYuan: Number(totalRevenueYuan.toFixed(2)),
    estimatedInfraCostYuan: Number(estimatedInfraCostYuan.toFixed(2)),
    grossMarginPercent: Number(grossMarginPercent.toFixed(1)),
  };
}

export function getGalleryStats() {
  const store = loadStore();
  const list = store.gallery || [];
  const totalLikes = list.reduce((sum, item) => sum + (Number(item.likes) || 0), 0);
  const totalComments = list.reduce(
    (sum, item) => sum + (Array.isArray(item.comments) ? item.comments.length : 0),
    0
  );
  const totalCarbonSavedKg = Number(
    list.reduce((sum, item) => sum + (Number(item.carbonSavedKg) || 3.2), 0).toFixed(1)
  );
  return {
    totalExhibits: list.length,
    totalLikes,
    totalComments,
    totalCarbonSavedKg,
  };
}

export function listGalleryExhibits(viewerUserId = '') {
  const store = loadStore();
  const list = (store.gallery || [])
    .slice()
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .map((item) => ({
      id: item.id,
      collectorNo: item.collectorNo,
      title: item.title,
      authorName: item.authorName,
      caption: item.caption,
      structure: item.structure,
      structureName: item.structureName,
      atmosphere: item.atmosphere || 'morning',
      paperHex: item.paperHex || '#7EA99F',
      accentHex: item.accentHex || '#D994A3',
      stemCount: item.stemCount || 12,
      carbonSavedKg: Number(item.carbonSavedKg || 3.2),
      sealed: Boolean(item.sealed),
      presetId: item.presetId || null,
      snapshot: item.snapshot || null,
      thumbnailDataUrl: item.thumbnailDataUrl || '',
      likes: Number(item.likes) || 0,
      likedByMe: Boolean(viewerUserId && Array.isArray(item.likedBy) && item.likedBy.includes(viewerUserId)),
      comments: Array.isArray(item.comments) ? item.comments : [],
      createdAt: item.createdAt,
    }));
  return {
    exhibits: list,
    stats: getGalleryStats(),
  };
}

export function publishGalleryExhibit(payload) {
  const store = loadStore();
  if (!Array.isArray(store.gallery)) {
    store.gallery = createSeededGallery();
  }
  const seq = store.gallery.length + 1;
  const collectorNo = `PF-2026-${String(seq).padStart(4, '0')}`;
  const stemCount = Math.max(1, Number(payload.stemCount) || 12);
  const carbonSavedKg = Number((2.2 + stemCount * 0.09).toFixed(1));
  const safeThumb =
    typeof payload.thumbnailDataUrl === 'string' &&
    payload.thumbnailDataUrl.startsWith('data:image/') &&
    payload.thumbnailDataUrl.length < 360000
      ? payload.thumbnailDataUrl
      : '';

  const exhibit = {
    id: `ex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    collectorNo,
    userId: String(payload.userId || 'guest_atelier').slice(0, 64),
    title: String(payload.title || '莫奈花园纸花匣').trim().slice(0, 36),
    authorName: String(payload.authorName || '匿名策展人').trim().slice(0, 24),
    caption: String(payload.caption || '永不凋谢的一匣零碳花信。').trim().slice(0, 140),
    structure: payload.structure || 'hex_hatbox',
    structureName: String(payload.structureName || '法式圆形抱抱桶').slice(0, 24),
    atmosphere: payload.atmosphere || 'morning',
    paperHex: String(payload.paperHex || '#7EA99F').slice(0, 16),
    accentHex: String(payload.accentHex || '#D994A3').slice(0, 16),
    stemCount,
    carbonSavedKg,
    sealed: Boolean(payload.sealed),
    presetId: null,
    snapshot: payload.snapshot || null,
    thumbnailDataUrl: safeThumb,
    likes: 1,
    likedBy: payload.userId ? [String(payload.userId)] : [],
    comments: [],
    createdAt: new Date().toISOString(),
  };

  store.gallery.unshift(exhibit);
  if (store.gallery.length > 60) {
    store.gallery = store.gallery.slice(0, 60);
  }
  persistStore();
  return {
    exhibit: {
      ...exhibit,
      likedByMe: true,
    },
    stats: getGalleryStats(),
  };
}

export function toggleGalleryExhibitLike(exhibitId, userId) {
  const store = loadStore();
  const target = (store.gallery || []).find((item) => item.id === exhibitId);
  if (!target) return null;
  if (!Array.isArray(target.likedBy)) target.likedBy = [];
  const uid = String(userId || 'guest_atelier').slice(0, 64);
  const idx = target.likedBy.indexOf(uid);
  let likedByMe = false;
  if (idx >= 0) {
    target.likedBy.splice(idx, 1);
    target.likes = Math.max(0, (Number(target.likes) || 0) - 1);
    likedByMe = false;
  } else {
    target.likedBy.push(uid);
    target.likes = (Number(target.likes) || 0) + 1;
    likedByMe = true;
  }
  persistStore();
  return {
    id: target.id,
    likes: target.likes,
    likedByMe,
    stats: getGalleryStats(),
  };
}

export function addGalleryExhibitComment(exhibitId, { author, text }) {
  const store = loadStore();
  const target = (store.gallery || []).find((item) => item.id === exhibitId);
  if (!target) return null;
  const cleanText = String(text || '').trim().slice(0, 140);
  if (!cleanText) return { error: '请写下一点祝福或点评再发送' };
  const cleanAuthor = String(author || '逛展访客').trim().slice(0, 20) || '逛展访客';
  if (!Array.isArray(target.comments)) target.comments = [];
  const comment = {
    id: `cm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    author: cleanAuthor,
    text: cleanText,
    createdAt: new Date().toISOString(),
  };
  target.comments.push(comment);
  if (target.comments.length > 50) {
    target.comments = target.comments.slice(-50);
  }
  persistStore();
  return {
    id: target.id,
    comment,
    comments: target.comments,
    stats: getGalleryStats(),
  };
}
