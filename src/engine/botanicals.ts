import type {
  AtelierPreset,
  BotanicalMeta,
  BoxConfig,
  BoxStructureMeta,
  FlowerStemPlacement,
  PaperPaletteMeta,
  RibbonMeta,
} from '../types';

export const BOX_STRUCTURES: BoxStructureMeta[] = [
  {
    id: 'arch_window',
    name: '韩式云朵波浪花束',
    frenchName: 'Bouquet Nuage',
    shortDesc: '真实花店韩式双色波浪包法：修长直筒包裹花柄、6 片圆弧卷边外瓣与奶白层叠云朵褶皱，严实藏住花茎。',
    difficulty: '新手友好',
    foldMinutes: 6,
    defaultDims: { widthMm: 138, depthMm: 88, heightMm: 158 },
    recommendedPaper: '180g 双色雾面韩素纸 / 欧雅纸',
  },
  {
    id: 'hex_hatbox',
    name: '法式圆形抱抱桶',
    frenchName: 'Boîte Ronde',
    shortDesc: '经典巴黎圆筒高定花桶，配拉丝金边、宽幅丝绸蝴蝶结与斜倚在侧的同款圆盒盖，圆球花冠满溢而出。',
    difficulty: '进阶精致',
    foldMinutes: 10,
    defaultDims: { widthMm: 144, depthMm: 124, heightMm: 132 },
    recommendedPaper: '350g 哑光棉纹厚磅纸筒',
  },
  {
    id: 'tote',
    name: '法式丝带手提花袋',
    frenchName: 'Sac à Fleurs',
    shortDesc: '精品花店风琴侧折手提礼袋：反折加厚袋口、黄铜鸡眼扣、拱形宽缎带提手与右上角丝绸蝴蝶结。',
    difficulty: '极易上手',
    foldMinutes: 6,
    defaultDims: { widthMm: 146, depthMm: 84, heightMm: 142 },
    recommendedPaper: '300g 哑光特种纸 + 宽缎带',
  },
  {
    id: 'popup_card',
    name: '立体绽放花信卡',
    frenchName: 'Carte Pop-Up',
    shortDesc: '法式尖顶烫金双框立体花信：展开后中央 V 折立起十棱折纸花瓶口袋严实藏茎，配桌面火漆小笺与颈间丝绸结。',
    difficulty: '最易邮寄',
    foldMinutes: 5,
    defaultDims: { widthMm: 148, depthMm: 28, heightMm: 190 },
    recommendedPaper: '300g 暖白棉纸 + 烫金双框',
  },
];

export const PAPER_PALETTES: PaperPaletteMeta[] = [
  {
    id: 'monet_brume',
    name: '莫奈睡莲青碧',
    frenchName: 'Nymphéas Céladon',
    outerHex: '#6F9C92',
    innerHex: '#F9F8F1',
    inkHex: '#FAFBF7',
    foilHex: '#E5CE95',
  },
  {
    id: 'cotton',
    name: '法式棉麻暖白',
    frenchName: 'Lin Naturel',
    outerHex: '#F1E9DC',
    innerHex: '#FFFDF8',
    inkHex: '#2C3955',
    foilHex: '#A28146',
  },
  {
    id: 'eucalyptus',
    name: '莫奈灰绿松绒',
    frenchName: 'Sauge d’Hiver',
    outerHex: '#5A7B6D',
    innerHex: '#F9F3E9',
    inkHex: '#F5ECE0',
    foilHex: '#DEC082',
  },
  {
    id: 'midnight_plum',
    name: '普鲁士暮蓝绒',
    frenchName: 'Bleu Prusse',
    outerHex: '#43557A',
    innerHex: '#F6F3EC',
    inkHex: '#F5EFE6',
    foilHex: '#DFBD7F',
  },
  {
    id: 'bordeaux',
    name: '波尔多红酒绒',
    frenchName: 'Bordeaux Velours',
    outerHex: '#8E2840',
    innerHex: '#FBF5EC',
    inkHex: '#F8EFE2',
    foilHex: '#DFBC7C',
  },
  {
    id: 'kraft',
    name: '巴黎复古牛皮',
    frenchName: 'Kraft Atelier',
    outerHex: '#CAA87E',
    innerHex: '#EFE0C7',
    inkHex: '#2B2018',
    foilHex: '#7A2036',
  },
  {
    id: 'noel_stripe',
    name: '圣诞勃艮第条纹',
    frenchName: 'Rayure Noël',
    outerHex: '#952C44',
    innerHex: '#FBF4EA',
    inkHex: '#FFF8EE',
    foilHex: '#E5C688',
    stripeHex: '#741E33',
  },
];

export const RIBBON_COLORS: RibbonMeta[] = [
  { id: 'mist_blue', name: '青荷水镜绸', hex: '#7CA89D', sheenHex: '#D8EEE8' },
  { id: 'dusty_rose', name: '睡莲粉黛绸', hex: '#D695A4', sheenHex: '#F6DCE2' },
  { id: 'ivory_silk', name: '象牙珍珠绸', hex: '#F4EFE4', sheenHex: '#FFFFFF' },
  { id: 'champagne', name: '金蕊香槟缎', hex: '#D2AE70', sheenHex: '#F2DDA8' },
  { id: 'forest_pine', name: '垂柳碧绿带', hex: '#446F61', sheenHex: '#7EA89A' },
  { id: 'bordeaux_velvet', name: '勃艮第丝绒', hex: '#8E243D', sheenHex: '#C9546E' },
];

export const BOTANICALS: BotanicalMeta[] = [
  {
    id: 'caramel_rose',
    name: '卡布奇诺焦糖玫瑰',
    latinName: 'Rosa · Cappuccino',
    category: 'hero',
    marketPriceYuan: 6.5,
    floristPriceYuan: 18,
    primaryHex: '#C2856B',
    secondaryHex: '#EED0BC',
    stemHex: '#527057',
    floriography: '沉稳而温柔的偏爱',
    seasonTag: '四季热销',
    defaultLayer: 2,
    widthPx: 96,
    heightPx: 148,
  },
  {
    id: 'bordeaux_rose',
    name: '波尔多丝绒红玫瑰',
    latinName: 'Rosa · Black Baccara',
    category: 'hero',
    marketPriceYuan: 7,
    floristPriceYuan: 20,
    primaryHex: '#9C2541',
    secondaryHex: '#DD7388',
    stemHex: '#43624A',
    floriography: '炽热且笃定的倾慕',
    seasonTag: '圣诞高定',
    defaultLayer: 2,
    widthPx: 98,
    heightPx: 150,
  },
  {
    id: 'cream_tulip',
    name: '奶油法式郁金香',
    latinName: 'Tulipa · Crème',
    category: 'hero',
    marketPriceYuan: 5.5,
    floristPriceYuan: 16,
    primaryHex: '#F3DFC6',
    secondaryHex: '#FFF8ED',
    stemHex: '#5D7F60',
    floriography: '体贴优雅与春日序曲',
    seasonTag: '冬春限定',
    defaultLayer: 1,
    widthPx: 78,
    heightPx: 164,
  },
  {
    id: 'blush_peony',
    name: '腮红重瓣芍药',
    latinName: 'Paeonia · Sarah',
    category: 'hero',
    marketPriceYuan: 9,
    floristPriceYuan: 26,
    primaryHex: '#E1A4AB',
    secondaryHex: '#FCE6E9',
    stemHex: '#527359',
    floriography: '情有独钟与丰盈欢喜',
    seasonTag: '法式名花',
    defaultLayer: 2,
    widthPx: 110,
    heightPx: 150,
  },
  {
    id: 'ivory_lisianthus',
    name: '象牙白洋桔梗',
    latinName: 'Eustoma · Ivoire',
    category: 'hero',
    marketPriceYuan: 4.5,
    floristPriceYuan: 14,
    primaryHex: '#F4EFE4',
    secondaryHex: '#D7D9BE',
    stemHex: '#618066',
    floriography: '真诚不变的柔情',
    seasonTag: '轻盈百搭',
    defaultLayer: 1,
    widthPx: 88,
    heightPx: 160,
  },
  {
    id: 'champagne_ranunculus',
    name: '香槟花毛茛',
    latinName: 'Ranunculus · Clooney',
    category: 'hero',
    marketPriceYuan: 7.5,
    floristPriceYuan: 22,
    primaryHex: '#E3BE90',
    secondaryHex: '#FBF0DC',
    stemHex: '#56785A',
    floriography: '耀眼魅力与暖光时刻',
    seasonTag: '冬日明星',
    defaultLayer: 2,
    widthPx: 92,
    heightPx: 148,
  },
  {
    id: 'atelier_sunflower',
    name: '复古焦心向日葵',
    latinName: 'Helianthus · Soleil',
    category: 'hero',
    marketPriceYuan: 5,
    floristPriceYuan: 15,
    primaryHex: '#DCA03E',
    secondaryHex: '#F7D884',
    stemHex: '#516F4B',
    floriography: '明朗赤诚与向阳奔赴',
    seasonTag: '明媚疗愈',
    defaultLayer: 2,
    widthPx: 100,
    heightPx: 158,
  },
  {
    id: 'vintage_hydrangea',
    name: '莫奈雾蓝绣球',
    latinName: 'Hydrangea · Brume',
    category: 'hero',
    marketPriceYuan: 11,
    floristPriceYuan: 32,
    primaryHex: '#849FB2',
    secondaryHex: '#C7D8E3',
    stemHex: '#4E6B56',
    floriography: '圆满团聚与静谧陪伴',
    seasonTag: '饱满打底',
    defaultLayer: 1,
    widthPx: 116,
    heightPx: 150,
  },
  {
    id: 'white_orchid',
    name: '珍珠白蝴蝶兰',
    latinName: 'Phalaenopsis · Perle',
    category: 'hero',
    marketPriceYuan: 12,
    floristPriceYuan: 34,
    primaryHex: '#F7F3EA',
    secondaryHex: '#E8B8C0',
    stemHex: '#4E7059',
    floriography: '纯洁优雅与绵长祝福',
    seasonTag: '高定主花',
    defaultLayer: 2,
    widthPx: 98,
    heightPx: 164,
  },
  {
    id: 'latte_dahlia',
    name: '拿铁粉大丽花',
    latinName: 'Dahlia · Café au Lait',
    category: 'hero',
    marketPriceYuan: 9.5,
    floristPriceYuan: 28,
    primaryHex: '#E9CFC0',
    secondaryHex: '#FDF4EC',
    stemHex: '#506F55',
    floriography: '大方明艳与温柔丰盛',
    seasonTag: '法式顶流',
    defaultLayer: 2,
    widthPx: 108,
    heightPx: 152,
  },
  {
    id: 'peach_carnation',
    name: '蜜桃绒康乃馨',
    latinName: 'Dianthus · Pêche',
    category: 'hero',
    marketPriceYuan: 4.5,
    floristPriceYuan: 14,
    primaryHex: '#EDB3A6',
    secondaryHex: '#FDE8DF',
    stemHex: '#5B7C68',
    floriography: '温情感恩与长久安康',
    seasonTag: '礼赠常青',
    defaultLayer: 2,
    widthPx: 90,
    heightPx: 150,
  },
  {
    id: 'monet_iris',
    name: '莫奈蓝紫鸢尾',
    latinName: 'Iris · Giverny',
    category: 'hero',
    marketPriceYuan: 6.5,
    floristPriceYuan: 19,
    primaryHex: '#6E74B8',
    secondaryHex: '#C2C6EB',
    stemHex: '#4E7260',
    floriography: '灵感爱意与蓝色信使',
    seasonTag: '莫奈花园',
    defaultLayer: 1,
    widthPx: 92,
    heightPx: 166,
  },
  {
    id: 'christmas_amaryllis',
    name: '巴黎圣诞朱顶红',
    latinName: 'Hippeastrum · Noël',
    category: 'hero',
    marketPriceYuan: 13,
    floristPriceYuan: 36,
    primaryHex: '#B9273D',
    secondaryHex: '#F6E7DC',
    stemHex: '#46694E',
    floriography: '炙热期许与冬日星芒',
    seasonTag: '圣诞主角',
    defaultLayer: 2,
    widthPx: 106,
    heightPx: 162,
  },
  {
    id: 'lily_valley',
    name: '法式垂珠铃兰',
    latinName: 'Convallaria majalis',
    category: 'accent',
    marketPriceYuan: 8,
    floristPriceYuan: 24,
    primaryHex: '#FAF6EE',
    secondaryHex: '#DDE8D5',
    stemHex: '#4E7455',
    floriography: '幸福归来与纯真祝愿',
    seasonTag: '高定配花',
    defaultLayer: 1,
    widthPx: 78,
    heightPx: 166,
  },
  {
    id: 'holly_berries',
    name: '圣诞冬青红果',
    latinName: 'Ilex · Noël',
    category: 'accent',
    marketPriceYuan: 5,
    floristPriceYuan: 15,
    primaryHex: '#C42B3E',
    secondaryHex: '#EC6C79',
    stemHex: '#335C45',
    floriography: '冬日暖意与岁末安康',
    seasonTag: '12月必选',
    defaultLayer: 1,
    widthPx: 88,
    heightPx: 158,
  },
  {
    id: 'babys_breath',
    name: '云雾满天星',
    latinName: 'Gypsophila · Nuage',
    category: 'accent',
    marketPriceYuan: 3,
    floristPriceYuan: 10,
    primaryHex: '#FCF9F3',
    secondaryHex: '#EFE6D7',
    stemHex: '#6C876E',
    floriography: '无声守候的浪漫',
    seasonTag: '空气感',
    defaultLayer: 1,
    widthPx: 94,
    heightPx: 164,
  },
  {
    id: 'blue_eryngium',
    name: '星辰蓝蓟',
    latinName: 'Eryngium · Azur',
    category: 'accent',
    marketPriceYuan: 4.5,
    floristPriceYuan: 14,
    primaryHex: '#617E97',
    secondaryHex: '#A2BCD2',
    stemHex: '#527070',
    floriography: '克制而锋芒的清醒',
    seasonTag: '法式野趣',
    defaultLayer: 1,
    widthPx: 82,
    heightPx: 164,
  },
  {
    id: 'chamomile',
    name: '法式洋甘菊',
    latinName: 'Matricaria · Camomille',
    category: 'accent',
    marketPriceYuan: 3.5,
    floristPriceYuan: 12,
    primaryHex: '#FAF6EC',
    secondaryHex: '#E2B249',
    stemHex: '#60815B',
    floriography: '逆风亦温柔的治愈力',
    seasonTag: '田园跳色',
    defaultLayer: 1,
    widthPx: 86,
    heightPx: 160,
  },
  {
    id: 'wintersweet',
    name: '寒冬金瓣腊梅',
    latinName: 'Chimonanthus',
    category: 'accent',
    marketPriceYuan: 5.5,
    floristPriceYuan: 16,
    primaryHex: '#E4BC56',
    secondaryHex: '#FBE59C',
    stemHex: '#634C3E',
    floriography: '暗香浮动与岁寒雅意',
    seasonTag: '冬日限定',
    defaultLayer: 1,
    widthPx: 86,
    heightPx: 170,
  },
  {
    id: 'silver_eucalyptus',
    name: '银叶圆尤加利',
    latinName: 'Eucalyptus cinerea',
    category: 'foliage',
    marketPriceYuan: 3,
    floristPriceYuan: 10,
    primaryHex: '#65887D',
    secondaryHex: '#9EC0B4',
    stemHex: '#526C63',
    floriography: '大地的清冽恩赐',
    seasonTag: '灵魂叶材',
    defaultLayer: 0,
    widthPx: 88,
    heightPx: 176,
  },
  {
    id: 'willow_eucalyptus',
    name: '细叶喷泉尤加利',
    latinName: 'Eucalyptus nicholii',
    category: 'foliage',
    marketPriceYuan: 3.5,
    floristPriceYuan: 11,
    primaryHex: '#527768',
    secondaryHex: '#87AC9B',
    stemHex: '#436053',
    floriography: '灵动舒展的呼吸感',
    seasonTag: '线条延伸',
    defaultLayer: 0,
    widthPx: 92,
    heightPx: 180,
  },
  {
    id: 'noble_pine',
    name: '圣诞诺贝松枝',
    latinName: 'Abies procera',
    category: 'foliage',
    marketPriceYuan: 4.5,
    floristPriceYuan: 14,
    primaryHex: '#355E49',
    secondaryHex: '#5B8870',
    stemHex: '#4B3D32',
    floriography: '长青守候与冬日森林',
    seasonTag: '圣诞必选',
    defaultLayer: 0,
    widthPx: 94,
    heightPx: 174,
  },
  {
    id: 'olive_branch',
    name: '南法橄榄枝',
    latinName: 'Olea europaea',
    category: 'foliage',
    marketPriceYuan: 4,
    floristPriceYuan: 12,
    primaryHex: '#718764',
    secondaryHex: '#A9BC9D',
    stemHex: '#5E6650',
    floriography: '平和笃定与丰饶祝福',
    seasonTag: '南法风情',
    defaultLayer: 0,
    widthPx: 86,
    heightPx: 176,
  },
  {
    id: 'gilded_pinecone',
    name: '鎏金松果挂枝',
    latinName: 'Pinus · Doré',
    category: 'foliage',
    marketPriceYuan: 4,
    floristPriceYuan: 12,
    primaryHex: '#9C6D44',
    secondaryHex: '#DDB478',
    stemHex: '#634730',
    floriography: '深冬珍藏的温暖微光',
    seasonTag: '圣诞限定',
    defaultLayer: 2,
    widthPx: 76,
    heightPx: 136,
  },
  {
    id: 'golden_wheat',
    name: '丰收金麦穗',
    latinName: 'Triticum · Or',
    category: 'foliage',
    marketPriceYuan: 2.5,
    floristPriceYuan: 8,
    primaryHex: '#CFA862',
    secondaryHex: '#EED69C',
    stemHex: '#AD8B4B',
    floriography: '岁稔年丰与温柔收获',
    seasonTag: '永生干花',
    defaultLayer: 0,
    widthPx: 68,
    heightPx: 180,
  },
  {
    id: 'velvet_bow_pick',
    name: '丝绒缎带插签',
    latinName: 'Ruban de Velours',
    category: 'foliage',
    marketPriceYuan: 3,
    floristPriceYuan: 10,
    primaryHex: '#92233E',
    secondaryHex: '#D86A82',
    stemHex: '#C8A56A',
    floriography: '亲手系上的郑重其事',
    seasonTag: '高定装饰',
    defaultLayer: 2,
    widthPx: 90,
    heightPx: 136,
  },
  {
    id: 'wax_seal_charm',
    name: '火漆花语小挂牌',
    latinName: 'Cachet de Cire',
    category: 'foliage',
    marketPriceYuan: 2.5,
    floristPriceYuan: 9,
    primaryHex: '#8E223B',
    secondaryHex: '#F7EFE1',
    stemHex: '#BC985C',
    floriography: '见字如面的旧日浪漫',
    seasonTag: '编辑部签名',
    defaultLayer: 2,
    widthPx: 78,
    heightPx: 140,
  },
];

