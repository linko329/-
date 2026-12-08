export type AtmosphereMode = 'morning' | 'golden' | 'dusk' | 'christmas';

export type BoxStructureId = 'tote' | 'arch_window' | 'hex_hatbox' | 'popup_card';

export type PaperPaletteId =
  | 'monet_brume'
  | 'bordeaux'
  | 'cotton'
  | 'eucalyptus'
  | 'kraft'
  | 'noel_stripe'
  | 'midnight_plum';

export type RibbonColorId =
  | 'mist_blue'
  | 'champagne'
  | 'bordeaux_velvet'
  | 'ivory_silk'
  | 'forest_pine'
  | 'dusty_rose';

export interface BoxConfig {
  structure: BoxStructureId;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  paperGsm: 250 | 300 | 350;
  paperPalette: PaperPaletteId;
  ribbonColor: RibbonColorId;
  boxTitle: string;
  boxSubtitle: string;
  recipient: string;
  sender: string;
  dedication: string;
}

export interface FlowerStemPlacement {
  uid: string;
  botanicalId: string;
  /** 盒口横向归一化位置：-1.0（左）至 +1.0（右） */
  x: number;
  /** 花头伸出盒口高度归一化：0.15（低）至 1.0（高） */
  y: number;
  /** 前后纵深层：0 后景叶材 / 1 中景配花 / 2 前景主花 */
  layer: 0 | 1 | 2;
  /** 倾角（度）：-55 至 +55 */
  angleDeg: number;
  /** 缩放：0.65 至 1.45 */
  scale: number;
  flipX?: boolean;
  /** true（默认）= 带叶自然原枝；false = 花艺师净茎去叶版 */
  withLeaves?: boolean;
}

export interface DesignSnapshot {
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  presetId?: string;
  pureBloomMode?: boolean;
  atmosphere?: AtmosphereMode;
}

export interface BoxStructureMeta {
  id: BoxStructureId;
  name: string;
  frenchName: string;
  shortDesc: string;
  difficulty: string;
  foldMinutes: number;
  defaultDims: { widthMm: number; depthMm: number; heightMm: number };
  recommendedPaper: string;
}

export interface PaperPaletteMeta {
  id: PaperPaletteId;
  name: string;
  frenchName: string;
  outerHex: string;
  innerHex: string;
  inkHex: string;
  foilHex: string;
  stripeHex?: string;
}

export interface RibbonMeta {
  id: RibbonColorId;
  name: string;
  hex: string;
  sheenHex: string;
}

export interface BotanicalMeta {
  id: string;
  name: string;
  latinName: string;
  category: 'hero' | 'accent' | 'foliage';
  /** 真实花市单枝参考成本（元） */
  marketPriceYuan: number;
  /** 线下花店单枝零售估价（元） */
  floristPriceYuan: number;
  /** 主色 HEX（用于色系和谐度计算与花店配方色卡） */
  primaryHex: string;
  secondaryHex: string;
  stemHex: string;
  floriography: string;
  seasonTag: string;
  defaultLayer: 0 | 1 | 2;
  /** 默认宽高视觉比例基准 */
  widthPx: number;
  heightPx: number;
}

export interface AtelierPreset {
  id: string;
  name: string;
  frenchName: string;
  occasion: string;
  story: string;
  box: BoxConfig;
  stems: FlowerStemPlacement[];
}

export interface PricingSku {
  skuId: 'single_unlock' | 'pack_5';
  name: string;
  shortName: string;
  priceYuan: string;
  priceFen: number;
  originalPriceYuan: string;
  quotaGrant: number;
  badge?: string;
  recommended?: boolean;
  description: string;
  highlights: string[];
}

export type PayMode = 'alipay_sandbox' | 'alipay_basic' | 'nowpay' | 'sandbox_demo';

export interface OrderRecord {
  outTradeNo: string;
  userId: string;
  designId: string | null;
  skuId: string;
  skuName: string;
  amountYuan: string;
  quotaGrant: number;
  payMode: string;
  status: 'PENDING' | 'PAID' | 'REFUNDED' | 'CLOSED';
  alipayTradeNo?: string;
  buyerId?: string;
  createdAt: string;
  paidAt?: string;
  refundedAt?: string;
  refundReason?: string;
  closedAt?: string;
  refunds?: {
    outRequestNo: string;
    refundAmountYuan: string;
    status: 'PENDING_CONFIRM' | 'REFUND_SUCCESS';
    fundChange?: string | null;
    createdAt: string;
  }[];
}

export interface SavedDesignSummary {
  id: string;
  title: string;
  structure: BoxStructureId;
  structureName: string;
  dimensionsLabel: string;
  stemCount: number;
  estimatedCostYuan: number;
  paperHex: string;
  unlocked: boolean;
  createdAt: string;
  updatedAt: string;
  snapshot: DesignSnapshot | null;
}

export interface CommercialMetrics {
  totalDesignsCreated: number;
  paidOrdersCount: number;
  uniquePaidUsers: number;
  totalRevenueYuan: number;
  estimatedInfraCostYuan: number;
  grossMarginPercent: number;
}

export interface CheckoutPayload {
  payMode: PayMode;
  envType?: 'sandbox' | 'production' | 'unconfigured';
  checkoutType: 'page_form' | 'redirect' | 'sandbox_modal';
  outTradeNo: string;
  amountYuan: string;
  skuName: string;
  paymentHtml?: string;
  payUrl?: string;
  returnUrl?: string;
  notifyConfigured?: boolean;
  sandboxToken?: string;
  notifyUrl?: string;
}

export interface GalleryComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface GalleryExhibit {
  id: string;
  collectorNo: string;
  title: string;
  authorName: string;
  caption: string;
  structure: BoxStructureId;
  structureName: string;
  atmosphere: AtmosphereMode;
  paperHex: string;
  accentHex: string;
  stemCount: number;
  carbonSavedKg: number;
  sealed: boolean;
  presetId: string | null;
  snapshot: DesignSnapshot | null;
  thumbnailDataUrl: string;
  likes: number;
  likedByMe: boolean;
  comments: GalleryComment[];
  createdAt: string;
}

export interface GalleryStats {
  totalExhibits: number;
  totalLikes: number;
  totalComments: number;
  totalCarbonSavedKg: number;
}
