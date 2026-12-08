import type {
  AtmosphereMode,
  BoxConfig,
  BoxStructureId,
  FlowerStemPlacement,
  PaperPaletteId,
  RibbonColorId,
} from '../types';
import { BOTANICAL_MAP, STRUCTURE_MAP, analyzeBouquet } from './botanicals';

export interface AiFloristBriefResult {
  boxPatch: Partial<BoxConfig>;
  stems: FlowerStemPlacement[];
  atmosphere: AtmosphereMode;
  pureBloomMode: boolean;
  /** 面向用户的巴黎主理人配花思路说明 */
  headline: string;
  reasoning: string;
  tags: string[];
  targetBudgetYuan: number | null;
  actualMarketCostYuan: number;
}

export const AI_FLORIST_QUICK_PROMPTS: { label: string; prompt: string }[] = [
  {
    label: '莫奈鸢尾 · ¥98 抱抱桶',
    prompt: '送给刚毕业的闺蜜，预算 98，想要莫奈睡莲青碧抱抱桶，主角要莫奈鸢尾、白蝴蝶兰、雾蓝绣球和腮红芍药',
  },
  {
    label: '圣诞朱顶红 · ¥92 花袋',
    prompt: '圣诞节送朋友，预算 92，想要波尔多红金条纹丝带手提花袋，主角要圣诞朱顶红、波尔多玫瑰和白蝴蝶兰，配诺贝松冬青红果',
  },
  {
    label: '拿铁大丽花 · 纯花云朵束',
    prompt: '七夕告白用，想要韩式云朵波浪纯花无叶花束，主角要拿铁大丽花、蜜桃康乃馨、腮红芍药和香槟毛茛，温柔高级',
  },
  {
    label: '鸢尾铃兰 · ¥72 花信卡',
    prompt: '寄给异地老友的生日祝福，预算 72，复古牛皮纸立体花信卡，配莫奈鸢尾、白蝴蝶兰、法式铃兰和奶油郁金香',
  },
];

interface ParsedIntent {
  structure: BoxStructureId;
  atmosphere: AtmosphereMode;
  paperPalette: PaperPaletteId;
  ribbonColor: RibbonColorId;
  pureBloomMode: boolean;
  budgetYuan: number | null;
  themeKey:
    | 'christmas'
    | 'monet_blue_pink'
    | 'romantic_blush'
    | 'pure_white_bridal'
    | 'hepburn_rouge'
    | 'autumn_latte'
    | 'mothers_peach'
    | 'lavender_iris'
    | 'fresh_meadow'
    | 'sunny_golden'
    | 'dusk_luxe';
  silhouette: 'dome' | 'asymmetric' | 'fan';
  recipient: string;
  boxTitle: string;
  boxSubtitle: string;
  dedication: string;
  requestedIds: string[];
  occasionLabel: string;
  themeLabel: string;
}

function hashPrompt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 智能提取用户描述中的受礼人称呼（如“送给林晓的生日花” -> “致 林晓”） */
function extractRecipientName(text: string): string | null {
  const m = text.match(
    /(?:送给|给|寄给|献给|致)\s*([^\s，,。.！!？?的]{1,8}?)(?:的|准备|定制|一束|一个|一盒|花|礼|生日|毕业|纪念|表白|告白|$)/
  );
  if (!m?.[1]) return null;
  const raw = m[1].replace(/^(?:我|我的|最爱的|可爱的|刚毕业的|异地的|远方的)/, '').trim();
  if (!raw || /^(?:她|他|ta|人|一束|花|预算|想要)$/i.test(raw)) return null;
  return `致 ${raw}`;
}