export const BOTANICAL_MAP: Record<string, BotanicalMeta> = Object.fromEntries(
  BOTANICALS.map((b) => [b.id, b])
);

export const STRUCTURE_MAP: Record<string, BoxStructureMeta> = Object.fromEntries(
  BOX_STRUCTURES.map((s) => [s.id, s])
);

export const PALETTE_MAP: Record<string, PaperPaletteMeta> = Object.fromEntries(
  PAPER_PALETTES.map((p) => [p.id, p])
);

export const RIBBON_MAP: Record<string, RibbonMeta> = Object.fromEntries(
  RIBBON_COLORS.map((r) => [r.id, r])
);

export const ATELIER_PRESETS: AtelierPreset[] = [
  {
    id: 'giverny_mist',
    name: '莫奈睡莲青碧匣',
    frenchName: 'Nymphéas de Giverny',
    occasion: '睡莲典藏 · 青碧',
    story: '17 枝丰盈满匣莫奈《睡莲》邻近冷色调花艺：青碧高定抱抱桶溢满双头腮红芍药、雾蓝双绣球、瓷白双蝴蝶兰与蓝紫莫奈鸢尾，缝隙间密布铃兰、洋桔梗、蓝蓟、满天星与银叶尤加利，毫无空洞感。',
    box: {
      structure: 'hex_hatbox',
      widthMm: 144,
      depthMm: 124,
      heightMm: 132,
      paperGsm: 350,
      paperPalette: 'monet_brume',
      ribbonColor: 'dusty_rose',
      boxTitle: 'Nymphéas',
      boxSubtitle: 'Giverny · Bassin aux Nymphéas',
      recipient: '致 在睡莲光影里相遇的你',
      sender: '纸花匣 · Papier Flora',
      dedication: '截取莫奈莲池的一缕青碧水光与粉白莲影，亲手折成这座不凋的纸花匣，愿你案头常有静谧清光。',
    },
    stems: [
      // 骨架枝叶与高挑线形花（双尤加利围边 + 双蝴蝶兰 + 双莫奈鸢尾）
      { uid: 'gm1', botanicalId: 'silver_eucalyptus', x: -0.66, y: 0.92, layer: 0, angleDeg: -24, scale: 1.02, withLeaves: true },
      { uid: 'gm2', botanicalId: 'willow_eucalyptus', x: 0.66, y: 0.88, layer: 0, angleDeg: 26, scale: 1.0, withLeaves: true },
      { uid: 'gm3', botanicalId: 'white_orchid', x: -0.36, y: 0.9, layer: 0, angleDeg: -14, scale: 1.08, withLeaves: false },
      { uid: 'gm4', botanicalId: 'monet_iris', x: 0.14, y: 0.92, layer: 0, angleDeg: 6, scale: 1.12, withLeaves: false },
      { uid: 'gm5', botanicalId: 'monet_iris', x: 0.44, y: 0.82, layer: 0, angleDeg: 18, scale: 1.04, withLeaves: false },
      { uid: 'gm6', botanicalId: 'babys_breath', x: -0.08, y: 0.86, layer: 0, angleDeg: -4, scale: 1.06, withLeaves: false },
      // 中景双团块雾蓝绣球打底 + 密集碎花填满全部空隙
      { uid: 'gm7', botanicalId: 'vintage_hydrangea', x: -0.44, y: 0.56, layer: 1, angleDeg: -16, scale: 1.12, withLeaves: true },
      { uid: 'gm8', botanicalId: 'vintage_hydrangea', x: 0.38, y: 0.62, layer: 1, angleDeg: 14, scale: 1.04, withLeaves: false },
      { uid: 'gm9', botanicalId: 'ivory_lisianthus', x: 0.0, y: 0.72, layer: 1, angleDeg: 2, scale: 1.04, withLeaves: true },
      { uid: 'gm10', botanicalId: 'ivory_lisianthus', x: -0.26, y: 0.74, layer: 1, angleDeg: -12, scale: 1.0, withLeaves: false },
      { uid: 'gm11', botanicalId: 'blue_eryngium', x: -0.54, y: 0.7, layer: 1, angleDeg: -22, scale: 1.0, withLeaves: true },
      { uid: 'gm12', botanicalId: 'lily_valley', x: 0.54, y: 0.68, layer: 1, angleDeg: 22, scale: 1.04, withLeaves: true },
      // 前景满溢领口大主花集群（双腮红芍药 + 双奶油郁金香 + 垂铃兰，完全遮盖盒口！）
      { uid: 'gm13', botanicalId: 'blush_peony', x: 0.28, y: 0.44, layer: 2, angleDeg: 13, scale: 1.14, withLeaves: false },
      { uid: 'gm14', botanicalId: 'blush_peony', x: -0.22, y: 0.42, layer: 2, angleDeg: -11, scale: 1.12, withLeaves: false },
      { uid: 'gm15', botanicalId: 'cream_tulip', x: 0.04, y: 0.48, layer: 2, angleDeg: 3, scale: 1.1, withLeaves: false },
      { uid: 'gm16', botanicalId: 'cream_tulip', x: -0.46, y: 0.46, layer: 2, angleDeg: -18, scale: 1.04, withLeaves: false },
      { uid: 'gm17', botanicalId: 'lily_valley', x: -0.08, y: 0.38, layer: 2, angleDeg: -5, scale: 0.98, withLeaves: true },
    ],
  },
  {
    id: 'pure_monet_blooms',
    name: '巴黎蜜桃拿铁满匣纯花',
    frenchName: 'Fleurs Pures · Ladurée',
    occasion: '纯花满匣 · 蜜桃奶咖',
    story: '16 枝高定满溢巴黎拉杜丽（Ladurée）暖粉奶咖纯花云朵束：三枝腮红芍药、双拿铁大丽花、双蜜桃康乃馨、双焦糖玫瑰紧簇成厚实花球，缀以香槟毛茛、奶油郁金香、瓷白蝴蝶兰与洋桔梗满天星填满每寸缝隙。',
    box: {
      structure: 'arch_window',
      widthMm: 138,
      depthMm: 88,
      heightMm: 158,
      paperGsm: 300,
      paperPalette: 'cotton',
      ribbonColor: 'dusty_rose',
      boxTitle: 'Fleurs Pures',
      boxSubtitle: 'Sans Feuilles · Atelier Paris',
      recipient: '致 钟爱满匣纯花的你',
      sender: '纸花匣 · Papier Flora',
      dedication: '不留一叶繁芜，把十六枝盛放的莫奈蜜桃与奶油拿铁纯花紧簇进束，愿你一眼跌进巴黎午后柔光。',
    },
    stems: [
      // 顶冠优雅微扬主花与空气碎花（16 枝严实满球，零光杆零空洞！）
      { uid: 'pb1', botanicalId: 'white_orchid', x: -0.34, y: 0.86, layer: 0, angleDeg: -14, scale: 1.06, withLeaves: false },
      { uid: 'pb2', botanicalId: 'cream_tulip', x: 0.04, y: 0.84, layer: 0, angleDeg: 2, scale: 1.08, withLeaves: false },
      { uid: 'pb3', botanicalId: 'ivory_lisianthus', x: 0.38, y: 0.84, layer: 0, angleDeg: 16, scale: 1.06, withLeaves: false },
      { uid: 'pb4', botanicalId: 'babys_breath', x: -0.14, y: 0.82, layer: 0, angleDeg: -6, scale: 1.06, withLeaves: false },
      { uid: 'pb5', botanicalId: 'babys_breath', x: 0.22, y: 0.78, layer: 0, angleDeg: 10, scale: 1.02, withLeaves: false },
      // 中层厚实花冠主花带
      { uid: 'pb6', botanicalId: 'blush_peony', x: -0.44, y: 0.62, layer: 1, angleDeg: -18, scale: 1.12, withLeaves: false },
      { uid: 'pb7', botanicalId: 'latte_dahlia', x: -0.1, y: 0.64, layer: 1, angleDeg: -4, scale: 1.14, withLeaves: false },
      { uid: 'pb8', botanicalId: 'blush_peony', x: 0.26, y: 0.64, layer: 1, angleDeg: 11, scale: 1.12, withLeaves: false },
      { uid: 'pb9', botanicalId: 'peach_carnation', x: 0.5, y: 0.58, layer: 1, angleDeg: 20, scale: 1.1, withLeaves: false },
      { uid: 'pb10', botanicalId: 'cream_tulip', x: -0.28, y: 0.7, layer: 1, angleDeg: -12, scale: 1.04, withLeaves: false },
      // 前层贴合云朵纸领口满溢集群
      { uid: 'pb11', botanicalId: 'caramel_rose', x: -0.42, y: 0.44, layer: 2, angleDeg: -17, scale: 1.12, withLeaves: false },
      { uid: 'pb12', botanicalId: 'champagne_ranunculus', x: -0.18, y: 0.4, layer: 2, angleDeg: -8, scale: 1.12, withLeaves: false },
      { uid: 'pb13', botanicalId: 'blush_peony', x: 0.08, y: 0.44, layer: 2, angleDeg: 4, scale: 1.14, withLeaves: false },
      { uid: 'pb14', botanicalId: 'latte_dahlia', x: 0.34, y: 0.44, layer: 2, angleDeg: 14, scale: 1.12, withLeaves: false },
      { uid: 'pb15', botanicalId: 'caramel_rose', x: 0.48, y: 0.38, layer: 2, angleDeg: 19, scale: 1.06, withLeaves: false },
      { uid: 'pb16', botanicalId: 'champagne_ranunculus', x: -0.04, y: 0.36, layer: 2, angleDeg: 0, scale: 1.06, withLeaves: false },
    ],
  },
  {
    id: 'noel_paris',
    name: '巴黎圣诞朱顶红满束',
    frenchName: 'Noël à Paris',
    occasion: '圣诞 · 跨年',
    story: '17 枝旺多姆高定圣诞满束：三枝浓密诺贝松作墨绿底衬，承托双枝巨瓣红白圣诞朱顶红、三枝波尔多丝绒玫瑰、雪白蝴蝶兰与香槟毛茛，周身密布冬青红果、鎏金松果与丝绒结，热烈丰盛。',
    box: {
      structure: 'arch_window',
      widthMm: 136,
      depthMm: 88,
      heightMm: 158,
      paperGsm: 300,
      paperPalette: 'cotton',
      ribbonColor: 'bordeaux_velvet',
      boxTitle: 'Noël à Paris',
      boxSubtitle: '冬日花信 · Planche N° 12',
      recipient: '致 予我星光的你',
      sender: '纸花匣工坊',
      dedication: '十二月的风再冷，打开这束亲手折出的圣诞朱顶红与丝绒玫瑰，愿你掌心常有松香与暖红微光。',
    },
    stems: [
      // 茂密诺贝松圣诞常青背衬（3 枝环抱 + 满布红果）
      { uid: 'np1', botanicalId: 'noble_pine', x: -0.62, y: 0.9, layer: 0, angleDeg: -24, scale: 1.08, withLeaves: true },
      { uid: 'np2', botanicalId: 'noble_pine', x: 0.0, y: 0.94, layer: 0, angleDeg: 0, scale: 1.06, withLeaves: true },
      { uid: 'np3', botanicalId: 'noble_pine', x: 0.6, y: 0.88, layer: 0, angleDeg: 24, scale: 1.06, flipX: true, withLeaves: true },
      { uid: 'np4', botanicalId: 'white_orchid', x: 0.24, y: 0.86, layer: 0, angleDeg: 10, scale: 1.08, withLeaves: false },
      { uid: 'np5', botanicalId: 'babys_breath', x: -0.26, y: 0.84, layer: 0, angleDeg: -10, scale: 1.02, withLeaves: false },
      // 中层红白朱顶红双主花 + 三枝冬青红果密布提亮
      { uid: 'np6', botanicalId: 'christmas_amaryllis', x: -0.28, y: 0.72, layer: 1, angleDeg: -12, scale: 1.12, withLeaves: false },
      { uid: 'np7', botanicalId: 'christmas_amaryllis', x: 0.28, y: 0.66, layer: 1, angleDeg: 13, scale: 1.1, withLeaves: false },
      { uid: 'np8', botanicalId: 'holly_berries', x: -0.5, y: 0.72, layer: 1, angleDeg: -20, scale: 1.04, withLeaves: true },
      { uid: 'np9', botanicalId: 'holly_berries', x: 0.04, y: 0.74, layer: 1, angleDeg: 4, scale: 1.0, withLeaves: true },
      { uid: 'np10', botanicalId: 'holly_berries', x: 0.5, y: 0.7, layer: 1, angleDeg: 20, scale: 1.02, flipX: true, withLeaves: true },
      { uid: 'np11', botanicalId: 'cream_tulip', x: -0.02, y: 0.62, layer: 1, angleDeg: -2, scale: 1.06, withLeaves: false },
      // 前层贴口丝绒玫瑰群 + 香槟毛茛暖烛光 + 鎏金松果挂饰
      { uid: 'np12', botanicalId: 'bordeaux_rose', x: -0.36, y: 0.44, layer: 2, angleDeg: -15, scale: 1.14, withLeaves: false },
      { uid: 'np13', botanicalId: 'bordeaux_rose', x: 0.0, y: 0.44, layer: 2, angleDeg: 0, scale: 1.16, withLeaves: false },
      { uid: 'np14', botanicalId: 'bordeaux_rose', x: 0.36, y: 0.46, layer: 2, angleDeg: 15, scale: 1.12, withLeaves: false },
      { uid: 'np15', botanicalId: 'champagne_ranunculus', x: -0.18, y: 0.38, layer: 2, angleDeg: -8, scale: 1.1, withLeaves: false },
      { uid: 'np16', botanicalId: 'champagne_ranunculus', x: 0.2, y: 0.38, layer: 2, angleDeg: 8, scale: 1.08, withLeaves: false },
      { uid: 'np17', botanicalId: 'gilded_pinecone', x: 0.46, y: 0.38, layer: 2, angleDeg: 18, scale: 0.98, withLeaves: true },
    ],
  },
  {
    id: 'jardin_mai',
    name: '巴黎波尔多蝶兰满篮',
    frenchName: 'Jardin de Mai',
    occasion: '生日 · 纪念日',
    story: '17 枝丰盈满篮巴黎手提花袋：拱桥内双枝瓷白蝴蝶兰、郁金香、铃兰与满天星轻盈挺立，袋口从左到右无缝满铺双腮红芍药、拿铁大丽花、双蜜桃康乃馨、双波尔多玫瑰与香槟毛茛，丰盛却与金提手零穿模。',
    box: {
      structure: 'tote',
      widthMm: 148,
      depthMm: 86,
      heightMm: 140,
      paperGsm: 300,
      paperPalette: 'bordeaux',
      ribbonColor: 'champagne',
      boxTitle: 'Jardin de Mai',
      boxSubtitle: 'Atelier Floral · Paris',
      recipient: '致 永远明媚的你',
      sender: '纸花匣工坊',
      dedication: '不必等春天自己来，把这篮满溢的蝴蝶兰与重瓣芍药放上书桌，今天就是你的温柔巴黎花园。',
    },
    stems: [
      // 拱桥内与两侧轻盈仙气线条（双白蝶兰 + 双郁金香 + 双铃兰 + 满天星 + 双侧银叶尤加利围边）
      { uid: 'jm1', botanicalId: 'silver_eucalyptus', x: -0.56, y: 0.82, layer: 0, angleDeg: -22, scale: 0.94, withLeaves: true },
      { uid: 'jm2', botanicalId: 'silver_eucalyptus', x: 0.56, y: 0.8, layer: 0, angleDeg: 22, scale: 0.94, flipX: true, withLeaves: true },
      { uid: 'jm3', botanicalId: 'white_orchid', x: -0.18, y: 0.88, layer: 0, angleDeg: -7, scale: 1.04, withLeaves: false },
      { uid: 'jm4', botanicalId: 'white_orchid', x: 0.2, y: 0.86, layer: 0, angleDeg: 8, scale: 1.02, withLeaves: false },
      { uid: 'jm5', botanicalId: 'cream_tulip', x: 0.0, y: 0.84, layer: 0, angleDeg: 0, scale: 1.06, withLeaves: false },
      { uid: 'jm6', botanicalId: 'babys_breath', x: -0.34, y: 0.78, layer: 0, angleDeg: -14, scale: 1.04, withLeaves: false },
      { uid: 'jm7', botanicalId: 'lily_valley', x: 0.36, y: 0.78, layer: 0, angleDeg: 14, scale: 1.04, withLeaves: true },
      { uid: 'jm8', botanicalId: 'ivory_lisianthus', x: -0.06, y: 0.72, layer: 1, angleDeg: -3, scale: 1.02, withLeaves: false },
      { uid: 'jm9', botanicalId: 'lily_valley', x: -0.44, y: 0.66, layer: 1, angleDeg: -18, scale: 1.0, withLeaves: true },
      // 袋口从左到右满铺丰盈花云（零空隙、色彩精准呼应酒红提袋与香槟金结！）
      { uid: 'jm10', botanicalId: 'blush_peony', x: -0.44, y: 0.46, layer: 1, angleDeg: -18, scale: 1.12, withLeaves: false },
      { uid: 'jm11', botanicalId: 'latte_dahlia', x: -0.12, y: 0.48, layer: 1, angleDeg: -5, scale: 1.14, withLeaves: false },
      { uid: 'jm12', botanicalId: 'blush_peony', x: 0.2, y: 0.48, layer: 1, angleDeg: 8, scale: 1.12, withLeaves: false },
      { uid: 'jm13', botanicalId: 'bordeaux_rose', x: 0.46, y: 0.46, layer: 1, angleDeg: 18, scale: 1.12, withLeaves: false },
      { uid: 'jm14', botanicalId: 'peach_carnation', x: -0.32, y: 0.38, layer: 2, angleDeg: -13, scale: 1.1, withLeaves: false },
      { uid: 'jm15', botanicalId: 'bordeaux_rose', x: -0.04, y: 0.38, layer: 2, angleDeg: -2, scale: 1.1, withLeaves: false },
      { uid: 'jm16', botanicalId: 'champagne_ranunculus', x: 0.24, y: 0.38, layer: 2, angleDeg: 10, scale: 1.1, withLeaves: false },
      { uid: 'jm17', botanicalId: 'peach_carnation', x: 0.44, y: 0.38, layer: 2, angleDeg: 17, scale: 1.06, withLeaves: false },
    ],
  },
  {
    id: 'salon_dor',
    name: '南法暖金拿铁满盒',
    frenchName: 'Salon d’Or',
    occasion: '乔迁 · 致谢',
    story: '16 枝南法落日暖金满溢帽盒：双橄榄枝、金麦穗与腊梅作油画围边，双拿铁大丽花、双焦糖玫瑰、双蜜桃康乃馨、双香槟毛茛与郁金香紧簇成圆穹，洋甘菊与满天星密布其间，暖意满格。',
    box: {
      structure: 'hex_hatbox',
      widthMm: 144,
      depthMm: 124,
      heightMm: 132,
      paperGsm: 350,
      paperPalette: 'eucalyptus',
      ribbonColor: 'champagne',
      boxTitle: 'Salon d’Or',
      boxSubtitle: 'Édition Limitée · 06',
      recipient: '致 值得庆贺的新程',
      sender: '纸花匣工坊',
      dedication: '愿所有步履都有金穗与拿铁暖光回响，愿你桌前常有清冽松绿与恰到好处的温柔。',
    },
    stems: [
      // 南法枝条骨架与轻盈暖金配花（双橄榄枝 + 金麦穗 + 腊梅 + 双洋甘菊 + 满天星）
      { uid: 'sd1', botanicalId: 'golden_wheat', x: -0.58, y: 0.94, layer: 0, angleDeg: -22, scale: 1.04, withLeaves: true },
      { uid: 'sd2', botanicalId: 'olive_branch', x: -0.44, y: 0.84, layer: 0, angleDeg: -18, scale: 1.0, withLeaves: true },
      { uid: 'sd3', botanicalId: 'olive_branch', x: 0.6, y: 0.88, layer: 0, angleDeg: 24, scale: 1.02, flipX: true, withLeaves: true },
      { uid: 'sd4', botanicalId: 'wintersweet', x: 0.28, y: 0.9, layer: 0, angleDeg: 14, scale: 1.04, withLeaves: false },
      { uid: 'sd5', botanicalId: 'babys_breath', x: 0.0, y: 0.84, layer: 0, angleDeg: 0, scale: 1.06, withLeaves: false },
      { uid: 'sd6', botanicalId: 'chamomile', x: -0.34, y: 0.78, layer: 1, angleDeg: -14, scale: 1.06, withLeaves: true },
      { uid: 'sd7', botanicalId: 'chamomile', x: 0.42, y: 0.74, layer: 1, angleDeg: 18, scale: 1.04, withLeaves: true },
      // 中前层暖金杏桃拿铁满盒圆穹（9 枝饱满暖系大主花与毛茛无缝铺满盒口！）
      { uid: 'sd8', botanicalId: 'cream_tulip', x: -0.16, y: 0.74, layer: 1, angleDeg: -7, scale: 1.1, withLeaves: false },
      { uid: 'sd9', botanicalId: 'latte_dahlia', x: 0.16, y: 0.66, layer: 1, angleDeg: 7, scale: 1.16, withLeaves: false },
      { uid: 'sd10', botanicalId: 'caramel_rose', x: -0.44, y: 0.54, layer: 1, angleDeg: -18, scale: 1.12, withLeaves: false },
      { uid: 'sd11', botanicalId: 'peach_carnation', x: 0.46, y: 0.54, layer: 1, angleDeg: 18, scale: 1.12, withLeaves: false },
      { uid: 'sd12', botanicalId: 'latte_dahlia', x: -0.22, y: 0.46, layer: 2, angleDeg: -10, scale: 1.16, withLeaves: false },
      { uid: 'sd13', botanicalId: 'caramel_rose', x: 0.24, y: 0.46, layer: 2, angleDeg: 11, scale: 1.14, withLeaves: false },
      { uid: 'sd14', botanicalId: 'champagne_ranunculus', x: 0.02, y: 0.44, layer: 2, angleDeg: 1, scale: 1.14, withLeaves: false },
      { uid: 'sd15', botanicalId: 'peach_carnation', x: -0.44, y: 0.4, layer: 2, angleDeg: -18, scale: 1.08, withLeaves: false },
      { uid: 'sd16', botanicalId: 'champagne_ranunculus', x: 0.42, y: 0.4, layer: 2, angleDeg: 17, scale: 1.08, withLeaves: false },
    ],
  },
  {
    id: 'lettre_fleurie',
    name: '莫奈鸢尾铃兰满花信',
    frenchName: 'Lettre Fleurie',
    occasion: '告白 · 邮寄',
    story: '12 枝饱满立体弹跳花信：复古牛皮折纸花瓶里簇拥双枝蓝紫莫奈鸢尾、双腮红芍药、瓷白蝴蝶兰、双枝垂铃兰、奶油郁金香与满天星，合起可寄千里，展开满纸春光。',
    box: {
      structure: 'popup_card',
      widthMm: 148,
      depthMm: 28,
      heightMm: 190,
      paperGsm: 300,
      paperPalette: 'kraft',
      ribbonColor: 'bordeaux_velvet',
      boxTitle: 'Lettre Fleurie',
      boxSubtitle: '寄一封会开花的信',
      recipient: '致 远方的老友',
      sender: '纸花匣工坊',
      dedication: '怕真花经不起千里邮递，便折一封展开就会开花的信。见花如晤，岁岁顺遂。',
    },
    stems: [
      { uid: 'lf1', botanicalId: 'silver_eucalyptus', x: -0.5, y: 0.9, layer: 0, angleDeg: -20, scale: 0.98, withLeaves: true },
      { uid: 'lf2', botanicalId: 'olive_branch', x: 0.5, y: 0.88, layer: 0, angleDeg: 20, scale: 0.98, flipX: true, withLeaves: true },
      { uid: 'lf3', botanicalId: 'monet_iris', x: -0.24, y: 0.86, layer: 0, angleDeg: -10, scale: 1.1, withLeaves: false },
      { uid: 'lf4', botanicalId: 'white_orchid', x: 0.24, y: 0.86, layer: 0, angleDeg: 10, scale: 1.08, withLeaves: false },
      { uid: 'lf5', botanicalId: 'babys_breath', x: 0.0, y: 0.82, layer: 0, angleDeg: 0, scale: 1.04, withLeaves: false },
      { uid: 'lf6', botanicalId: 'monet_iris', x: 0.36, y: 0.68, layer: 1, angleDeg: 15, scale: 1.04, withLeaves: false },
      { uid: 'lf7', botanicalId: 'lily_valley', x: -0.38, y: 0.68, layer: 1, angleDeg: -16, scale: 1.02, withLeaves: true },
      { uid: 'lf8', botanicalId: 'ivory_lisianthus', x: 0.04, y: 0.66, layer: 1, angleDeg: 2, scale: 1.02, withLeaves: false },
      { uid: 'lf9', botanicalId: 'blush_peony', x: -0.2, y: 0.48, layer: 2, angleDeg: -9, scale: 1.12, withLeaves: false },
      { uid: 'lf10', botanicalId: 'blush_peony', x: 0.2, y: 0.46, layer: 2, angleDeg: 9, scale: 1.1, withLeaves: false },
      { uid: 'lf11', botanicalId: 'cream_tulip', x: 0.0, y: 0.5, layer: 2, angleDeg: 0, scale: 1.06, withLeaves: false },
      { uid: 'lf12', botanicalId: 'lily_valley', x: 0.34, y: 0.44, layer: 2, angleDeg: 14, scale: 0.98, withLeaves: true },
    ],
  },
];

