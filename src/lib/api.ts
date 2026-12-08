import type {
  AtmosphereMode,
  BoxStructureId,
  CheckoutPayload,
  CommercialMetrics,
  DesignSnapshot,
  GalleryComment,
  GalleryExhibit,
  GalleryStats,
  OrderRecord,
  PayMode,
  PricingSku,
  SavedDesignSummary,
} from '../types';

const USER_STORAGE_KEY = 'papierflora_atelier_uid';

export function getOrCreateLocalUserId(): string {
  try {
    const existing = localStorage.getItem(USER_STORAGE_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `pf_u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(USER_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'guest_atelier';
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({ ok: false, error: '服务返回异常' }));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export async function fetchHealth() {
  return requestJson<{
    ok: true;
    service: string;
    payMode: PayMode;
    envType?: 'sandbox' | 'production' | 'unconfigured';
    requestedPayMode: string;
    hasAlipayCreds: boolean;
    notifyConfigured?: boolean;
    skus: PricingSku[];
    metrics: CommercialMetrics;
  }>('/api/health');
}

export async function fetchUserState(userId: string) {
  return requestJson<{
    ok: true;
    user: {
      userId: string;
      quotaBalance: number;
      unlockedDesignIds: string[];
      unlockedCount: number;
    };
    designs: SavedDesignSummary[];
    orders: OrderRecord[];
    metrics: CommercialMetrics;
  }>(`/api/user/state?userId=${encodeURIComponent(userId)}`);
}

export async function saveDesignSnapshot(payload: {
  id?: string | null;
  userId: string;
  title: string;
  structure: string;
  structureName: string;
  dimensionsLabel: string;
  stemCount: number;
  estimatedCostYuan: number;
  paperHex: string;
  snapshot: DesignSnapshot;
}) {
  return requestJson<{
    ok: true;
    design: SavedDesignSummary;
    metrics: CommercialMetrics;
  }>('/api/designs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function unlockDesignWithQuota(userId: string, designId: string) {
  return requestJson<{
    ok: true;
    designId: string;
    unlocked: boolean;
    quotaBalance: number;
    metrics: CommercialMetrics;
  }>(`/api/designs/${encodeURIComponent(designId)}/unlock-with-quota`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export async function createPayOrder(payload: {
  userId: string;
  skuId: 'single_unlock' | 'pack_5';
  designId?: string | null;
  isMobile: boolean;
}) {
  return requestJson<{
    ok: true;
    order: OrderRecord;
    checkout: CheckoutPayload;
  }>('/api/pay/create', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function confirmSandboxOrder(outTradeNo: string, buyerAlias?: string) {
  return requestJson<{
    ok: true;
    idempotentHit: boolean;
    order: OrderRecord;
    designId: string | null;
    unlocked: boolean;
    quotaBalance: number;
    metrics: CommercialMetrics;
  }>('/api/pay/sandbox/confirm', {
    method: 'POST',
    body: JSON.stringify({ outTradeNo, buyerAlias }),
  });
}

export async function queryPayOrderStatus(outTradeNo: string) {
  return requestJson<{
    ok: true;
    businessState?: 'PAID' | 'PENDING_PAYMENT' | 'CLOSED' | 'REFUNDED' | 'UNKNOWN';
    alipayTradeStatus?: string;
    order: OrderRecord;
    designId: string | null;
    unlocked: boolean;
    quotaBalance: number;
    metrics: CommercialMetrics;
  }>(`/api/pay/status/${encodeURIComponent(outTradeNo)}`);
}

export async function verifyPayReturn(rawSearch: string, userId: string) {
  const params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  if (userId) params.set('userId', userId);
  return requestJson<{
    ok: true;
    state: 'NEUTRAL' | 'PAID' | 'PENDING_PAYMENT' | 'CLOSED' | 'REFUNDED' | 'UNKNOWN';
    message?: string;
    error?: string;
    order?: OrderRecord;
    designId?: string | null;
    unlocked?: boolean;
    quotaBalance?: number;
    alipayTradeStatus?: string;
    metrics?: CommercialMetrics;
  }>(`/api/pay/return-verify?${params.toString()}`);
}

export async function closePayOrder(outTradeNo: string, reason?: string) {
  return requestJson<{
    ok: true;
    order: OrderRecord;
    metrics: CommercialMetrics;
  }>('/api/pay/close', {
    method: 'POST',
    body: JSON.stringify({ outTradeNo, reason }),
  });
}

export async function refundPayOrder(
  outTradeNo: string,
  reason?: string,
  outRequestNo?: string
) {
  return requestJson<{
    ok: true;
    refundConfirmed?: boolean;
    outRequestNo?: string;
    fundChange?: string;
    order: OrderRecord;
    designId: string | null;
    unlocked: boolean;
    quotaBalance: number;
    metrics: CommercialMetrics;
  }>('/api/pay/refund', {
    method: 'POST',
    body: JSON.stringify({ outTradeNo, reason, outRequestNo }),
  });
}

export async function queryRefundOrderStatus(outTradeNo: string, outRequestNo: string) {
  const qs = new URLSearchParams({ outTradeNo, outRequestNo }).toString();
  return requestJson<{
    ok: true;
    refundSuccess: boolean;
    refundStatus: string;
    outRequestNo: string;
    order: OrderRecord;
    quotaBalance: number;
    metrics: CommercialMetrics;
  }>(`/api/pay/refund-query?${qs}`);
}

export async function fetchGallery(userId: string) {
  return requestJson<{
    ok: true;
    exhibits: GalleryExhibit[];
    stats: GalleryStats;
  }>(`/api/gallery?userId=${encodeURIComponent(userId)}`);
}

export async function publishToGallery(payload: {
  userId: string;
  title: string;
  authorName: string;
  caption: string;
  structure: BoxStructureId;
  structureName: string;
  atmosphere: AtmosphereMode;
  paperHex: string;
  accentHex: string;
  stemCount: number;
  sealed: boolean;
  snapshot: DesignSnapshot;
  thumbnailDataUrl: string;
}) {
  return requestJson<{
    ok: true;
    exhibit: GalleryExhibit;
    stats: GalleryStats;
  }>('/api/gallery/publish', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function toggleGalleryLike(exhibitId: string, userId: string) {
  return requestJson<{
    ok: true;
    id: string;
    likes: number;
    likedByMe: boolean;
    stats: GalleryStats;
  }>(`/api/gallery/${encodeURIComponent(exhibitId)}/like`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export async function postGalleryComment(exhibitId: string, author: string, text: string) {
  return requestJson<{
    ok: true;
    id: string;
    comment: GalleryComment;
    comments: GalleryComment[];
    stats: GalleryStats;
  }>(`/api/gallery/${encodeURIComponent(exhibitId)}/comment`, {
    method: 'POST',
    body: JSON.stringify({ author, text }),
  });
}
