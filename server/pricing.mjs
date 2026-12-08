/**
 * 服务端唯一商品价格权威配置（Single Source of Truth）
 * 安全规范：前端绝不允许传入支付金额，所有订单金额必须由服务端依据 skuId 强校验生成。
 */
export const PRICING_SKUS = {
  single_unlock: {
    skuId: 'single_unlock',
    name: '永恒花房 · 单匣馆藏封存证',
    shortName: '单匣封存',
    priceYuan: '0.99',
    priceFen: 99,
    originalPriceYuan: '9.90',
    quotaGrant: 0,
    badge: '美术馆早鸟价',
    description:
      '为这匣花盖上永恒火漆：永久入驻私人玻璃展柜并获独立馆藏编号与零碳证书，同时带走 1680×1120 无水印双面纪念明信片、1:1 真实毫米纸盒刀版与线下花市省钱配方单',
    highlights: [
      '永恒花房私人玻璃展柜永久入藏 + 独立馆藏编号 & 零碳花证（解锁花廊烫金徽章）',
      '1680×1120 印刷级双面花边明信片 + 永久可转发的火漆拆礼链接',
      '1:1 真实毫米可打印纸盒刀版 + 线下花市照单买花防被坑清单（立省 ¥150+）',
    ],
  },
  pack_5: {
    skuId: 'pack_5',
    name: '永恒花房 · 五匣策展通行证',
    shortName: '5 匣策展包',
    priceYuan: '2.99',
    priceFen: 299,
    originalPriceYuan: '19.90',
    quotaGrant: 5,
    badge: '折合 ¥0.60 / 匣',
    recommended: true,
    description:
      '立即封存当前作品入柜，并存入 4 次通用馆藏封存额度（圣诞、纪念日、生日与莫奈四季随心策展，永不过期）',
    highlights: [
      '立省 40%，一次性点亮你的 5 座私人永恒花房展柜陈列位',
      '每次封存均享独立编号零碳证书 + 双面高清明信片 + 1:1 实体刀版全套交付',
      '支持支付宝正规订单存证与售后异常退款回滚保障',
    ],
  },
};

export function getSkuById(skuId) {
  return PRICING_SKUS[skuId] || null;
}

export function listPublicSkus() {
  return Object.values(PRICING_SKUS);
}