const INK = '#4A3631';

/** 绘制带铜版细叶脉的水彩叶片 */
function botanicalLeaf(
  x: number,
  y: number,
  rotDeg: number,
  scaleX: number,
  scaleY: number,
  fill: string,
  veinColor = '#3A4F3E'
): string {
  return `
    <g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scaleX} ${scaleY})">
      <path d="M0 0 C-9 -8 -11 -22 0 -32 C11 -22 9 -8 0 0 Z" fill="${fill}" stroke="${INK}" stroke-width="0.55" stroke-opacity="0.34"/>
      <path d="M0 -2 C-0.5 -11 0.5 -21 0 -29" stroke="${veinColor}" stroke-width="0.85" stroke-opacity="0.65" fill="none"/>
      <path d="M0 -10 L-4.5 -14 M0 -16 L-5 -20 M0 -12 L4.5 -16 M0 -18 L4.8 -22" stroke="${veinColor}" stroke-width="0.5" stroke-opacity="0.48" fill="none"/>
    </g>
  `;
}

/**
 * 雷杜德 (Redouté) × 莫奈水彩铜版植物绘引擎
 * viewBox 均为 0 0 120 180，花茎底端对齐 (60, 176)。
 * 支持 withLeaves 双版本：true = 带叶原枝；false = 纯花无叶（实时隐藏所有叶片与叶柄）
 */