function parseBudget(text: string): number | null {
  const m = text.match(/(?:预算|大概|大约|左右|以内|不超过|¥|￥)?\s*(\d{2,3})\s*(?:元|块|r|rmb|以内|左右)?/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (val >= 35 && val <= 300) return val;
  return null;
}

function detectRequestedBotanicals(text: string): string[] {
  const rules: [RegExp, string][] = [
    [/蝴蝶兰|兰花|高定兰/i, 'white_orchid'],
    [/大丽花|拿铁|奶咖/i, 'latte_dahlia'],
    [/康乃馨/i, 'peach_carnation'],
    [/鸢尾|莫奈蓝|蓝紫/i, 'monet_iris'],
    [/朱顶红|孤挺花|圣诞红花/i, 'christmas_amaryllis'],
    [/芍药|牡丹/i, 'blush_peony'],
    [/焦糖玫瑰|卡布奇诺/i, 'caramel_rose'],
    [/红玫瑰|波尔多|酒红玫|红玫/i, 'bordeaux_rose'],
    [/玫瑰/i, 'caramel_rose'],
    [/郁金香/i, 'cream_tulip'],
    [/洋桔梗/i, 'ivory_lisianthus'],
    [/毛茛|香槟/i, 'champagne_ranunculus'],
    [/向日葵|太阳花/i, 'atelier_sunflower'],
    [/绣球|雾蓝/i, 'vintage_hydrangea'],
    [/铃兰/i, 'lily_valley'],
    [/冬青|红果/i, 'holly_berries'],
    [/满天星/i, 'babys_breath'],
    [/蓝蓟|蓝刺/i, 'blue_eryngium'],
    [/洋甘菊|雏菊|小雏菊/i, 'chamomile'],
    [/腊梅|寒冬/i, 'wintersweet'],
    [/尤加利/i, 'silver_eucalyptus'],
    [/垂柳|飘逸/i, 'willow_eucalyptus'],
    [/诺贝松|松枝|圣诞树/i, 'noble_pine'],
    [/橄榄/i, 'olive_branch'],
    [/麦穗|金麦/i, 'golden_wheat'],
    [/松果/i, 'gilded_pinecone'],
  ];
  const picked: string[] = [];
  for (const [re, id] of rules) {
    if (re.test(text) && !picked.includes(id)) {
      picked.push(id);
    }
  }
  return picked;
}

function parseFloristIntent(rawPrompt: string, variationSeed = 0): ParsedIntent {
  const t = (rawPrompt || '').trim();
  const budgetYuan = parseBudget(t);
  const pureBloomMode = /纯花|无叶|不要叶|去叶|满花|不要绿叶|净花/i.test(t);
  const seed = hashPrompt(t) + variationSeed * 7919;

  // 1. 十大巴黎高定主题花艺世界精准识别（彻底告别“不管输啥都出同一套蓝粉”！）
  const isChristmas = /圣诞|冬青|松果|诺贝松|平安夜|跨年|朱顶红|noel|christmas/i.test(t);
  const isPureWhite = /纯白|全白|圣洁|新娘|婚礼|结婚|极简白|白绿|素雅白/i.test(t);
  const isHepburnRouge = /赫本|复古红|热烈|炽热|红黑|暗红|红玫瑰|波尔多|酒红|浓烈|女王/i.test(t);
  const isMothersPeach = /妈妈|母亲|婆婆|奶奶|外婆|阿姨|康乃馨|长辈|师母/i.test(t);
  const isLavenderIris = /紫|薰衣草|鸢尾|丁香|梦境紫|法式紫|忧郁蓝紫/i.test(t);
  const isAutumnLatte = /奶咖|拿铁|焦糖|美拉德|秋冬|奶茶|香槟色|复古暖|高级灰棕|大丽花|拉杜丽/i.test(t);
  const isFreshMeadow = /森系|清新|氧气|治愈|草地|绿意|野趣|田园|洋甘菊|雏菊|橄榄|乔迁|老师|致谢|中性|克制/i.test(t);
  const isSunny = /向日葵|暖阳|太阳|落日|金黄|麦穗|明媚|夏日|元气|开心/i.test(t);
  const isDusk = /暮夜|星空|夜色|普鲁士|蓝夜|神秘|冷艳|深蓝|男士|男友|男朋友|爸爸|父亲|商务/i.test(t);
  const isRomantic = /告白|表白|七夕|情人|求婚|纪念日|恋|女友|老婆|浪漫|蜜桃|粉白|少女|温柔粉/i.test(t);

  let themeKey: ParsedIntent['themeKey'] = 'monet_blue_pink';
  let themeLabel = '莫奈吉维尼蓝粉';
  let atmosphere: AtmosphereMode = 'morning';
  let paperPalette: PaperPaletteId = 'monet_brume';
  let ribbonColor: RibbonColorId = 'dusty_rose';

  if (isChristmas) {
    themeKey = 'christmas';
    themeLabel = '巴黎圣诞红金';
    atmosphere = 'christmas';
    paperPalette = /棉白|暖白|白/i.test(t) ? 'cotton' : /纯红|酒红/i.test(t) ? 'bordeaux' : 'noel_stripe';
    ribbonColor = paperPalette === 'cotton' ? 'bordeaux_velvet' : 'champagne';
  } else if (isPureWhite) {
    themeKey = 'pure_white_bridal';
    themeLabel = '法式瓷白极简';
    atmosphere = 'morning';
    paperPalette = variationSeed % 2 === 0 ? 'cotton' : 'monet_brume';
    ribbonColor = variationSeed % 2 === 0 ? 'ivory_silk' : 'champagne';
  } else if (isHepburnRouge) {
    themeKey = 'hepburn_rouge';
    themeLabel = '赫本复古丝绒红';
    atmosphere = variationSeed % 2 === 0 ? 'dusk' : 'golden';
    paperPalette = variationSeed % 2 === 0 ? 'bordeaux' : 'cotton';
    ribbonColor = paperPalette === 'bordeaux' ? 'champagne' : 'bordeaux_velvet';
  } else if (isMothersPeach) {
    themeKey = 'mothers_peach';
    themeLabel = '蜜桃康乃馨感恩暖调';
    atmosphere = 'golden';
    paperPalette = variationSeed % 2 === 0 ? 'cotton' : 'kraft';
    ribbonColor = variationSeed % 2 === 0 ? 'dusty_rose' : 'champagne';
  } else if (isLavenderIris) {
    themeKey = 'lavender_iris';
    themeLabel = '莫奈蓝紫鸢尾印象';
    atmosphere = variationSeed % 2 === 0 ? 'morning' : 'dusk';
    paperPalette = variationSeed % 2 === 0 ? 'monet_brume' : 'midnight_plum';
    ribbonColor = variationSeed % 2 === 0 ? 'mist_blue' : 'ivory_silk';
  } else if (isAutumnLatte) {
    themeKey = 'autumn_latte';
    themeLabel = '巴黎拿铁美拉德';
    atmosphere = 'golden';
    paperPalette = variationSeed % 2 === 0 ? 'eucalyptus' : 'cotton';
    ribbonColor = 'champagne';
  } else if (isSunny) {
    themeKey = 'sunny_golden';
    themeLabel = '南法向日葵暖阳';
    atmosphere = 'golden';
    paperPalette = /牛皮|复古/i.test(t) ? 'kraft' : 'cotton';
    ribbonColor = /酒红|红/i.test(t) ? 'bordeaux_velvet' : 'champagne';
  } else if (isDusk) {
    themeKey = 'dusk_luxe';
    themeLabel = '普鲁士暮夜雅致';
    atmosphere = 'dusk';
    paperPalette = 'midnight_plum';
    ribbonColor = 'ivory_silk';
  } else if (isFreshMeadow) {
    themeKey = 'fresh_meadow';
    themeLabel = '法式森系晨露';
    atmosphere = 'morning';
    paperPalette = variationSeed % 2 === 0 ? 'eucalyptus' : 'cotton';
    ribbonColor = variationSeed % 2 === 0 ? 'champagne' : 'forest_pine';
  } else if (isRomantic) {
    themeKey = 'romantic_blush';
    themeLabel = '拉杜丽粉黛蜜桃';
    atmosphere = /落日|黄昏/i.test(t) ? 'golden' : 'morning';
    paperPalette = variationSeed % 2 === 0 ? 'cotton' : 'bordeaux';
    ribbonColor = paperPalette === 'bordeaux' ? 'champagne' : 'dusty_rose';
  } else if (variationSeed > 0) {
    // 开放式模糊描述（如“帮我随便配一束好看的花”）点击「换一套搭配」时自动轮换多套截然不同的高定花艺世界！
    const openWorlds: {
      key: ParsedIntent['themeKey'];
      label: string;
      atm: AtmosphereMode;
      pal: PaperPaletteId;
      rib: RibbonColorId;
    }[] = [
      { key: 'monet_blue_pink', label: '莫奈吉维尼蓝粉', atm: 'morning', pal: 'monet_brume', rib: 'dusty_rose' },
      { key: 'autumn_latte', label: '巴黎拿铁美拉德', atm: 'golden', pal: 'eucalyptus', rib: 'champagne' },
      { key: 'romantic_blush', label: '拉杜丽粉黛蜜桃', atm: 'morning', pal: 'cotton', rib: 'dusty_rose' },
      { key: 'hepburn_rouge', label: '赫本复古丝绒红', atm: 'dusk', pal: 'bordeaux', rib: 'champagne' },
      { key: 'pure_white_bridal', label: '法式瓷白极简', atm: 'morning', pal: 'cotton', rib: 'ivory_silk' },
    ];
    const picked = openWorlds[variationSeed % openWorlds.length];
    themeKey = picked.key;
    themeLabel = picked.label;
    atmosphere = picked.atm;
    paperPalette = picked.pal;
    ribbonColor = picked.rib;
  }

  // 用户显式指定纸色/丝带时永远优先尊重
  if (/条纹/i.test(t)) paperPalette = 'noel_stripe';
  else if (/牛皮/i.test(t)) paperPalette = 'kraft';
  else if (/普鲁士|深蓝/i.test(t)) paperPalette = 'midnight_plum';
  else if (/莫奈|青碧|睡莲/i.test(t)) paperPalette = 'monet_brume';
  else if (/灰绿|松绒/i.test(t)) paperPalette = 'eucalyptus';
  else if (/波尔多|酒红纸/i.test(t)) paperPalette = 'bordeaux';
  else if (/棉麻|暖白|白色纸/i.test(t)) paperPalette = 'cotton';

  if (/香槟金|金丝带/i.test(t)) ribbonColor = 'champagne';
  else if (/酒红丝带|红丝带/i.test(t)) ribbonColor = 'bordeaux_velvet';
  else if (/粉丝带|藕粉|玫瑰粉/i.test(t)) ribbonColor = 'dusty_rose';
  else if (/雾蓝丝带/i.test(t)) ribbonColor = 'mist_blue';
  else if (/松绿丝带/i.test(t)) ribbonColor = 'forest_pine';

  // 2. 四款真实器型智能匹配（未显式指定时随主题 + variationSeed 智能推荐）
  const explicitStructure =
    /抱抱桶|圆桶|帽盒|圆盒/i.test(t)
      ? 'hex_hatbox'
      : /花束|云朵|捧花|手捧|波浪/i.test(t)
      ? 'arch_window'
      : /花袋|手提|拎|礼袋|花篮/i.test(t)
      ? 'tote'
      : /花卡|贺卡|明信片|弹跳|邮寄|异地|寄给|信/i.test(t)
      ? 'popup_card'
      : null;

  let structure: BoxStructureId;
  if (explicitStructure) {
    structure = explicitStructure;
  } else if (variationSeed > 0) {
    const cycle: BoxStructureId[] = ['hex_hatbox', 'arch_window', 'tote', 'popup_card'];
    structure = cycle[(seed + variationSeed) % cycle.length];
  } else if (isRomantic || isPureWhite || isHepburnRouge) {
    structure = 'arch_window';
  } else if (isChristmas || isMothersPeach) {
    structure = 'tote';
  } else if (isSunny && /朋友|老友/i.test(t)) {
    structure = 'popup_card';
  } else {
    structure = 'hex_hatbox';
  }

  // 3. 三种真实花艺构图轮廓（法式圆穹 / 东方不对称三角 / 浪漫舒展扇面）
  const silhouettes: ParsedIntent['silhouette'][] = ['dome', 'asymmetric', 'fan'];
  const silhouette: ParsedIntent['silhouette'] =
    structure === 'popup_card'
      ? 'fan'
      : isFreshMeadow || isLavenderIris
      ? silhouettes[(1 + variationSeed) % 3]
      : silhouettes[(seed + variationSeed) % 3];

  // 4. 受礼人与场景题签诗意生成（自动抽取句子里的真实人名！）
  const namedRecipient = extractRecipientName(t);
  let recipient = namedRecipient || '致 如花般明媚的你';
  let occasionLabel = '高定定制';
  let boxTitle = 'Nymphéas';
  let boxSubtitle = 'Giverny · Atelier Floral';
  let dedication = '裁一纸吉维尼柔光与满匣花影，愿你案头常有温柔春色与不凋清芬。';

  if (/毕业/i.test(t)) {
    occasionLabel = '毕业贺礼';
    recipient = namedRecipient || (/闺蜜/i.test(t) ? '致 闪闪发光的毕业闺蜜' : '致 奔赴山海的毕业好友');
    boxTitle = pureBloomMode ? 'Fleurs de Joie' : 'Jardin d’Avenir';
    boxSubtitle = 'Graduation · Atelier Giverny';
    dedication = '告别校园的这一天，把一整片莫奈柔光与盛放花海折进礼匣，愿你前路永远明朗自在。';
  } else if (isChristmas) {
    occasionLabel = '圣诞 · 跨年';
    recipient = namedRecipient || (/男友|男朋友/i.test(t) ? '致 陪我过冬的你' : '致 予我星光的你');
    boxTitle = 'Noël à Paris';
    boxSubtitle = '冬日暖炉花信 · Édition Noël';
    dedication = '十二月的雪落在窗外，推开这只红金花匣，愿你掌心始终有一缕诺贝松香与盛放朱顶红。';
  } else if (isMothersPeach) {
    occasionLabel = '感恩母爱';
    recipient = namedRecipient || '致 最温柔的妈妈';
    boxTitle = 'Douceur de Mai';
    boxSubtitle = 'Merci Maman · Papier Flora';
    dedication = '把满匣蜜桃康乃馨与重瓣芍药折成永不凋谢的春天，谢谢你一直温柔照亮我。';
  } else if (isPureWhite) {
    occasionLabel = '纯白雅礼';
    recipient = namedRecipient || '致 纯粹耀眼的你';
    boxTitle = 'Blanc de Paris';
    boxSubtitle = 'Collection Pure · Atelier';
    dedication = '以瓷白蝴蝶兰、郁金香与法式铃兰裁出一方纯净留白，愿岁月始终清澈温柔。';
  } else if (isHepburnRouge) {
    occasionLabel = '炽热红韵';
    recipient = namedRecipient || '致 独一无二的你';
    boxTitle = 'Rouge Velours';
    boxSubtitle = 'Place Vendôme · Paris';
    dedication = '浓烈如波尔多丝绒，明艳如冬日朱顶红——把最笃定热烈的一束心意郑重交给你。';
  } else if (isRomantic) {
    occasionLabel = '浪漫告白';
    recipient = namedRecipient || (/女友|老婆/i.test(t) ? '致 我最偏爱的你' : '致 心动如初的你');
    boxTitle = 'Mon Amour';
    boxSubtitle = 'Bouquet de Cœur · Paris';
    dedication = '想把春天最温柔的芍药、拿铁大丽花与铃兰都系进缎带里送给你——花会绽放，我的心意亦然。';
  } else if (/生日/i.test(t)) {
    occasionLabel = '生日祝福';
    recipient = namedRecipient || (/老友|异地|远方/i.test(t) ? '致 远方挂念的老友' : /闺蜜/i.test(t) ? '致 岁岁相伴的闺蜜' : '致 生日快乐的你');
    boxTitle = 'Joyeux Jardin';
    boxSubtitle = 'Anniversaire · Papier Flora';
    dedication = '不必等远方的风吹来春天，展开这只亲手定制的花礼，愿你新的一岁如花绽放、事事顺遂。';
  } else if (isAutumnLatte) {
    occasionLabel = '拿铁暖金';
    recipient = namedRecipient || '致 自带柔光的你';
    boxTitle = 'Café Crème';
    boxSubtitle = 'Salon d’Automne · Paris';
    dedication = '像巴黎午后的一杯温热拿铁，用焦糖玫瑰与大丽花为你留住恰到好处的松弛与微光。';
  } else if (isLavenderIris) {
    occasionLabel = '莫奈紫韵';
    recipient = namedRecipient || '致 浪漫自由的你';
    boxTitle = 'Iris de Giverny';
    boxSubtitle = 'Jardin Bleu · Monet';
    dedication = '采撷莫奈花园里的蓝紫鸢尾与雾蓝绣球，愿你的日常总有诗意与好消息不期而遇。';
  } else if (isFreshMeadow) {
    occasionLabel = '森系致谢';
    recipient = namedRecipient || (/老师/i.test(t) ? '致 敬爱的师长' : '致 喜迎新程的你');
    boxTitle = 'Salon d’Or';
    boxSubtitle = 'Édition Atelier · Provence';
    dedication = '清冽橄榄枝配洋甘菊与金麦穗，愿新居与新程皆有光风霁月相伴。';
  } else if (isDusk) {
    occasionLabel = '暮夜雅礼';
    recipient = namedRecipient || (/男友|男士/i.test(t) ? '致 沉稳温柔的你' : '致 夜色里的知己');
    boxTitle = 'Nuit de Giverny';
    boxSubtitle = 'Nocturne · Atelier Floral';
    dedication = '在普鲁士蓝的静谧夜色里，留一盏不眠的花影微光，敬每一次真诚相遇。';
  }

  return {
    structure,
    atmosphere,
    paperPalette,
    ribbonColor,
    pureBloomMode,
    budgetYuan,
    themeKey,
    silhouette,
    recipient,
    boxTitle,
    boxSubtitle,
    dedication,
    requestedIds: detectRequestedBotanicals(t),
    occasionLabel,
    themeLabel,
  };
}

// 黄金花艺槽位模板（由核心主花向四周均衡展开：低预算也绝不缺主花，高预算渐进丰满，左右对称绝不偏心）
const FLORISTRY_SLOTS: {
  role: 'line' | 'filler' | 'mass' | 'focal';
  x: number;
  y: number;
  layer: 0 | 1 | 2;
  angleDeg: number;
  scale: number;
  flipX?: boolean;
}[] = [
  // 1-2. 核心焦点大主花（左右呼应，任何预算必定上台）
  { role: 'focal', x: 0.21, y: 0.51, layer: 2, angleDeg: 11, scale: 1.1 },
  { role: 'focal', x: -0.23, y: 0.46, layer: 2, angleDeg: -12, scale: 1.05 },
  // 3. 中央支撑团块主花
  { role: 'mass', x: 0.03, y: 0.64, layer: 1, angleDeg: 4, scale: 1.04 },
  // 4-5. 左右后景线条枝叶（仅带叶模式使用，纯花模式自动跳过）
  { role: 'line', x: -0.61, y: 0.93, layer: 0, angleDeg: -26, scale: 1.06 },
  { role: 'line', x: 0.63, y: 0.88, layer: 0, angleDeg: 29, scale: 1.06, flipX: true },
  // 6-7. 左右中景饱满主花群
  { role: 'mass', x: -0.32, y: 0.58, layer: 1, angleDeg: -13, scale: 1.08 },
  { role: 'mass', x: 0.36, y: 0.56, layer: 1, angleDeg: 15, scale: 1.04 },
  // 8-9. 左右空气多头配花
  { role: 'filler', x: -0.44, y: 0.82, layer: 1, angleDeg: -20, scale: 1.0 },
  { role: 'filler', x: 0.44, y: 0.84, layer: 1, angleDeg: 18, scale: 1.02 },
  // 10. 前景低位收口焦点花
  { role: 'focal', x: -0.01, y: 0.40, layer: 2, angleDeg: -2, scale: 1.06 },
  // 11. 顶部灵动点睛配花
  { role: 'filler', x: 0.08, y: 0.90, layer: 0, angleDeg: 6, scale: 1.02 },
  // 12-15. 丰盈满溢加厚层（前侧填缝主花 + 空气感碎花，确保 AI 配花同样满匣不空洞！）
  { role: 'focal', x: 0.42, y: 0.44, layer: 2, angleDeg: 17, scale: 1.08 },
  { role: 'mass', x: -0.44, y: 0.45, layer: 2, angleDeg: -18, scale: 1.06 },
  { role: 'filler', x: -0.22, y: 0.78, layer: 0, angleDeg: -10, scale: 1.02 },
  { role: 'filler', x: 0.28, y: 0.76, layer: 1, angleDeg: 13, scale: 1.0 },
];

const THEME_POOLS: Record<
  ParsedIntent['themeKey'],
  { line: string[]; filler: string[]; mass: string[]; focal: string[] }
> = {
  monet_blue_pink: {
    line: ['silver_eucalyptus', 'willow_eucalyptus'],
    filler: ['lily_valley', 'ivory_lisianthus', 'blue_eryngium', 'babys_breath'],
    mass: ['vintage_hydrangea', 'cream_tulip', 'vintage_hydrangea'],
    focal: ['monet_iris', 'blush_peony', 'white_orchid', 'blush_peony'],
  },
  pure_white_bridal: {
    line: ['silver_eucalyptus', 'olive_branch'],
    filler: ['lily_valley', 'ivory_lisianthus', 'babys_breath', 'chamomile'],
    mass: ['cream_tulip', 'champagne_ranunculus', 'cream_tulip'],
    focal: ['white_orchid', 'cream_tulip', 'white_orchid', 'latte_dahlia'],
  },
  hepburn_rouge: {
    line: ['noble_pine', 'silver_eucalyptus'],
    filler: ['holly_berries', 'babys_breath', 'lily_valley'],
    mass: ['champagne_ranunculus', 'bordeaux_rose', 'cream_tulip'],
    focal: ['bordeaux_rose', 'christmas_amaryllis', 'blush_peony', 'white_orchid'],
  },
  autumn_latte: {
    line: ['golden_wheat', 'olive_branch'],
    filler: ['wintersweet', 'chamomile', 'babys_breath'],
    mass: ['champagne_ranunculus', 'cream_tulip', 'peach_carnation'],
    focal: ['latte_dahlia', 'caramel_rose', 'peach_carnation', 'latte_dahlia'],
  },
  mothers_peach: {
    line: ['olive_branch', 'willow_eucalyptus'],
    filler: ['lily_valley', 'ivory_lisianthus', 'babys_breath'],
    mass: ['champagne_ranunculus', 'cream_tulip', 'peach_carnation'],
    focal: ['peach_carnation', 'blush_peony', 'latte_dahlia', 'white_orchid'],
  },
  lavender_iris: {
    line: ['silver_eucalyptus', 'willow_eucalyptus'],
    filler: ['blue_eryngium', 'lily_valley', 'babys_breath', 'ivory_lisianthus'],
    mass: ['vintage_hydrangea', 'cream_tulip', 'vintage_hydrangea'],
    focal: ['monet_iris', 'white_orchid', 'monet_iris', 'blush_peony'],
  },
  fresh_meadow: {
    line: ['olive_branch', 'silver_eucalyptus', 'golden_wheat'],
    filler: ['chamomile', 'lily_valley', 'babys_breath', 'wintersweet'],
    mass: ['cream_tulip', 'champagne_ranunculus', 'ivory_lisianthus'],
    focal: ['white_orchid', 'cream_tulip', 'champagne_ranunculus', 'latte_dahlia'],
  },
  christmas: {
    line: ['noble_pine', 'silver_eucalyptus'],
    filler: ['holly_berries', 'gilded_pinecone', 'babys_breath'],
    mass: ['champagne_ranunculus', 'cream_tulip', 'holly_berries'],
    focal: ['christmas_amaryllis', 'bordeaux_rose', 'white_orchid', 'christmas_amaryllis'],
  },
  romantic_blush: {
    line: ['willow_eucalyptus', 'silver_eucalyptus'],
    filler: ['lily_valley', 'ivory_lisianthus', 'babys_breath'],
    mass: ['champagne_ranunculus', 'cream_tulip', 'peach_carnation'],
    focal: ['latte_dahlia', 'blush_peony', 'peach_carnation', 'caramel_rose', 'white_orchid'],
  },
  sunny_golden: {
    line: ['golden_wheat', 'olive_branch'],
    filler: ['chamomile', 'wintersweet', 'babys_breath'],
    mass: ['champagne_ranunculus', 'cream_tulip', 'chamomile'],
    focal: ['atelier_sunflower', 'peach_carnation', 'latte_dahlia', 'caramel_rose'],
  },
  dusk_luxe: {
    line: ['silver_eucalyptus', 'olive_branch'],
    filler: ['blue_eryngium', 'lily_valley', 'ivory_lisianthus'],
    mass: ['vintage_hydrangea', 'cream_tulip', 'champagne_ranunculus'],
    focal: ['monet_iris', 'bordeaux_rose', 'white_orchid', 'blush_peony'],
  },
};

/**
 * 莫奈巴黎 AI 花艺师核心推演引擎：
 * 10 大巴黎高定色系花材世界 + 3 种构图轮廓 + 智能人名抽取 + 多次点击「换一套搭配」灵感轮换！
 */
export function runAiFloristDesign(
  rawPrompt: string,
  currentBox: BoxConfig,
  variationSeed = 0
): AiFloristBriefResult {
  const intent = parseFloristIntent(rawPrompt, variationSeed);
  const structMeta = STRUCTURE_MAP[intent.structure];
  const pool = THEME_POOLS[intent.themeKey];

  // 纯花无叶模式自动剔除纯绿叶线条槽，把位置留给饱满花头！
  const baseSlots = intent.pureBloomMode
    ? FLORISTRY_SLOTS.filter((s) => s.role !== 'line')
    : FLORISTRY_SLOTS;

  // 按三种花艺构图轮廓实时微调插花坐标（dome 法式满圆穹 / asymmetric 东方高低三角 / fan 浪漫舒展扇面）
  const availableSlots = baseSlots.map((s, idx) => {
    const mirror = variationSeed % 2 === 1 ? -1 : 1;
    if (intent.silhouette === 'asymmetric') {
      const asymLift = s.x * mirror < 0 ? 0.08 : -0.05;
      return {
        ...s,
        x: Math.max(-0.66, Math.min(0.66, s.x * mirror * 1.04)),
        y: Math.max(0.38, Math.min(0.95, s.y + asymLift)),
        angleDeg: Math.round(s.angleDeg * mirror * 1.08),
      };
    }
    if (intent.silhouette === 'fan') {
      return {
        ...s,
        x: Math.max(-0.68, Math.min(0.68, s.x * mirror * 1.12)),
        y: Math.max(0.40, Math.min(0.94, s.y + (idx % 2 === 0 ? 0.03 : -0.02))),
        angleDeg: Math.round(s.angleDeg * mirror * 1.15),
      };
    }
    return {
      ...s,
      x: s.x * mirror,
      angleDeg: s.angleDeg * mirror,
    };
  });

  const boxCraftCost = intent.structure === 'popup_card' ? 6 : 12;
  const targetMaxCost = intent.budgetYuan ? intent.budgetYuan + 6 : 128;

  const stems: FlowerStemPlacement[] = [];
  const usedRequested = new Set<string>();
  let runningCost = boxCraftCost;

  // 加入 variationSeed 偏移，让「换一套搭配」真实轮换不同主花与配花组合！
  const roleCounters = {
    line: variationSeed,
    filler: variationSeed,
    mass: variationSeed,
    focal: variationSeed,
  };

  for (let i = 0; i < availableSlots.length; i++) {
    const slot = availableSlots[i];
    // 至少确保 9 枝丰盈满匣，超过预算上限时自动停手
    if (stems.length >= 9 && runningCost >= targetMaxCost - 4) {
      const pendingReq = intent.requestedIds.find((id) => !usedRequested.has(id));
      if (!pendingReq) break;
    }

    let chosenId: string | null = null;
    // 先尝试匹配用户点名的同角色花材
    for (const rid of intent.requestedIds) {
      if (usedRequested.has(rid)) continue;
      const meta = BOTANICAL_MAP[rid];
      if (!meta) continue;
      if (intent.pureBloomMode && meta.category === 'foliage') continue;
      const matchesRole =
        (slot.role === 'line' && meta.category === 'foliage') ||
        (slot.role === 'filler' && meta.category === 'accent') ||
        ((slot.role === 'focal' || slot.role === 'mass') && meta.category === 'hero');
      if (matchesRole) {
        chosenId = rid;
        usedRequested.add(rid);
        break;
      }
    }

    if (!chosenId) {
      const list = pool[slot.role];
      chosenId = list[roleCounters[slot.role] % list.length];
      roleCounters[slot.role]++;
    }

    const meta = BOTANICAL_MAP[chosenId];
    if (!meta) continue;

    // 预算保护：若超出预算且枝数已 >= 9，优先换用更轻盈平价的配花或结束
    if (intent.budgetYuan && stems.length >= 9 && runningCost + meta.marketPriceYuan > targetMaxCost) {
      continue;
    }

    runningCost += meta.marketPriceYuan;
    stems.push({
      uid: `ai_${Date.now()}_${i}_${chosenId}`,
      botanicalId: chosenId,
      x: slot.x,
      y: slot.y,
      layer: slot.layer,
      angleDeg: slot.angleDeg,
      scale: slot.scale,
      flipX: slot.flipX,
      withLeaves: intent.pureBloomMode ? false : slot.role !== 'focal' || i % 2 === 0,
    });
  }

  // 保底确保用户点名的主花全部上台
  for (const rid of intent.requestedIds) {
    if (usedRequested.has(rid)) continue;
    const meta = BOTANICAL_MAP[rid];
    if (!meta || (intent.pureBloomMode && meta.category === 'foliage')) continue;
    stems.push({
      uid: `ai_req_${Date.now()}_${rid}`,
      botanicalId: rid,
      x: (stems.length % 2 === 0 ? 1 : -1) * 0.28,
      y: meta.category === 'hero' ? 0.54 : 0.78,
      layer: meta.category === 'hero' ? 2 : 1,
      angleDeg: (stems.length % 2 === 0 ? 1 : -1) * 14,
      scale: 1.04,
      withLeaves: !intent.pureBloomMode,
    });
  }

  const boxPatch: Partial<BoxConfig> = {
    structure: intent.structure,
    widthMm: structMeta?.defaultDims.widthMm ?? currentBox.widthMm,
    depthMm: structMeta?.defaultDims.depthMm ?? currentBox.depthMm,
    heightMm: structMeta?.defaultDims.heightMm ?? currentBox.heightMm,
    paperPalette: intent.paperPalette,
    ribbonColor: intent.ribbonColor,
    boxTitle: intent.boxTitle,
    boxSubtitle: intent.boxSubtitle,
    recipient: intent.recipient,
    dedication: intent.dedication,
  };

  const mergedBox: BoxConfig = { ...currentBox, ...boxPatch };
  const analysis = analyzeBouquet(mergedBox, stems);

  const heroNames = Array.from(
    new Set(
      stems
        .map((s) => BOTANICAL_MAP[s.botanicalId])
        .filter((m) => m && m.category === 'hero')
        .map((m) => m!.name)
    )
  ).slice(0, 3);

  const budgetNote = intent.budgetYuan
    ? `实测花市成本 ¥${analysis.marketCostYuan}（紧贴 ¥${intent.budgetYuan} 预算，比花店省约 ¥${analysis.savingsYuan}+）`
    : `实测花市参考成本 ¥${analysis.marketCostYuan}（对比花店同款 ¥${analysis.floristLowYuan}–${analysis.floristHighYuan}）`;

  const silhouetteLabel =
    intent.silhouette === 'asymmetric'
      ? '不对称东方三角'
      : intent.silhouette === 'fan'
      ? '浪漫舒展扇面'
      : '法式饱满圆穹';
  const headline = `${intent.occasionLabel} · ${intent.themeLabel}（${
    intent.pureBloomMode ? '纯花无叶' : silhouetteLabel
  }）`;
  const reasoning = `已为「${intent.recipient.replace(/^致\s*/, '')}」选配「${structMeta?.name}」与${intent.themeLabel}配色；主花选用${
    heroNames.join('、') || '莫奈花园主花'
  }共 ${stems.length} 枝，${budgetNote}。`;

  const tags = [
    structMeta?.name || '高定花匣',
    intent.pureBloomMode ? '纯花无叶' : '带叶原枝',
    `${stems.length} 枝 · 饱满度 ${analysis.fullnessPercent}%`,
    `花市约 ¥${analysis.marketCostYuan}`,
  ];

  return {
    boxPatch,
    stems,
    atmosphere: intent.atmosphere,
    pureBloomMode: intent.pureBloomMode,
    headline,
    reasoning,
    tags,
    targetBudgetYuan: intent.budgetYuan,
    actualMarketCostYuan: analysis.marketCostYuan,
  };
}