export function getBotanicalSvgInner(id: string, withLeaves = true): string {
  const b = BOTANICAL_MAP[id] || BOTANICALS[0];
  const p = b.primaryHex;
  const s = b.secondaryHex;
  const st = b.stemHex;
  const leaf = (
    x: number,
    y: number,
    rotDeg: number,
    scaleX: number,
    scaleY: number,
    fill: string,
    veinColor = '#3A4F3E'
  ) => (withLeaves ? botanicalLeaf(x, y, rotDeg, scaleX, scaleY, fill, veinColor) : '');

  switch (id) {
    case 'caramel_rose':
    case 'bordeaux_rose': {
      const isBordeaux = id === 'bordeaux_rose';
      const heart = isBordeaux ? '#510C1E' : '#7D4230';
      const mid = isBordeaux ? '#9A223D' : '#BE7B60';
      const outer = isBordeaux ? '#CE5972' : '#E3B69D';
      const rim = isBordeaux ? '#F2B5C0' : '#FBF0E4';
      const gid = `pf-rose-${id}`;

      // 3 圈黄金角螺旋花瓣（外翻柔光 -> 中层绸缎 -> 丝绒花心）
      const outerPetals = Array.from({ length: 7 })
        .map((_, i) => {
          const ang = i * 51.4 + 10;
          return `<path d="M0 -6 C-16 -14 -20 -34 0 -36 C20 -34 16 -14 0 -6 Z" fill="url(#${gid}-out)" stroke="${INK}" stroke-width="0.55" stroke-opacity="0.28" transform="translate(60 50) rotate(${ang})"/>`;
        })
        .join('');

      const midPetals = Array.from({ length: 7 })
        .map((_, i) => {
          const ang = i * 51.4 + 34;
          return `<path d="M0 -4 C-13 -11 -15 -26 0 -27 C15 -26 13 -11 0 -4 Z" fill="url(#${gid}-mid)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.32" transform="translate(60 49) rotate(${ang})"/>`;
        })
        .join('');

      const innerPetals = Array.from({ length: 6 })
        .map((_, i) => {
          const ang = i * 60 + 18;
          return `<path d="M0 -2 C-8 -8 -9 -17 0 -18 C9 -17 8 -8 0 -2 Z" fill="url(#${gid}-in)" stroke="${rim}" stroke-width="0.65" stroke-opacity="0.55" transform="translate(60 48) rotate(${ang})"/>`;
        })
        .join('');

      return `
        <defs>
          <linearGradient id="${gid}-out" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="${mid}"/>
            <stop offset="68%" stop-color="${outer}"/>
            <stop offset="100%" stop-color="${rim}"/>
          </linearGradient>
          <linearGradient id="${gid}-mid" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="${heart}"/>
            <stop offset="62%" stop-color="${mid}"/>
            <stop offset="100%" stop-color="${outer}"/>
          </linearGradient>
          <radialGradient id="${gid}-in" cx="50%" cy="65%" r="65%">
            <stop offset="0%" stop-color="${heart}"/>
            <stop offset="72%" stop-color="${mid}"/>
            <stop offset="100%" stop-color="${rim}"/>
          </radialGradient>
          <linearGradient id="${gid}-leaf" x1="0" y1="1" x2="0.4" y2="0">
            <stop offset="0%" stop-color="#354F3B"/>
            <stop offset="100%" stop-color="#6F9072"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C58 142 57 108 60 72" stroke="${st}" stroke-width="3.6" stroke-linecap="round" fill="none"/>
        ${
          withLeaves
            ? `<path d="M58 134 C48 128 40 120 35 112" stroke="${st}" stroke-width="1.6" fill="none"/>
        <path d="M60 122 C71 116 79 107 85 98" stroke="${st}" stroke-width="1.6" fill="none"/>`
            : ''
        }
        ${leaf(44, 124, -56, 0.92, 0.95, `url(#${gid}-leaf)`)}
        ${leaf(35, 114, -36, 0.74, 0.78, `url(#${gid}-leaf)`)}
        ${leaf(76, 110, 52, 0.9, 0.94, `url(#${gid}-leaf)`)}
        ${leaf(85, 100, 34, 0.72, 0.76, `url(#${gid}-leaf)`)}
        <path d="M60 76 C52 82 46 88 45 94 C53 90 58 84 60 78 Z" fill="#46684C"/>
        <path d="M60 76 C68 82 74 88 75 94 C67 90 62 84 60 78 Z" fill="#3D5E43"/>
        ${outerPetals}
        ${midPetals}
        ${innerPetals}
        <path d="M55 48 C56 42 64 42 65 47 C66 52 58 55 55 50 C54 47 58 45 61 47" stroke="${rim}" stroke-width="1.2" stroke-opacity="0.78" fill="none" stroke-linecap="round"/>
      `;
    }

    case 'cream_tulip': {
      const gid = 'pf-tulip';
      return `
        <defs>
          <linearGradient id="${gid}-outer" x1="0" y1="1" x2="0.2" y2="0">
            <stop offset="0%" stop-color="#D7B78E"/>
            <stop offset="35%" stop-color="#F1D9BC"/>
            <stop offset="100%" stop-color="#FFFDF8"/>
          </linearGradient>
          <linearGradient id="${gid}-inner" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#E5C59A"/>
            <stop offset="55%" stop-color="#FAF0DF"/>
            <stop offset="100%" stop-color="#FFFFFF"/>
          </linearGradient>
          <linearGradient id="${gid}-leaf" x1="0" y1="1" x2="0.3" y2="0">
            <stop offset="0%" stop-color="#48694D"/>
            <stop offset="65%" stop-color="#769A78"/>
            <stop offset="100%" stop-color="#9EBC9B"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C62 142 56 106 60 72" stroke="${st}" stroke-width="3.8" stroke-linecap="round" fill="none"/>
        ${
          withLeaves
            ? `<path d="M60 164 C39 138 30 104 37 74 C44 104 51 130 60 152 Z" fill="url(#${gid}-leaf)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.3"/>
        <path d="M40 94 C44 116 50 136 58 154" stroke="#426046" stroke-width="0.65" stroke-opacity="0.5" fill="none"/>
        <path d="M61 158 C80 132 88 100 82 78 C75 104 68 128 60 146 Z" fill="url(#${gid}-leaf)" opacity="0.88" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.28"/>`
            : ''
        }
        <!-- 郁金香五瓣水彩杯状结构 -->
        <path d="M44 58 C42 30 50 18 60 14 C70 18 78 30 76 58 C74 71 67 77 60 77 C53 77 46 71 44 58 Z" fill="url(#${gid}-outer)" stroke="${INK}" stroke-width="0.55" stroke-opacity="0.28"/>
        <path d="M37 52 C35 28 45 16 55 21 C59 35 60 56 58 76 C45 75 38 66 37 52 Z" fill="url(#${gid}-inner)" stroke="${INK}" stroke-width="0.55" stroke-opacity="0.32"/>
        <path d="M83 52 C85 28 75 16 65 21 C61 35 60 56 62 76 C75 75 82 66 83 52 Z" fill="url(#${gid}-outer)" stroke="${INK}" stroke-width="0.55" stroke-opacity="0.3"/>
        <path d="M48 54 C47 32 53 19 60 16 C67 19 73 32 72 54 C71 69 66 76 60 76 C54 76 49 69 48 54 Z" fill="url(#${gid}-inner)" opacity="0.96" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26"/>
        <path d="M60 22 C60 40 60 58 60 73 M53 28 C52 44 54 60 57 73 M67 28 C68 44 66 60 63 73" stroke="#CFA97E" stroke-width="0.65" stroke-opacity="0.45" fill="none"/>
      `;
    }

    case 'blush_peony': {
      const gid = 'pf-peony';
      const ring1 = Array.from({ length: 9 })
        .map((_, i) => {
          const deg = i * 40 + 8;
          return `<path d="M0 -6 C-15 -14 -22 -30 -10 -36 C-3 -39 3 -39 10 -36 C22 -30 15 -14 0 -6 Z" fill="url(#${gid}-p1)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.24" transform="translate(60 48) rotate(${deg})"/>`;
        })
        .join('');
      const ring2 = Array.from({ length: 8 })
        .map((_, i) => {
          const deg = i * 45 + 26;
          return `<path d="M0 -4 C-12 -10 -16 -24 -6 -28 C0 -30 6 -28 6 -28 C16 -24 12 -10 0 -4 Z" fill="url(#${gid}-p2)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.26" transform="translate(60 47) rotate(${deg})"/>`;
        })
        .join('');
      const stamens = Array.from({ length: 12 })
        .map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const x = 60 + Math.cos(a) * 6.5;
          const y = 47 + Math.sin(a) * 6.5;
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.5" fill="#E8BF68"/>`;
        })
        .join('');

      return `
        <defs>
          <linearGradient id="${gid}-p1" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#C97E88"/>
            <stop offset="58%" stop-color="#E7B3BA"/>
            <stop offset="100%" stop-color="#FFF2F4"/>
          </linearGradient>
          <linearGradient id="${gid}-p2" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#B96573"/>
            <stop offset="65%" stop-color="#E4A7B0"/>
            <stop offset="100%" stop-color="#FDE8EB"/>
          </linearGradient>
          <linearGradient id="${gid}-leaf" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#3E5C45"/>
            <stop offset="100%" stop-color="#76997B"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C59 140 61 106 60 72" stroke="${st}" stroke-width="3.8" stroke-linecap="round" fill="none"/>
        ${leaf(46, 128, -58, 1.0, 1.02, `url(#${gid}-leaf)`)}
        ${leaf(74, 118, 56, 0.96, 1.0, `url(#${gid}-leaf)`)}
        ${leaf(48, 96, -42, 0.72, 0.78, `url(#${gid}-leaf)`)}
        ${ring1}
        ${ring2}
        <circle cx="60" cy="47" r="9.5" fill="#B55967" opacity="0.55"/>
        ${stamens}
        <circle cx="60" cy="47" r="3.4" fill="#F5D58B"/>
      `;
    }

    case 'champagne_ranunculus': {
      const gid = 'pf-ranun';
      // 28 片黄金角螺旋层叠毛茛花瓣
      const petals = Array.from({ length: 24 })
        .map((_, i) => {
          const layerT = 1 - i / 23; // 1 = outer, 0 = center
          const r = 6 + layerT * 24;
          const deg = i * 137.5;
          const w = 7 + layerT * 10;
          const col = i < 8 ? `url(#${gid}-out)` : i < 16 ? `url(#${gid}-mid)` : `url(#${gid}-in)`;
          return `<path d="M0 -2 C${(-w * 0.8).toFixed(1)} ${(-r * 0.45).toFixed(1)} ${(-w * 0.75).toFixed(
            1
          )} ${(-r * 1.05).toFixed(1)} 0 ${(-r).toFixed(1)} C${(w * 0.75).toFixed(1)} ${(-r * 1.05).toFixed(
            1
          )} ${(w * 0.8).toFixed(1)} ${(-r * 0.45).toFixed(1)} 0 -2 Z" fill="${col}" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.25" transform="translate(60 47) rotate(${deg.toFixed(
            1
          )})"/>`;
        })
        .join('');

      return `
        <defs>
          <linearGradient id="${gid}-out" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#D5A670"/>
            <stop offset="65%" stop-color="#EED2A8"/>
            <stop offset="100%" stop-color="#FFF9EE"/>
          </linearGradient>
          <linearGradient id="${gid}-mid" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#C18B54"/>
            <stop offset="70%" stop-color="#E5BF8D"/>
            <stop offset="100%" stop-color="#FAF0DC"/>
          </linearGradient>
          <linearGradient id="${gid}-in" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#8A6D43"/>
            <stop offset="65%" stop-color="#CFA06A"/>
            <stop offset="100%" stop-color="#F2D8AE"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C60 138 58 104 60 66" stroke="${st}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
        ${leaf(48, 128, -48, 0.8, 0.82, '#628465')}
        ${leaf(72, 114, 46, 0.74, 0.76, '#56785A')}
        ${petals}
        <circle cx="60" cy="47" r="4.2" fill="#8B9962" opacity="0.88"/>
      `;
    }

    case 'ivory_lisianthus': {
      const gid = 'pf-lis';
      return `
        <defs>
          <linearGradient id="${gid}-pet" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#D6DAB9"/>
            <stop offset="32%" stop-color="#F2EDE1"/>
            <stop offset="100%" stop-color="#FFFFFF"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C59 136 58 98 60 58" stroke="${st}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M59 114 C44 104 36 86 37 64" stroke="${st}" stroke-width="2.2" stroke-linecap="round" fill="none"/>
        <path d="M60 102 C75 92 84 78 86 62" stroke="${st}" stroke-width="2.1" stroke-linecap="round" fill="none"/>
        ${leaf(46, 134, -46, 0.74, 0.8, '#6B8B6F')}
        ${leaf(74, 124, 44, 0.72, 0.78, '#618066')}
        <!-- 螺旋花苞 -->
        <g transform="translate(37 56) rotate(-18)">
          <path d="M0 10 C-9 4 -8 -12 0 -18 C8 -12 9 4 0 10 Z" fill="url(#${gid}-pet)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.3"/>
          <path d="M-3 6 C-1 -4 2 -10 0 -17" stroke="#A6B08E" stroke-width="0.7" fill="none"/>
        </g>
        <g transform="translate(86 56) rotate(20)">
          <path d="M0 9 C-8 3 -7 -10 0 -15 C7 -10 8 3 0 9 Z" fill="url(#${gid}-pet)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.3"/>
        </g>
        <!-- 主花五瓣波浪裙边 -->
        ${Array.from({ length: 5 })
          .map((_, i) => {
            const deg = i * 72 - 18;
            return `<path d="M0 0 C-14 -10 -18 -28 -6 -32 C0 -34 6 -34 10 -30 C18 -24 14 -10 0 0 Z" fill="url(#${gid}-pet)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26" transform="translate(60 44) rotate(${deg})"/>`;
          })
          .join('')}
        <circle cx="60" cy="44" r="6.5" fill="#C9CE9F" opacity="0.8"/>
        <circle cx="60" cy="44" r="3" fill="#E6C96E"/>
      `;
    }

    case 'atelier_sunflower': {
      const gid = 'pf-sun';
      const backPetals = Array.from({ length: 14 })
        .map((_, i) => {
          const deg = i * (360 / 14) + 12;
          return `<path d="M0 -14 C-5 -24 -4 -36 0 -41 C4 -36 5 -24 0 -14 Z" fill="url(#${gid}-p2)" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.24" transform="translate(60 49) rotate(${deg.toFixed(1)})"/>`;
        })
        .join('');
      const frontPetals = Array.from({ length: 14 })
        .map((_, i) => {
          const deg = i * (360 / 14);
          return `<path d="M0 -13 C-5.5 -23 -4.5 -35 0 -39 C4.5 -35 5.5 -23 0 -13 Z" fill="url(#${gid}-p1)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.28" transform="translate(60 49) rotate(${deg.toFixed(1)})"/>`;
        })
        .join('');
      return `
        <defs>
          <linearGradient id="${gid}-p1" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#BA7224"/>
            <stop offset="55%" stop-color="#E2A83D"/>
            <stop offset="100%" stop-color="#FBE08C"/>
          </linearGradient>
          <linearGradient id="${gid}-p2" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#9A591B"/>
            <stop offset="100%" stop-color="#DF9E35"/>
          </linearGradient>
          <radialGradient id="${gid}-core" cx="42%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#7A4C2C"/>
            <stop offset="68%" stop-color="#4A2C1B"/>
            <stop offset="100%" stop-color="#311C11"/>
          </radialGradient>
        </defs>
        <path d="M60 176 C60 138 60 100 60 68" stroke="${st}" stroke-width="4.4" stroke-linecap="round" fill="none"/>
        ${leaf(44, 124, -58, 1.04, 1.06, '#577851')}
        ${leaf(76, 112, 54, 0.96, 1.0, '#4B6B46')}
        ${backPetals}
        ${frontPetals}
        <circle cx="60" cy="49" r="15.5" fill="url(#${gid}-core)" stroke="${INK}" stroke-width="0.6"/>
        <circle cx="60" cy="49" r="11" fill="none" stroke="#C8934B" stroke-width="0.9" stroke-dasharray="1.5 2.5"/>
        <circle cx="60" cy="49" r="6" fill="none" stroke="#DFB164" stroke-width="0.8" stroke-dasharray="1.2 2"/>
      `;
    }

    case 'vintage_hydrangea': {
      const gid = 'pf-hyd';
      const nodes: [number, number, string, number][] = [
        [44, 31, `url(#${gid}-a)`, 0.96],
        [60, 23, `url(#${gid}-b)`, 1.0],
        [76, 31, `url(#${gid}-c)`, 0.96],
        [34, 46, `url(#${gid}-b)`, 0.94],
        [49, 43, `url(#${gid}-c)`, 1.04],
        [66, 42, `url(#${gid}-a)`, 1.04],
        [84, 46, `url(#${gid}-b)`, 0.94],
        [40, 61, `url(#${gid}-a)`, 0.96],
        [56, 58, `url(#${gid}-b)`, 1.05],
        [73, 59, `url(#${gid}-c)`, 1.0],
        [61, 33, `url(#${gid}-c)`, 0.94],
        [50, 52, `url(#${gid}-a)`, 0.92],
        [70, 50, `url(#${gid}-b)`, 0.92],
      ];
      const florets = nodes
        .map(
          ([cx, cy, fill, sc], i) => `
          <g transform="translate(${cx} ${cy}) rotate(${(i * 23) % 45}) scale(${sc})">
            <path d="M0 -2 C-6 -4 -10 -12 0 -13 C10 -12 6 -4 0 -2 Z" fill="${fill}" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.24"/>
            <path d="M0 2 C-6 4 -10 12 0 13 C10 12 6 4 0 2 Z" fill="${fill}" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.24"/>
            <path d="M-2 0 C-4 -6 -12 -10 -13 0 C-12 10 -4 6 -2 0 Z" fill="${fill}" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.24"/>
            <path d="M2 0 C4 -6 12 -10 13 0 C12 10 4 6 2 0 Z" fill="${fill}" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.24"/>
            <circle cx="0" cy="0" r="2.2" fill="#F5F3EA"/>
          </g>`
        )
        .join('');
      return `
        <defs>
          <radialGradient id="${gid}-a" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stop-color="#DCE8F0"/>
            <stop offset="100%" stop-color="#7793A8"/>
          </radialGradient>
          <radialGradient id="${gid}-b" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stop-color="#E7E6F2"/>
            <stop offset="100%" stop-color="#929BB5"/>
          </radialGradient>
          <radialGradient id="${gid}-c" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stop-color="#EFF5F2"/>
            <stop offset="100%" stop-color="#90AEAC"/>
          </radialGradient>
        </defs>
        <path d="M60 176 C60 138 60 104 60 72" stroke="${st}" stroke-width="4" stroke-linecap="round" fill="none"/>
        ${leaf(44, 120, -56, 1.04, 1.06, '#55745C')}
        ${leaf(76, 114, 54, 1.0, 1.02, '#4A6851')}
        <circle cx="60" cy="46" r="30" fill="#6F8696" opacity="0.24"/>
        ${florets}
      `;
    }

    case 'lily_valley': {
      const gid = 'pf-lily';
      return `
        <defs>
          <linearGradient id="${gid}-bell" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#DCE5D0"/>
            <stop offset="35%" stop-color="#FAF7F0"/>
            <stop offset="100%" stop-color="#FFFFFF"/>
          </linearGradient>
          <linearGradient id="${gid}-leaf" x1="0" y1="1" x2="0.2" y2="0">
            <stop offset="0%" stop-color="#3C5E44"/>
            <stop offset="100%" stop-color="#769B7B"/>
          </linearGradient>
        </defs>
        <path d="M56 176 C49 130 47 78 62 32 C69 16 84 15 92 25" stroke="${st}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
        ${
          withLeaves
            ? `<path d="M56 164 C30 128 21 82 34 42 C42 82 48 122 57 154 Z" fill="url(#${gid}-leaf)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.28"/>
        <path d="M36 68 C40 100 47 128 55 152" stroke="#39573F" stroke-width="0.65" stroke-opacity="0.5" fill="none"/>
        <path d="M58 158 C78 134 88 100 82 66 C74 100 68 128 58 148 Z" fill="url(#${gid}-leaf)" opacity="0.78"/>`
            : ''
        }
        ${[
          [87, 30, 0.95],
          [76, 44, 1.04],
          [67, 60, 1.08],
          [59, 78, 1.02],
          [56, 97, 0.96],
          [56, 114, 0.86],
        ]
          .map(
            ([x, y, sc]) => `
          <g transform="translate(${x} ${y}) scale(${sc})">
            <path d="M-2 -8 C0 -4 4 -2 6 1" stroke="${st}" stroke-width="1.3" fill="none"/>
            <path d="M-7 2 C-7 -5 7 -5 7 2 L9 10 C6 8 3 11 0 9 C-3 11 -6 8 -9 10 Z" fill="url(#${gid}-bell)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.34"/>
          </g>`
          )
          .join('')}
      `;
    }

    case 'holly_berries': {
      const gid = 'pf-holly';
      return `
        <defs>
          <linearGradient id="${gid}-leaf" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#224532"/>
            <stop offset="100%" stop-color="#4B7B5E"/>
          </linearGradient>
          <radialGradient id="${gid}-berry" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stop-color="#F6939D"/>
            <stop offset="32%" stop-color="#C9293D"/>
            <stop offset="100%" stop-color="#76101E"/>
          </radialGradient>
        </defs>
        <path d="M60 176 C59 134 58 88 60 28" stroke="#5A3F30" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        ${
          withLeaves
            ? `<!-- 锯齿冬青水彩叶 -->
        <path d="M59 116 C44 114 33 108 22 96 C31 94 31 86 27 80 C37 84 44 82 48 76 C52 88 56 102 59 116 Z" fill="url(#${gid}-leaf)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.32"/>
        <path d="M60 100 C76 96 87 90 98 76 C89 74 88 66 92 60 C82 64 75 63 70 58 C66 72 63 86 60 100 Z" fill="url(#${gid}-leaf)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.32"/>
        <path d="M59 74 C44 70 34 62 28 48 C36 48 39 40 38 33 C47 40 52 46 59 68 Z" fill="url(#${gid}-leaf)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.32"/>
        <path d="M60 58 C75 52 85 44 90 30 C82 32 79 25 80 18 C72 26 66 36 60 54 Z" fill="url(#${gid}-leaf)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.32"/>`
            : ''
        }
        ${[
          [53, 46], [64, 42], [59, 55], [47, 74], [56, 82], [68, 76], [62, 91], [57, 29], [66, 33], [50, 58], [69, 64],
        ]
          .map(
            ([x, y]) => `
          <circle cx="${x}" cy="${y}" r="6.1" fill="url(#${gid}-berry)" stroke="#62101C" stroke-width="0.45"/>
          <ellipse cx="${x - 1.9}" cy="${y - 2}" rx="1.9" ry="1.3" fill="#FFE6E9" opacity="0.88"/>`
          )
          .join('')}
      `;
    }

    case 'babys_breath': {
      const puffs = [
        [35, 48], [47, 29], [62, 20], [79, 30], [88, 49],
        [43, 62], [60, 42], [75, 58], [51, 76], [69, 72], [29, 68], [89, 70], [60, 62],
      ]
        .map(
          ([x, y]) => `
          <path d="M60 108 Q${(60 + x) / 2} ${(108 + y) / 2 + 6} ${x} ${y}" stroke="${st}" stroke-width="1.05" opacity="0.72" fill="none"/>
          <circle cx="${x}" cy="${y}" r="5.6" fill="#FAF6EE" stroke="#DDD2BF" stroke-width="0.6"/>
          <circle cx="${x + 3.6}" cy="${y - 2.6}" r="3.8" fill="#FFFFFF"/>
          <circle cx="${x - 3.6}" cy="${y + 2}" r="3.4" fill="#F4EDE0"/>
          <circle cx="${x}" cy="${y}" r="1.2" fill="#DDD2B4"/>`
        )
        .join('');
      return `
        <path d="M60 176 L60 104" stroke="${st}" stroke-width="2.6" stroke-linecap="round"/>
        ${puffs}
      `;
    }

    case 'blue_eryngium': {
      const gid = 'pf-eryn';
      return `
        <defs>
          <radialGradient id="${gid}-cone" cx="38%" cy="32%" r="70%">
            <stop offset="0%" stop-color="#A7C4DB"/>
            <stop offset="62%" stop-color="#587692"/>
            <stop offset="100%" stop-color="#354C61"/>
          </radialGradient>
        </defs>
        <path d="M60 176 C60 132 59 94 60 50" stroke="${st}" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M59 108 C44 96 36 82 34 62" stroke="${st}" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M61 98 C76 88 85 76 86 58" stroke="${st}" stroke-width="2" stroke-linecap="round" fill="none"/>
        ${[
          [60, 40, 1.06],
          [34, 56, 0.78],
          [86, 52, 0.78],
        ]
          .map(
            ([x, y, sc]) => `
          <g transform="translate(${x} ${y}) scale(${sc})">
            <polygon points="0,-24 3.5,-7 22,-11 7,1 18,16 0,7 -18,16 -7,1 -22,-11 -3.5,-7" fill="#89A9C3" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.34"/>
            <ellipse cx="0" cy="-2" rx="9" ry="12.5" fill="url(#${gid}-cone)"/>
            <circle cx="-3" cy="-5" r="1.2" fill="#E6F2FA"/><circle cx="3" cy="-2" r="1.2" fill="#E6F2FA"/>
            <circle cx="0" cy="4" r="1.2" fill="#E6F2FA"/><circle cx="0" cy="-8" r="1.1" fill="#E6F2FA"/>
          </g>`
          )
          .join('')}
      `;
    }

    case 'chamomile':
      return `
        <path d="M60 176 C59 134 58 94 60 44" stroke="${st}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
        <path d="M59 112 C42 100 34 84 34 66" stroke="${st}" stroke-width="1.9" stroke-linecap="round" fill="none"/>
        <path d="M61 102 C78 92 86 78 86 62" stroke="${st}" stroke-width="1.9" stroke-linecap="round" fill="none"/>
        ${[
          [60, 38, 1.06],
          [34, 62, 0.82],
          [86, 58, 0.8],
        ]
          .map(([x, y, sc]) => {
            const pet = Array.from({ length: 14 })
              .map(
                (_, i) =>
                  `<ellipse cx="0" cy="-13" rx="3.1" ry="8.4" fill="#FCF9F2" stroke="#D8CEBC" stroke-width="0.55" transform="rotate(${(
                    i *
                    (360 / 14)
                  ).toFixed(1)})"/>`
              )
              .join('');
            return `<g transform="translate(${x} ${y}) scale(${sc})">${pet}<circle cx="0" cy="0" r="6.8" fill="#E0AE42" stroke="#B68324" stroke-width="0.6"/><circle cx="-1.5" cy="-1.5" r="2.2" fill="#F8DB85" opacity="0.7"/></g>`;
          })
          .join('')}
      `;

    case 'wintersweet':
      return `
        <path d="M58 176 C58 134 54 96 66 54 C71 38 76 26 84 18" stroke="${st}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M58 110 C42 92 34 74 28 52" stroke="${st}" stroke-width="2.2" stroke-linecap="round" fill="none"/>
        <path d="M64 70 C78 60 88 52 96 42" stroke="${st}" stroke-width="1.9" stroke-linecap="round" fill="none"/>
        ${[
          [74, 34, 0.96], [64, 56, 1.08], [40, 74, 0.92], [30, 52, 0.86], [88, 48, 0.84], [56, 94, 0.94],
        ]
          .map(
            ([x, y, sc]) => `
          <g transform="translate(${x} ${y}) scale(${sc})">
            ${Array.from({ length: 6 })
              .map(
                (_, i) =>
                  `<ellipse cx="0" cy="-8" rx="4.2" ry="7.4" fill="${
                    i % 2 === 0 ? '#F9E18E' : '#E3B94E'
                  }" stroke="#B3872E" stroke-width="0.45" transform="rotate(${i * 60})"/>`
              )
              .join('')}
            <circle cx="0" cy="0" r="3.4" fill="#8C3626"/>
          </g>`
          )
          .join('')}
      `;

    case 'silver_eucalyptus': {
      const gid = 'pf-seuc';
      return `
        <defs>
          <radialGradient id="${gid}-l" cx="35%" cy="32%" r="72%">
            <stop offset="0%" stop-color="#B6D3C9"/>
            <stop offset="68%" stop-color="#6A8E82"/>
            <stop offset="100%" stop-color="#4A6B60"/>
          </radialGradient>
        </defs>
        <path d="M60 176 C58 128 57 78 61 18" stroke="${st}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
        ${[
          [44, 134, -28, 12.2], [75, 126, 26, 12.2],
          [42, 108, -32, 13.2], [77, 100, 30, 13.2],
          [43, 82, -28, 12.6], [76, 74, 28, 12.6],
          [46, 56, -24, 11.2], [74, 50, 24, 11.2],
          [50, 34, -18, 9.2], [69, 30, 18, 9.2],
          [61, 18, 0, 7.6],
        ]
          .map(
            ([x, y, rot, r]) => `
          <g transform="translate(${x} ${y}) rotate(${rot})">
            <ellipse cx="0" cy="0" rx="${r}" ry="${(r * 0.84).toFixed(1)}" fill="url(#${gid}-l)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.32"/>
            <line x1="0" y1="${(r * 0.72).toFixed(1)}" x2="0" y2="${(-r * 0.65).toFixed(1)}" stroke="#3E5C52" stroke-width="0.6" stroke-opacity="0.5"/>
          </g>`
          )
          .join('')}
      `;
    }

    case 'willow_eucalyptus': {
      const gid = 'pf-weuc';
      return `
        <defs>
          <linearGradient id="${gid}-l" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#446859"/>
            <stop offset="100%" stop-color="#92B8A7"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C56 126 52 74 62 18" stroke="${st}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
        <path d="M56 120 C40 94 28 66 24 38" stroke="${st}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <path d="M57 104 C74 82 86 58 92 34" stroke="${st}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        ${[
          [44, 120, -42], [74, 112, 42], [40, 92, -48], [76, 86, 46],
          [44, 64, -38], [74, 58, 38], [48, 38, -28], [72, 34, 28],
          [26, 54, -55], [90, 48, 55], [62, 18, 0],
        ]
          .map(
            ([x, y, rot]) => `
          <g transform="translate(${x} ${y}) rotate(${rot})">
            <ellipse cx="0" cy="0" rx="4.4" ry="15.5" fill="url(#${gid}-l)" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.28"/>
            <line x1="0" y1="12" x2="0" y2="-12" stroke="#365448" stroke-width="0.5" stroke-opacity="0.5"/>
          </g>`
          )
          .join('')}
      `;
    }

    case 'noble_pine': {
      const needles = Array.from({ length: 14 })
        .map((_, i) => {
          const y = 24 + i * 9.5;
          const span = 14 + Math.sin((i / 13) * Math.PI) * 28;
          return `
            <path d="M60 ${y} Q${(60 - span * 0.5).toFixed(1)} ${y - 4} ${(60 - span).toFixed(1)} ${
            y - 13
          }" stroke="#325945" stroke-width="2.6" stroke-linecap="round" fill="none"/>
            <path d="M60 ${y} Q${(60 + span * 0.5).toFixed(1)} ${y - 4} ${(60 + span).toFixed(1)} ${
            y - 13
          }" stroke="#59866E" stroke-width="2.6" stroke-linecap="round" fill="none"/>
            <path d="M60 ${y + 3} L${(60 - span * 0.82).toFixed(1)} ${y - 4}" stroke="#254736" stroke-width="1.8" stroke-linecap="round"/>
            <path d="M60 ${y + 3} L${(60 + span * 0.82).toFixed(1)} ${y - 4}" stroke="#3F6D56" stroke-width="1.8" stroke-linecap="round"/>
          `;
        })
        .join('');
      return `
        <path d="M60 176 L60 20" stroke="${st}" stroke-width="3.6" stroke-linecap="round"/>
        ${needles}
      `;
    }

    case 'olive_branch':
      return `
        <path d="M60 176 C58 130 56 80 62 20" stroke="${st}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
        ${[
          [44, 126, -38], [76, 118, 38], [42, 98, -40], [77, 90, 40],
          [44, 70, -35], [75, 62, 35], [48, 42, -28], [72, 36, 28], [62, 20, 4],
        ]
          .map(
            ([x, y, rot], i) =>
              botanicalLeaf(x, y, rot, 0.72, 0.96, i % 2 === 0 ? '#748B68' : '#A6BA99', '#4A5D41')
          )
          .join('')}
        <ellipse cx="52" cy="84" rx="5.2" ry="7" fill="#505E43" stroke="${INK}" stroke-width="0.45"/>
        <ellipse cx="50.5" cy="82" rx="1.4" ry="2.2" fill="#A7B599" opacity="0.65"/>
        <ellipse cx="68" cy="54" rx="4.8" ry="6.4" fill="#505E43" stroke="${INK}" stroke-width="0.45"/>
      `;

    case 'gilded_pinecone': {
      const gid = 'pf-cone';
      return `
        <defs>
          <linearGradient id="${gid}-sc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#E7C58B"/>
            <stop offset="55%" stop-color="#A67448"/>
            <stop offset="100%" stop-color="#684327"/>
          </linearGradient>
        </defs>
        <path d="M60 176 L60 90" stroke="${st}" stroke-width="3.4" stroke-linecap="round"/>
        <ellipse cx="60" cy="64" rx="22" ry="30" fill="#5D3A21"/>
        ${[
          [60, 40], [50, 49], [70, 49], [44, 61], [60, 59], [76, 61], [48, 73], [60, 73], [72, 73], [60, 84],
        ]
          .map(
            ([x, y]) => `
          <path d="M${x - 9.5} ${y} Q${x} ${y - 10.5} ${x + 9.5} ${y} Q${x} ${y + 6.5} ${x - 9.5} ${y} Z" fill="url(#${gid}-sc)" stroke="#F4D8A3" stroke-width="0.9"/>`
          )
          .join('')}
      `;
    }

    case 'golden_wheat':
      return `
        <path d="M60 176 C60 132 59 86 60 22" stroke="${st}" stroke-width="2.2" stroke-linecap="round" fill="none"/>
        ${Array.from({ length: 8 })
          .map((_, i) => {
            const y = 26 + i * 11;
            return `
              <ellipse cx="53" cy="${y}" rx="4.2" ry="9" transform="rotate(-24 53 ${y})" fill="#D2AC65" stroke="#9E7A3C" stroke-width="0.45"/>
              <ellipse cx="67" cy="${y + 3}" rx="4.2" ry="9" transform="rotate(24 67 ${y + 3})" fill="#EBD296" stroke="#9E7A3C" stroke-width="0.45"/>
              <line x1="50" y1="${y - 6}" x2="41" y2="${y - 21}" stroke="#DEC080" stroke-width="0.85"/>
              <line x1="70" y1="${y - 3}" x2="79" y2="${y - 18}" stroke="#DEC080" stroke-width="0.85"/>
            `;
          })
          .join('')}
      `;

    case 'velvet_bow_pick': {
      const gid = 'pf-bow';
      return `
        <defs>
          <linearGradient id="${gid}-r" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#C94E69"/>
            <stop offset="55%" stop-color="#8F203B"/>
            <stop offset="100%" stop-color="#5D1022"/>
          </linearGradient>
        </defs>
        <path d="M60 176 L60 72" stroke="${st}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M60 66 C48 82 38 104 34 128 L46 122 C50 102 55 86 60 74 Z" fill="url(#${gid}-r)"/>
        <path d="M60 66 C72 82 82 104 86 128 L74 122 C70 102 65 86 60 74 Z" fill="#6F1429"/>
        <path d="M60 64 C38 40 16 44 18 64 C20 80 42 78 60 68 Z" fill="url(#${gid}-r)" stroke="#530D1E" stroke-width="0.5"/>
        <path d="M60 64 C82 40 104 44 102 64 C100 80 78 78 60 68 Z" fill="url(#${gid}-r)" stroke="#530D1E" stroke-width="0.5"/>
        <rect x="53" y="57" width="14" height="14" rx="5" fill="#661226"/>
      `;
    }

    case 'wax_seal_charm':
      return `
        <path d="M60 176 L60 88" stroke="${st}" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="34" y="34" width="52" height="62" rx="3" fill="${s}" stroke="#C9B79C" stroke-width="1.3"/>
        <rect x="39" y="39" width="42" height="52" rx="1.5" fill="none" stroke="#D8C8AE" stroke-width="0.8"/>
        <line x1="46" y1="51" x2="74" y2="51" stroke="#9B8A79" stroke-width="1.2"/>
        <line x1="48" y1="59" x2="72" y2="59" stroke="#B6A593" stroke-width="1"/>
        <circle cx="60" cy="77" r="10.5" fill="${p}"/>
        <circle cx="60" cy="77" r="7.4" fill="none" stroke="#E8C2A0" stroke-width="0.9"/>
        <text x="60" y="80.5" text-anchor="middle" font-size="8" font-family="Georgia,serif" fill="#FAF0DF">PF</text>
      `;

    case 'white_orchid': {
      const gid = 'pf-orc';
      const bloom = (cx: number, cy: number, sc: number, rot: number) => `
        <g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${sc})">
          <ellipse cx="0" cy="-14" rx="7.5" ry="12" fill="url(#${gid}-p)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
          <ellipse cx="-10" cy="9" rx="7" ry="11" transform="rotate(-38 -10 9)" fill="url(#${gid}-p)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
          <ellipse cx="10" cy="9" rx="7" ry="11" transform="rotate(38 10 9)" fill="url(#${gid}-p)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
          <path d="M-2 -1 C-10 -14 -24 -10 -22 3 C-20 14 -7 12 -2 4 Z" fill="url(#${gid}-w)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26"/>
          <path d="M2 -1 C10 -14 24 -10 22 3 C20 14 7 12 2 4 Z" fill="url(#${gid}-w)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26"/>
          <path d="M0 -2 C-6 2 -7 11 0 14 C7 11 6 2 0 -2 Z" fill="url(#${gid}-lip)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.28"/>
          <circle cx="0" cy="1" r="3" fill="#E9BE58"/>
        </g>`;
      return `
        <defs>
          <radialGradient id="${gid}-w" cx="45%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="72%" stop-color="#F7F2E7"/>
            <stop offset="100%" stop-color="#E6DCCB"/>
          </radialGradient>
          <linearGradient id="${gid}-p" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FDFBF6"/>
            <stop offset="100%" stop-color="#E8DFCE"/>
          </linearGradient>
          <radialGradient id="${gid}-lip" cx="50%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#F4C977"/>
            <stop offset="55%" stop-color="#E4A2AF"/>
            <stop offset="100%" stop-color="#B96578"/>
          </radialGradient>
        </defs>
        <path d="M54 176 C52 132 54 90 62 56 C67 36 78 24 91 26" stroke="${st}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M53 162 C34 150 24 134 29 124 C39 126 49 142 54 156 Z" fill="#466F55" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26"/>
        <path d="M55 158 C74 148 82 134 77 125 C68 128 60 142 55 154 Z" fill="#558063" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26"/>
        <ellipse cx="92" cy="27" rx="5.5" ry="7.5" transform="rotate(42 92 27)" fill="#F3ECE0" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.24"/>
        <ellipse cx="83" cy="21" rx="4.5" ry="6" transform="rotate(24 83 21)" fill="#EDE4D5" stroke="${INK}" stroke-width="0.4" stroke-opacity="0.22"/>
        ${bloom(74, 41, 0.76, 18)}
        ${bloom(58, 66, 0.94, -10)}
        ${bloom(46, 98, 1.0, -18)}
      `;
    }

    case 'latte_dahlia': {
      const gid = 'pf-dah';
      const ring = (n: number, r: number, len: number, w: number, fill: string, off: number) =>
        Array.from({ length: n })
          .map((_, i) => {
            const deg = i * (360 / n) + off;
            return `<path d="M0 -${r} C-${w} -${r + len * 0.45} -${w * 0.65} -${r + len * 0.88} 0 -${r + len} C${w * 0.65} -${r + len * 0.88} ${w} -${r + len * 0.45} 0 -${r} Z" fill="${fill}" stroke="${INK}" stroke-width="0.38" stroke-opacity="0.24" transform="translate(60 52) rotate(${deg.toFixed(1)})"/>`;
          })
          .join('');
      return `
        <defs>
          <linearGradient id="${gid}-o" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#D7B2A1"/>
            <stop offset="58%" stop-color="#F2DDD0"/>
            <stop offset="100%" stop-color="#FFF9F3"/>
          </linearGradient>
          <linearGradient id="${gid}-m" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#C8937E"/>
            <stop offset="65%" stop-color="#EBC8B8"/>
            <stop offset="100%" stop-color="#FBF0E6"/>
          </linearGradient>
          <radialGradient id="${gid}-c" cx="45%" cy="42%" r="60%">
            <stop offset="0%" stop-color="#B9765E"/>
            <stop offset="60%" stop-color="#D9A089"/>
            <stop offset="100%" stop-color="#F2D4C4"/>
          </radialGradient>
        </defs>
        <path d="M60 176 C59 138 60 100 60 72" stroke="${st}" stroke-width="3.8" stroke-linecap="round" fill="none"/>
        <path d="M59 116 C73 105 83 93 88 79" stroke="${st}" stroke-width="2.1" stroke-linecap="round" fill="none"/>
        <circle cx="89" cy="75" r="7.5" fill="url(#${gid}-c)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.26"/>
        ${leaf(43, 126, -54, 1.0, 0.96, '#507257')}
        ${leaf(75, 134, 52, 0.94, 0.92, '#47684F')}
        ${ring(16, 12, 26, 6.2, `url(#${gid}-o)`, 11)}
        ${ring(14, 8, 22, 5.4, `url(#${gid}-m)`, 0)}
        ${ring(10, 4, 15, 4.4, `url(#${gid}-c)`, 18)}
        <circle cx="60" cy="52" r="7.5" fill="url(#${gid}-c)"/>
      `;
    }

    case 'peach_carnation': {
      const gid = 'pf-car';
      const frillRing = (n: number, r: number, len: number, fill: string, off: number) =>
        Array.from({ length: n })
          .map((_, i) => {
            const deg = i * (360 / n) + off;
            return `<path d="M0 -${r} C-7 -${r + len * 0.5} -10 -${r + len * 0.9} -4 -${r + len} L0 -${r + len * 0.86} L4 -${r + len} C10 -${r + len * 0.9} 7 -${r + len * 0.5} 0 -${r} Z" fill="${fill}" stroke="${INK}" stroke-width="0.38" stroke-opacity="0.22" transform="translate(60 52) rotate(${deg.toFixed(1)})"/>`;
          })
          .join('');
      return `
        <defs>
          <linearGradient id="${gid}-o" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#D98B7D"/>
            <stop offset="62%" stop-color="#F2B9AC"/>
            <stop offset="100%" stop-color="#FFF0E8"/>
          </linearGradient>
          <linearGradient id="${gid}-i" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#C87065"/>
            <stop offset="100%" stop-color="#F5C3B6"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C58 140 61 108 60 79" stroke="${st}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <circle cx="59.5" cy="134" r="2.7" fill="#6D907B"/>
        <circle cx="60" cy="108" r="2.6" fill="#6D907B"/>
        <path d="M59 134 C44 128 33 118 29 109 C41 116 51 124 59 131 Z" fill="#638772"/>
        <path d="M60 134 C74 127 84 117 89 108 C77 115 68 123 60 131 Z" fill="#5A7E69"/>
        <path d="M60 108 C73 98 81 89 85 76" stroke="${st}" stroke-width="2" fill="none"/>
        <path d="M81 80 L89 80 L87 68 Q85 62 83 68 Z" fill="#5E826C"/>
        <path d="M82 69 Q85 61 88 69 Z" fill="#EEA99B"/>
        <path d="M51 64 L69 64 L66 82 Q60 85 54 82 Z" fill="#5D826B" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.24"/>
        ${frillRing(11, 7, 25, `url(#${gid}-o)`, 14)}
        ${frillRing(9, 4, 20, `url(#${gid}-i)`, 0)}
        ${frillRing(7, 2, 13, `url(#${gid}-o)`, 22)}
      `;
    }

    case 'monet_iris': {
      const gid = 'pf-iri';
      return `
        <defs>
          <linearGradient id="${gid}-std" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#5E64B0"/>
            <stop offset="55%" stop-color="#8B91D6"/>
            <stop offset="100%" stop-color="#D7DAF6"/>
          </linearGradient>
          <linearGradient id="${gid}-fall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#C8CCEE"/>
            <stop offset="45%" stop-color="#6B72BE"/>
            <stop offset="100%" stop-color="#40468C"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C60 138 60 100 60 68" stroke="${st}" stroke-width="3.6" stroke-linecap="round" fill="none"/>
        <path d="M58 172 C46 140 40 104 42 74 C49 98 54 134 60 166 Z" fill="#4D7461" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
        <path d="M62 172 C73 142 78 112 75 84 C69 108 65 138 60 166 Z" fill="#5D8772" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
        <path d="M55 72 C53 60 56 54 60 56 C64 54 67 60 65 72 Z" fill="#708F72"/>
        <path d="M60 56 C46 42 46 20 60 15 C74 20 74 42 60 56 Z" fill="url(#${gid}-std)" stroke="${INK}" stroke-width="0.48" stroke-opacity="0.24"/>
        <path d="M58 56 C38 46 34 26 48 21 C57 26 60 42 58 56 Z" fill="url(#${gid}-std)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
        <path d="M62 56 C82 46 86 26 72 21 C63 26 60 42 62 56 Z" fill="url(#${gid}-std)" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
        <path d="M56 54 C36 52 24 66 32 82 C42 86 54 74 58 60 Z" fill="url(#${gid}-fall)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26"/>
        <path d="M64 54 C84 52 96 66 88 82 C78 86 66 74 62 60 Z" fill="url(#${gid}-fall)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.26"/>
        <path d="M60 55 C48 64 46 86 60 94 C74 86 72 64 60 55 Z" fill="url(#${gid}-fall)" stroke="${INK}" stroke-width="0.5" stroke-opacity="0.28"/>
        <path d="M60 59 L60 74" stroke="#ECC24A" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M51 60 L41 68" stroke="#E8BC44" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M69 60 L79 68" stroke="#E8BC44" stroke-width="2.4" stroke-linecap="round"/>
      `;
    }

    case 'christmas_amaryllis': {
      const gid = 'pf-ama';
      const tepals = Array.from({ length: 6 })
        .map((_, i) => {
          const deg = i * 60 - 30;
          const fill = i % 2 === 0 ? `url(#${gid}-p1)` : `url(#${gid}-p2)`;
          return `<g transform="translate(60 50) rotate(${deg})">
            <path d="M0 -4 C-11 -14 -12 -32 0 -41 C12 -32 11 -14 0 -4 Z" fill="${fill}" stroke="${INK}" stroke-width="0.48" stroke-opacity="0.25"/>
            <path d="M0 -6 L0 -26" stroke="#FBEFE4" stroke-width="1.6" stroke-opacity="0.72" stroke-linecap="round"/>
          </g>`;
        })
        .join('');
      return `
        <defs>
          <linearGradient id="${gid}-p1" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#F6E5D6"/>
            <stop offset="30%" stop-color="#C82A42"/>
            <stop offset="85%" stop-color="#9A1A2F"/>
            <stop offset="100%" stop-color="#D6485D"/>
          </linearGradient>
          <linearGradient id="${gid}-p2" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#EED8C8"/>
            <stop offset="35%" stop-color="#AE1E35"/>
            <stop offset="100%" stop-color="#831428"/>
          </linearGradient>
        </defs>
        <path d="M60 176 C60 136 60 100 60 68" stroke="${st}" stroke-width="5.2" stroke-linecap="round" fill="none"/>
        <path d="M58 172 C42 146 34 114 38 92 C48 112 54 142 60 168 Z" fill="#3E6346" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
        <path d="M62 172 C76 146 83 118 79 96 C70 116 65 142 60 168 Z" fill="#4D7555" stroke="${INK}" stroke-width="0.45" stroke-opacity="0.22"/>
        ${tepals}
        <circle cx="60" cy="50" r="6.5" fill="#F2DEC6"/>
        <path d="M60 50 Q50 42 46 34 M60 50 Q70 42 74 34 M60 50 Q52 58 46 64 M60 50 Q68 58 74 64" stroke="#F8DCE0" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <circle cx="46" cy="34" r="2.1" fill="#E8BE48"/>
        <circle cx="74" cy="34" r="2.1" fill="#E8BE48"/>
        <circle cx="46" cy="64" r="2.1" fill="#E8BE48"/>
        <circle cx="74" cy="64" r="2.1" fill="#E8BE48"/>
      `;
    }

    default:
      return `<circle cx="60" cy="54" r="24" fill="${p}"/>`;
  }
}

export function buildBotanicalStandaloneSvg(id: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 180" width="320" height="480">${getBotanicalSvgInner(id)}</svg>`;
}

export interface BouquetAnalysis {
  stemCount: number;
  marketCostYuan: number;
  floristLowYuan: number;
  floristHighYuan: number;
  savingsYuan: number;
  fullnessPercent: number;
  fullnessStatus: 'sparse' | 'ideal' | 'crowded';
  fullnessNote: string;
  harmonyScore: number;
  harmonyLabel: string;
  swatches: { name: string; hex: string }[];
  recipeGroups: {
    category: 'hero' | 'accent' | 'foliage';
    label: string;
    items: { meta: BotanicalMeta; count: number; subtotalMarket: number; subtotalFlorist: number }[];
  }[];
  floriographyLine: string;
}

function hexToHue(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

export function analyzeBouquet(box: BoxConfig, stems: FlowerStemPlacement[]): BouquetAnalysis {
  const palette = PALETTE_MAP[box.paperPalette] || PAPER_PALETTES[0];
  let marketCost = 0;
  let floristCost = 0;
  const countMap = new Map<string, number>();

  for (const s of stems) {
    const meta = BOTANICAL_MAP[s.botanicalId];
    if (!meta) continue;
    marketCost += meta.marketPriceYuan;
    floristCost += meta.floristPriceYuan;
    countMap.set(meta.id, (countMap.get(meta.id) || 0) + 1);
  }

  const boxCraftCost = box.structure === 'popup_card' ? 6 : 12;
  const marketTotal = Math.round(marketCost + boxCraftCost);
  const floristLow = Math.max(58, Math.round((floristCost + 28) * 0.92));
  const floristHigh = Math.max(floristLow + 24, Math.round((floristCost + 38) * 1.18));

  const mouthAreaFactor =
    box.structure === 'popup_card'
      ? (box.widthMm / 145) * 7.5
      : ((box.widthMm * box.depthMm) / (136 * 88)) * 9.5;
  const idealStems = Math.max(5, Math.min(14, mouthAreaFactor));
  const weightedStems = stems.reduce((sum, st) => sum + (0.7 + st.scale * 0.3), 0);
  const ratio = weightedStems / idealStems;
  const fullnessPercent = Math.max(8, Math.min(128, Math.round(ratio * 100)));

  let fullnessStatus: 'sparse' | 'ideal' | 'crowded' = 'ideal';
  let fullnessNote = `盒口口径 ${box.widthMm}×${box.depthMm}mm 呈恰到好处的法式蓬松感`;
  if (stems.length < 4 || ratio < 0.65) {
    fullnessStatus = 'sparse';
    fullnessNote = `当前盒口（宽 ${box.widthMm}mm）略空，建议再添 2–3 枝叶材打底`;
  } else if (ratio > 1.24) {
    fullnessStatus = 'crowded';
    fullnessNote = `花束偏挤，建议把盒宽调大 15–20mm 或精简 1–2 枝配花`;
  }

  const heroMetas = Array.from(countMap.keys())
    .map((id) => BOTANICAL_MAP[id])
    .filter(Boolean);
  const boxHue = hexToHue(palette.outerHex);
  const bloomHues = heroMetas
    .filter((m) => m.category !== 'foliage')
    .map((m) => hexToHue(m.primaryHex));
  let harmonyScore = 88;
  let harmonyLabel = '法式莫兰迪经典调性';

  if (bloomHues.length >= 2) {
    const spread = Math.max(...bloomHues) - Math.min(...bloomHues);
    if (spread < 65) {
      harmonyScore = 96;
      harmonyLabel = '同色系柔焦高定';
    } else if (spread > 150 && spread < 240) {
      harmonyScore = 94;
      harmonyLabel = '复古油画撞色美学';
    } else if (Math.abs(boxHue - bloomHues[0]) < 45) {
      harmonyScore = 93;
      harmonyLabel = '盒花呼应沙龙配色';
    } else {
      harmonyScore = 90;
      harmonyLabel = '法式层次平衡配色';
    }
  } else if (stems.length === 0) {
    harmonyScore = 72;
    harmonyLabel = '静候采花入匣';
  }

  const swatches: { name: string; hex: string }[] = [{ name: palette.name, hex: palette.outerHex }];
  for (const m of heroMetas.slice(0, 4)) {
    swatches.push({ name: m.name, hex: m.primaryHex });
  }

  const groupMeta: { category: 'hero' | 'accent' | 'foliage'; label: string }[] = [
    { category: 'hero', label: '视觉主花' },
    { category: 'accent', label: '灵动配花' },
    { category: 'foliage', label: '打底叶材与点缀' },
  ];

  const recipeGroups = groupMeta
    .map((g) => {
      const items = Array.from(countMap.entries())
        .map(([id, count]) => ({ meta: BOTANICAL_MAP[id], count }))
        .filter((x) => x.meta && x.meta.category === g.category)
        .map((x) => ({
          meta: x.meta,
          count: x.count,
          subtotalMarket: Number((x.meta.marketPriceYuan * x.count).toFixed(1)),
          subtotalFlorist: Math.round(x.meta.floristPriceYuan * x.count),
        }));
      return { ...g, items };
    })
    .filter((g) => g.items.length > 0);

  const heroPhrases = heroMetas
    .filter((m) => m.category !== 'foliage')
    .slice(0, 2)
    .map((m) => m.floriography);
  const floriographyLine =
    heroPhrases.length > 0
      ? heroPhrases.join(' · ')
      : '以纸为器，以花寄意，亲手折出不凋的法式浪漫';

  return {
    stemCount: stems.length,
    marketCostYuan: marketTotal,
    floristLowYuan: floristLow,
    floristHighYuan: floristHigh,
    savingsYuan: Math.max(30, floristLow - marketTotal),
    fullnessPercent,
    fullnessStatus,
    fullnessNote,
    harmonyScore,
    harmonyLabel,
    swatches,
    recipeGroups,
    floriographyLine,
  };
}
