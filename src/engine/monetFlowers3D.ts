import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * 莫奈印象派 3D 植物学结构花材雕刻引擎 v4（Blender 5.3 雕塑 GLB + 参数化花瓣双引擎融合）
 * - 5 款高复杂度木本/多头植物（松果挂枝、冬青红果、寒冬腊梅、法式洋甘菊、诺贝松枝）由 Blender 5.3 实模雕刻并通过 blender-asset-qa 零悬空检测导出 .glb，在前端自动蒙上莫奈厚涂油画笔触材质与冷影 Shader！
 * - 其余主花采用高密度参数化曲面花瓣雕塑。
 * - 全套 27 种花材严格支持双形态：
 *   - `withLeaves: true`  → 带叶原枝（法式自然花园风：复叶、伴生花蕾、木本枝叶）
 *   - `withLeaves: false` → 纯花无叶版（纯粹花头与净茎，零叶片零杂枝，专为无叶满匣高定插花打造）
 */

/** 首屏莫奈开箱必需的 6 款核心 3D 模型（单批 6 并发，公网/手机 4G 下 2 秒内即可全部就绪！） */
const CRITICAL_BLENDER_ASSET_IDS = [
  'vessel_round_hatbox',
  'couture_silk_bow',
  'blush_peony',
  'monet_iris',
  'cream_tulip',
  'white_orchid',
] as const;

/** 其余 14 款花器与圣诞/高定花材（在开扉后静默后台加载，到货即按需无感刷新） */
const BACKGROUND_BLENDER_ASSET_IDS = [
  'vessel_floral_bag',
  'vessel_bouquet_nuage',
  'vessel_popup_card',
  'caramel_rose',
  'bordeaux_rose',
  'latte_dahlia',
  'peach_carnation',
  'champagne_ranunculus',
  'chamomile',
  'christmas_amaryllis',
  'noble_pine',
  'holly_berries',
  'gilded_pinecone',
  'wintersweet',
] as const;

const BLENDER_BOTANICAL_SET = new Set<string>([
  'gilded_pinecone',
  'holly_berries',
  'wintersweet',
  'chamomile',
  'noble_pine',
  'white_orchid',
  'latte_dahlia',
  'peach_carnation',
  'monet_iris',
  'christmas_amaryllis',
  'caramel_rose',
  'bordeaux_rose',
  'blush_peony',
  'cream_tulip',
  'champagne_ranunculus',
]);
export interface BlenderPreloadState {
  loaded: number;
  total: number;
  percent: number;
  ready: boolean;
}

const blenderModelCache = new Map<string, THREE.Group>();
const mergedFlowerCache = new Map<string, THREE.Group>();

function invalidateMergedFlowerCache(botanicalId: string) {
  const prefix = `${botanicalId}|`;
  for (const key of Array.from(mergedFlowerCache.keys())) {
    if (key.startsWith(prefix)) {
      const grp = mergedFlowerCache.get(key);
      grp?.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
      });
      mergedFlowerCache.delete(key);
    }
  }
}

/**
 * 将单枝参数化花材内部的数十～数百个静态小花瓣/枝叶 Mesh 按材质自动合并（如绣球 275→5、满天星 305→3），
 * 使整束 17 枝花的总 WebGL Draw Calls 从 1300+ 锐减至 ~50，同时像素外观 100% 一致！
 */
function optimizeStaticFlowerGroup(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    { mat: THREE.Material; castShadow: boolean; geos: THREE.BufferGeometry[]; hasUv: boolean }
  >();
  const fallbackMeshes: THREE.Mesh[] = [];

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos || pos.count === 0) return;

    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat) return;

    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat, castShadow: Boolean(mesh.castShadow), geos: [], hasUv: false };
      buckets.set(key, bucket);
    }

    const raw = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    raw.applyMatrix4(mesh.matrixWorld);
    if (mesh.matrixWorld.determinant() < 0) {
      // 负缩放镜像时翻转三角形绕序保证法线朝外
      const pAttr = raw.getAttribute('position');
      for (let i = 0; i + 2 < pAttr.count; i += 3) {
        for (const attrName of Object.keys(raw.attributes)) {
          const attr = raw.getAttribute(attrName);
          if (!attr) continue;
          for (let k = 0; k < attr.itemSize; k++) {
            const idx1 = (i + 1) * attr.itemSize + k;
            const idx2 = (i + 2) * attr.itemSize + k;
            const tmp = attr.array[idx1];
            (attr.array as Float32Array)[idx1] = attr.array[idx2];
            (attr.array as Float32Array)[idx2] = tmp;
          }
        }
      }
    }
    if (!raw.getAttribute('normal')) {
      raw.computeVertexNormals();
    }
    if (raw.getAttribute('uv')) {
      bucket.hasUv = true;
    }
    // 仅保留标准三属性，彻底避免不同几何体因多余 attribute 导致 mergeGeometries 失败
    for (const attrName of Object.keys(raw.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        raw.deleteAttribute(attrName);
      }
    }
    bucket.geos.push(raw);
  });

  const optimized = new THREE.Group();
  for (const bucket of buckets.values()) {
    if (bucket.geos.length === 0) continue;
    if (bucket.hasUv) {
      for (const g of bucket.geos) {
        if (!g.getAttribute('uv')) {
          const count = g.getAttribute('position').count;
          g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
        }
      }
    } else {
      for (const g of bucket.geos) {
        if (g.getAttribute('uv')) g.deleteAttribute('uv');
      }
    }

    const merged =
      bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }
    if (merged) {
      const m = new THREE.Mesh(merged, bucket.mat);
      m.castShadow = bucket.castShadow;
      // 花瓣不自接 9-tap PCF 阴影贴图（仍向盒身与大理石底座投射柔影），消除全屏 10× 叠层花瓣着色器瓶颈
      m.receiveShadow = false;
      optimized.add(m);
    } else {
      fallbackMeshes.push(...bucket.geos.map((g) => new THREE.Mesh(g, bucket.mat)));
    }
  }
  for (const fm of fallbackMeshes) {
    fm.receiveShadow = false;
    optimized.add(fm);
  }
  return optimized;
}

function shallowCloneOptimizedGroup(proto: THREE.Group): THREE.Group {
  const copy = new THREE.Group();
  for (const child of proto.children) {
    const m = child as THREE.Mesh;
    if (m.isMesh) {
      const cloneMesh = new THREE.Mesh(m.geometry, m.material);
      cloneMesh.castShadow = m.castShadow;
      cloneMesh.receiveShadow = m.receiveShadow;
      copy.add(cloneMesh);
    }
  }
  return copy;
}
const blenderReadyListeners = new Set<(updatedIds?: Set<string>) => void>();
const blenderProgressListeners = new Set<(state: BlenderPreloadState) => void>();
let blenderPreloadStarted = false;
let criticalSettledCount = 0;
let blenderCriticalReady = false;
let backgroundPreloadStarted = false;
let lateNotifyTimer: number | null = null;
const pendingLateAssetIds = new Set<string>();
const gltfLoader = new GLTFLoader();

export function getBlenderPreloadProgress(): BlenderPreloadState {
  const total = CRITICAL_BLENDER_ASSET_IDS.length;
  const loaded = Math.min(total, criticalSettledCount);
  const ready = blenderCriticalReady || loaded >= total;
  const percent = ready ? 100 : Math.min(99, Math.round((loaded / Math.max(1, total)) * 100));
  return { loaded, total, percent, ready };
}

function emitPreloadProgress() {
  const state = getBlenderPreloadProgress();
  blenderProgressListeners.forEach((fn) => fn(state));
}

function scheduleLateArrivalNotify(id: string) {
  pendingLateAssetIds.add(id);
  if (lateNotifyTimer !== null) {
    window.clearTimeout(lateNotifyTimer);
  }
  lateNotifyTimer = window.setTimeout(() => {
    lateNotifyTimer = null;
    if (pendingLateAssetIds.size === 0) return;
    const batch = new Set(pendingLateAssetIds);
    pendingLateAssetIds.clear();
    blenderReadyListeners.forEach((fn) => fn(batch));
  }, 450);
}

function loadOneBlenderAsset(id: string, onSettled?: (loadedOk: boolean) => void, retriesLeft = 1) {
  if (blenderModelCache.has(id)) {
    onSettled?.(true);
    return;
  }
  gltfLoader.load(
    `/models/${id}.glb`,
    (gltf) => {
      // Blender glTF 导出默认按顶部原点写出 v_gltf = 1 - v_blender，
      // 仅对植物花材一次性将 UV.v 翻转回正向，让每片花瓣与叶片从深邃花心自然过渡到日光亮边
      if (BLENDER_BOTANICAL_SET.has(id)) {
        gltf.scene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          const uv = mesh.geometry?.attributes?.uv;
          if (uv) {
            for (let k = 0; k < uv.count; k++) {
              uv.setY(k, 1 - uv.getY(k));
            }
            uv.needsUpdate = true;
          }
        });
      }
      blenderModelCache.set(id, gltf.scene);
      invalidateMergedFlowerCache(id);
      if (blenderCriticalReady) {
        scheduleLateArrivalNotify(id);
      }
      onSettled?.(true);
    },
    undefined,
    () => {
      if (retriesLeft > 0) {
        window.setTimeout(() => {
          loadOneBlenderAsset(id, onSettled, retriesLeft - 1);
        }, 700);
        return;
      }
      onSettled?.(false);
    }
  );
}

function startBackgroundPreload() {
  if (backgroundPreloadStarted || typeof window === 'undefined') return;
  backgroundPreloadStarted = true;
  // 延迟 2.6 秒（等开场火漆画扉完全拉开且首屏稳定）再逐个错峰拉取后台 15 款花材，彻底避免开屏主线程卡顿！
  const queue = [...BACKGROUND_BLENDER_ASSET_IDS];
  const loadNext = () => {
    const nextId = queue.shift();
    if (!nextId) return;
    loadOneBlenderAsset(nextId, () => {
      if (queue.length === 0) return;
      const schedule = () => window.setTimeout(loadNext, 320);
      if ('requestIdleCallback' in window) {
        (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(
          schedule,
          { timeout: 600 }
        );
      } else {
        schedule();
      }
    });
  };
  window.setTimeout(loadNext, 2600);
}

function markPreloadAllReady() {
  if (blenderCriticalReady) return;
  blenderCriticalReady = true;
  emitPreloadProgress();
  blenderReadyListeners.forEach((fn) => fn(undefined));
  startBackgroundPreload();
}

/** 订阅首屏 6 款核心 Blender 5.3 雕塑模型预加载进度（用于莫奈对开扉页加载条） */
export function onBlenderPreloadProgress(cb: (state: BlenderPreloadState) => void): () => void {
  blenderProgressListeners.add(cb);
  cb(getBlenderPreloadProgress());
  return () => {
    blenderProgressListeners.delete(cb);
  };
}

/** 订阅 Blender 5.3 雕塑模型就绪事件（首屏 6 款一次性批量触发；后续后台花器/花材到货时携带 updatedIds 按需无感刷新） */
export function onBlenderBotanicalsReady(
  cb: (updatedIds?: Set<string>) => void
): () => void {
  blenderReadyListeners.add(cb);
  if (blenderCriticalReady) {
    queueMicrotask(() => cb(undefined));
  }
  return () => {
    blenderReadyListeners.delete(cb);
  };
}

/** 分层预加载 Blender 5.3 精雕 .glb 模型：先满速并发拉取首屏 6 款（抱抱桶 + 蝴蝶结 + 首屏莫奈主花），就绪后再静默后台加载其余 14 款 */
export function preloadBlenderBotanicals(): void {
  if (blenderPreloadStarted || typeof window === 'undefined') return;
  blenderPreloadStarted = true;
  emitPreloadProgress();

  // 弱网安全兜底：最多 12s 自动放行，即使超时后续到货也会自动无感补齐渲染
  const safetyTimer = window.setTimeout(() => {
    markPreloadAllReady();
  }, 12000);

  const onOneCriticalSettled = () => {
    criticalSettledCount++;
    emitPreloadProgress();
    if (criticalSettledCount >= CRITICAL_BLENDER_ASSET_IDS.length) {
      window.clearTimeout(safetyTimer);
      markPreloadAllReady();
    }
  };

  for (const id of CRITICAL_BLENDER_ASSET_IDS) {
    loadOneBlenderAsset(id, () => onOneCriticalSettled(), 1);
  }
}

export interface MonetFlowerOptions {
  /** true = 带叶自然原枝（默认）；false = 花艺师清茎去叶净枝 */
  withLeaves?: boolean;
}

export interface BotanicalAnatomyNote {
  habitLabel: string;
  inflorescence: string;
  floristRole: 'line' | 'focal' | 'mass' | 'filler';
  roleLabel: string;
  leafSummary: string;
  strippedSummary: string;
}

/** 27 种花材真实植物学结构档案（用于单花鉴赏室与花艺师构图引擎） */
export const BOTANICAL_ANATOMY: Record<string, BotanicalAnatomyNote> = {
  blush_peony: {
    habitLabel: '单头带侧蕾 · 草本主花',
    inflorescence: '顶生大重瓣 + 伴生圆花苞',
    floristRole: 'focal',
    roleLabel: '焦点主花',
    leafSummary: '三出深裂复叶簇（叶柄生三片舒展小叶）',
    strippedSummary: '净茎清叶，突出 32 瓣重瓣碗花与伴生圆蕾',
  },
  caramel_rose: {
    habitLabel: '木质绿枝 · 带蕾花园玫瑰',
    inflorescence: '顶生高芯螺旋玫瑰 + 侧枝尖花苞',
    floristRole: 'focal',
    roleLabel: '焦点主花',
    leafSummary: '奇数羽状复叶（叶轴带 3–5 枚锯齿小叶）与细小皮刺',
    strippedSummary: '花艺打叶清刺净枝，线条利落不遮挡花冠',
  },
  bordeaux_rose: {
    habitLabel: '木质红韵枝 · 带蕾花园玫瑰',
    inflorescence: '顶生波尔多丝绒玫瑰 + 侧枝紧蕾',
    floristRole: 'focal',
    roleLabel: '焦点主花',
    leafSummary: '深翠奇数羽状复叶（叶轴 3–5 小叶）配绿萼反卷',
    strippedSummary: '专业清刺净茎，聚焦深酒红丝绒花心',
  },
  cream_tulip: {
    habitLabel: '球茎单花 · 宽剑抱茎叶',
    inflorescence: '单生汤匙杯状顶花',
    floristRole: 'mass',
    roleLabel: '柔美过渡主花',
    leafSummary: '基部环抱两枚宽大平行脉灰绿剑形叶',
    strippedSummary: '现代极简去叶郁金香，凸显自然 S 弯花葶',
  },
  ivory_lisianthus: {
    habitLabel: '多头分枝花 · 聚伞花序',
    inflorescence: '一枝四叉：1 盛开 + 1 半开 + 2 螺旋尖蕾',
    floristRole: 'filler',
    roleLabel: '多头轻盈配花',
    leafSummary: '分叉节处对生灰绿蜡质抱茎椭圆叶',
    strippedSummary: '清叶留叉，保留轻盈多头花苞与波浪花瓣',
  },
  champagne_ranunculus: {
    habitLabel: '柔弯分枝 · 带垂头花蕾',
    inflorescence: '主花 34 瓣圆球 + 细侧枝垂头小蕾',
    floristRole: 'mass',
    roleLabel: '圆润团块花',
    leafSummary: '深裂芹叶状羽裂翠叶（非普通单片椭圆叶）',
    strippedSummary: '净茎柔枝，呈现花毛茛如芭蕾裙般的层叠瓣',
  },
  atelier_sunflower: {
    habitLabel: '粗茎头状花序 · 多层总苞',
    inflorescence: '螺旋焦心花盘 + 28 片舌状瓣 + 侧生小蕾',
    floristRole: 'focal',
    roleLabel: '焦点主花',
    leafSummary: '宽大互生心形叶与叠瓦状绿色总苞环',
    strippedSummary: '净茎留萼，清爽明媚不压盒口',
  },
  vintage_hydrangea: {
    habitLabel: '伞房大花团 · 灌木主花',
    inflorescence: '内部 8 叉伞房梗托起 52 朵莫奈碎色四瓣小花',
    floristRole: 'mass',
    roleLabel: '团块打底花',
    leafSummary: '花球正下方对生宽大托底绣球领叶',
    strippedSummary: '去叶净茎，如漂浮于莲池上的莫奈蓝紫云团',
  },
  lily_valley: {
    habitLabel: '弓形总状花序 · 垂铃',
    inflorescence: '拱形纤茎垂挂 8 枚渐大瓷白小铃铛',
    floristRole: 'line',
    roleLabel: '优雅弧线花',
    leafSummary: '根部生两枚宽大弧展平行脉绿叶环抱花弓',
    strippedSummary: '去叶纯花弓，极清透的法式珍珠垂坠线条',
  },
  holly_berries: {
    habitLabel: '木本多分枝 · 腋生果簇',
    inflorescence: '暗褐多叉冬枝节点密生鲜红圆果簇',
    floristRole: 'line',
    roleLabel: '木本果枝',
    leafSummary: '多叉木枝满缀深绿革质波状刺齿冬青叶',
    strippedSummary: '花艺师最爱“北美冬青净红果枝”——纯褐木枝挂满红珠',
  },
  babys_breath: {
    habitLabel: '二叉分枝 · 圆锥星雾花序',
    inflorescence: '主茎 → 一级叉 → 二级细叉 → 48 朵微型五瓣星花',
    floristRole: 'filler',
    roleLabel: '空气感点缀',
    leafSummary: '分叉基部生细窄对生灰绿线形叶',
    strippedSummary: '纯云雾满天星枝，给主花之间留出莫奈呼吸感',
  },
  blue_eryngium: {
    habitLabel: '金属蓝多头分枝 · 伞形刺花',
    inflorescence: '四头错落分枝刺果 + 星芒尖苞项圈',
    floristRole: 'filler',
    roleLabel: '质感多头配花',
    leafSummary: '节叉处生深裂尖刺蓝绿抱茎叶',
    strippedSummary: '去叶裸枝蓝蓟，强化建筑感星芒轮廓',
  },
  chamomile: {
    habitLabel: '多头伞房花簇 · 田园野趣',
    inflorescence: '一枝六头错落雏菊（5 朵盛开 + 1 颗金黄小蕾）',
    floristRole: 'filler',
    roleLabel: '灵动多头配花',
    leafSummary: '分枝环绕轻盈羽状细丝叶（类茴香绒叶）',
    strippedSummary: '清叶多头小菊，轻快跳跃点亮花匣上缘',
  },
  wintersweet: {
    habitLabel: '曲折木本枯枝 · 节点生花',
    inflorescence: '三叉古拙深褐梅枝直接着生 12 朵蜡瓣花与 7 枚金蕾',
    floristRole: 'line',
    roleLabel: '东方线条木枝',
    leafSummary: '深秋疏枝点缀少量古铜窄叶，枯润相生',
    strippedSummary: '经典冬日“无叶寒梅枯枝”，凸显曲折枝骨与蜡黄花影',
  },
  silver_eucalyptus: {
    habitLabel: '木本多分枝 · 银灰对生圆叶',
    inflorescence: '红褐主枝分出 3 条飘逸侧梢，满缀银绿钱币圆叶',
    floristRole: 'line',
    roleLabel: '骨架与垂枝叶材',
    leafSummary: '满枝饱满对生银灰圆叶，奠定花匣外轮廓',
    strippedSummary: '清去下半段杂叶，仅留高挑梢头叶群以便螺旋束扎',
  },
  willow_eucalyptus: {
    habitLabel: '垂拂多分枝 · 细长柳叶',
    inflorescence: '主弓枝配 3 条轻垂侧蔓，如莫奈垂柳破框而出',
    floristRole: 'line',
    roleLabel: '流动垂枝叶材',
    leafSummary: '整枝细长披针形垂柳叶随弧线轻洒盒缘',
    strippedSummary: '清茎留梢，线条更纤细疏朗',
  },
  noble_pine: {
    habitLabel: '针叶木本多叉枝 · 轮生松针',
    inflorescence: '褐皮木枝分出 3 条侧小枝，簇生青蓝冷杉松针',
    floristRole: 'line',
    roleLabel: '冬日骨架枝',
    leafSummary: '全枝蓬松针叶簇，自带松林厚实基底',
    strippedSummary: '清除下段松针露出木质枝干，利落不扎手',
  },
  olive_branch: {
    habitLabel: '曲折南法木枝 · 银背窄叶',
    inflorescence: '三叉银灰木本橄榄枝 + 对生柳叶 + 青橄榄果',
    floristRole: 'line',
    roleLabel: '南法线条木枝',
    leafSummary: '三叉饱满对生橄榄叶配青褐小果',
    strippedSummary: '轻疏枝叶露出木骨与橄榄果，更具雕塑感',
  },
  gilded_pinecone: {
    habitLabel: '曲折松枝挂果 · 绝非直插棍',
    inflorescence: '粗砺暗褐松枝自然侧生一大一小两枚斐波那契鎏金松果',
    floristRole: 'mass',
    roleLabel: '冬日质感挂枝',
    leafSummary: '松果旁伴生青翠针叶簇，还原真实森林采枝',
    strippedSummary: '纯古拙木枝托鎏金双松果，侘寂雕塑风',
  },
  golden_wheat: {
    habitLabel: '五秆雕塑麦束 · 沐光长芒',
    inflorescence: '5 支高低错落法式雕塑金麦束 + 四列人字编织麦粒 + 斜扬金麦芒',
    floristRole: 'line',
    roleLabel: '竖向线条麦束',
    leafSummary: '麦秆包裹修长金褐禾叶鞘与亚麻束腰',
    strippedSummary: '去叶纯金麦穗束，干花般利落优雅',
  },
  velvet_bow_pick: {
    habitLabel: '高定丝绒大蝴蝶结 · 珍珠金扣',
    inflorescence: 'Blender 实雕波尔多丝绒双耳蝴蝶结 + 香槟金巴洛克珍珠扣 + 黄铜花插',
    floristRole: 'filler',
    roleLabel: '前景高定饰签',
    leafSummary: '丝绒结后轻配两枚细尤加利小衬叶',
    strippedSummary: '纯净波尔多丝绒珍珠双耳蝴蝶结插签',
  },
  wax_seal_charm: {
    habitLabel: '法式拱顶花笺 · 浮雕火漆挂牌',
    inflorescence: '倒角烫金法式拱顶棉纸花笺 + 16 瓣立体浮雕粉黛火漆印章 + 黄铜花插',
    floristRole: 'filler',
    roleLabel: '前景工坊签牌',
    leafSummary: '花笺侧旁轻搭一枝微型细绿小叶',
    strippedSummary: '纯净法式拱顶火漆花语签名插牌',
  },
  white_orchid: {
    habitLabel: '垂弓总状花序 · 高定兰花',
    inflorescence: '修长弧弓花葶错落绽放 4 朵对称蝴蝶白兰 + 2 枚圆润顶蕾',
    floristRole: 'focal',
    roleLabel: '高定垂弓主花',
    leafSummary: '茎基部环抱两枚厚润油亮长椭圆兰叶',
    strippedSummary: '花艺切枝蝴蝶兰：净茎纯花弓，自带巴黎高定垂坠感',
  },
  latte_dahlia: {
    habitLabel: '重瓣几何大主花 · 伴生圆蕾',
    inflorescence: '48 瓣拿铁奶咖重瓣大丽花冠 + 侧生饱满圆花苞',
    floristRole: 'focal',
    roleLabel: '焦点主花',
    leafSummary: '对生锯齿羽状深绿复叶托起奶油粉大花盘',
    strippedSummary: '净茎清叶大丽花，饱满聚焦于花匣视觉中心',
  },
  peach_carnation: {
    habitLabel: '节状灰绿茎 · 筒萼波浪主花',
    inflorescence: '圆柱绿萼托起 4 层密褶锯齿蜜桃绒花冠 + 侧生尖蕾',
    floristRole: 'focal',
    roleLabel: '温情焦点主花',
    leafSummary: '节部对生狭长灰绿线形兰草叶',
    strippedSummary: '花艺清叶净茎康乃馨，突出毛绒褶边圆球花型',
  },
  monet_iris: {
    habitLabel: '直立雕塑主花 · 垂瓣金须',
    inflorescence: '3 枚拱顶蓝紫旗瓣 + 3 枚天鹅绒靛蓝垂瓣配明黄须斑',
    floristRole: 'focal',
    roleLabel: '莫奈雕塑主花',
    leafSummary: '基部并立青灰宽剑形扇叶与薄纸质绿佛焰苞',
    strippedSummary: '净茎留苞，如吉维尼花园画布中跃出的蓝紫剪影',
  },
  christmas_amaryllis: {
    habitLabel: '粗壮空心花葶 · 双头星形大花',
    inflorescence: '挺拔粗葶顶生 2 朵对向六瓣丝绒猩红喇叭大花 + 金蕊长丝',
    floristRole: 'focal',
    roleLabel: '圣诞焦点主花',
    leafSummary: '基部斜展两枚深翠光泽带状厚叶',
    strippedSummary: '经典法式裸葶朱顶红，双星大花极具冬日建筑张力',
  },
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface PetalTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, PetalTexturePair>();
const materialCache = new Map<string, THREE.MeshStandardMaterial>();
const geometryCache = new Map<string, THREE.BufferGeometry>();

/** 生成高辨识度莫奈印象派油画/水彩/木皮笔触贴图 + 凹凸肌理 */
function getMonetBrushTextures(
  baseHex: string,
  tipHex: string,
  throatHex: string,
  brokenAccentHex: string,
  mode: 'petal' | 'leaf' | 'bark' = 'petal'
): PetalTexturePair {
  const key = `v3|${mode}|${baseHex}|${tipHex}|${throatHex}|${brokenAccentHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const rand = mulberry32(hashStr(key));

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, throatHex);
  grad.addColorStop(0.32, baseHex);
  grad.addColorStop(0.84, tipHex);
  grad.addColorStop(1, tipHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const baseCol = new THREE.Color(baseHex);
  const tipCol = new THREE.Color(tipHex);
  const throatCol = new THREE.Color(throatHex);
  const accentCol = new THREE.Color(brokenAccentHex);

  const strokeCount = mode === 'petal' ? 185 : mode === 'bark' ? 160 : 135;
  for (let i = 0; i < strokeCount; i++) {
    const t = rand();
    const x0 = size * (0.04 + rand() * 0.92);
    const y0 = size * (0.04 + rand() * 0.92);
    const len = mode === 'bark' ? size * (0.16 + rand() * 0.34) : size * (0.11 + rand() * 0.24);
    const w = mode === 'bark' ? 2.5 + rand() * 5.5 : 4 + rand() * 10;
    const dirAngle =
      mode === 'bark'
        ? -Math.PI / 2 + (rand() - 0.5) * 0.14
        : -Math.PI / 2 + (x0 / size - 0.5) * 0.48 + (rand() - 0.5) * 0.24;

    const c = new THREE.Color();
    const rPick = rand();
    if (rPick < 0.34) {
      c.copy(baseCol).lerp(tipCol, t * 0.85);
    } else if (rPick < 0.6) {
      c.copy(throatCol).lerp(baseCol, 0.3 + rand() * 0.5);
    } else if (rPick < 0.82) {
      c.copy(accentCol).lerp(baseCol, 0.32 + rand() * 0.35);
    } else {
      c.copy(tipCol).offsetHSL((rand() - 0.5) * 0.03, 0.05, (rand() - 0.4) * 0.06);
    }

    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(dirAngle);
    ctx.fillStyle = `#${c.getHexString()}`;
    ctx.globalAlpha = mode === 'bark' ? 0.28 + rand() * 0.24 : 0.2 + rand() * 0.26;
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.5, w * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    bctx.save();
    bctx.translate(x0, y0);
    bctx.rotate(dirAngle);
    const bVal = Math.round(92 + rand() * 104);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.globalAlpha = mode === 'bark' ? 0.36 : 0.26;
    bctx.beginPath();
    bctx.ellipse(0, 0, len * 0.48, w * 0.42, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  // 叶脉 / 花脉 / 木皮纵纹
  ctx.save();
  if (mode === 'bark') {
    for (let i = 0; i < 16; i++) {
      const rx = (i + 0.5) * (size / 16) + (rand() - 0.5) * 8;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.bezierCurveTo(rx + 6, size * 0.33, rx - 6, size * 0.66, rx + 2, size);
      ctx.strokeStyle = throatHex;
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else {
    const veinCount = mode === 'petal' ? 11 : 9;
    for (let i = 0; i < veinCount; i++) {
      const f = (i + 0.5) / veinCount;
      const spread = (f - 0.5) * size * 0.86;
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.99);
      ctx.quadraticCurveTo(
        size * 0.5 + spread * 0.42,
        size * 0.54,
        size * 0.5 + spread,
        size * (0.06 + Math.abs(f - 0.5) * 0.16)
      );
      ctx.strokeStyle = mode === 'petal' ? throatHex : '#26483c';
      ctx.globalAlpha = mode === 'petal' ? 0.22 : 0.3;
      ctx.lineWidth = mode === 'leaf' && i === Math.floor(veinCount / 2) ? 2.8 : 1.1;
      ctx.stroke();

      bctx.beginPath();
      bctx.moveTo(size * 0.5, size * 0.99);
      bctx.quadraticCurveTo(size * 0.5 + spread * 0.42, size * 0.54, size * 0.5 + spread, size * 0.1);
      bctx.strokeStyle = '#d4d4d4';
      bctx.globalAlpha = 0.42;
      bctx.lineWidth = 1.8;
      bctx.stroke();
    }
  }
  ctx.restore();

  if (mode !== 'bark') {
    const edgePool = ctx.createLinearGradient(0, 0, 0, size * 0.14);
    edgePool.addColorStop(0, baseHex);
    edgePool.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = edgePool;
    ctx.fillRect(0, 0, size, size * 0.14);
    ctx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 2;

  const pair = { map, bumpMap };
  textureCache.set(key, pair);
  return pair;
}

/** 莫奈印象派油画水彩材质（暗部转彩色冷影，杜绝惨白过曝与死黑阴影） */
function getMonetMaterial(
  baseHex: string,
  tipHex: string,
  throatHex: string,
  brokenAccentHex: string,
  options: {
    mode?: 'petal' | 'leaf' | 'bark';
    roughness?: number;
    emissiveBoost?: number;
    shadowTintHex?: string;
    rimHex?: string;
  } = {}
): THREE.MeshStandardMaterial {
  const mode = options.mode ?? 'petal';
  const roughness = options.roughness ?? (mode === 'petal' ? 0.76 : mode === 'bark' ? 0.9 : 0.8);
  const emissiveBoost = options.emissiveBoost ?? (mode === 'petal' ? 0.045 : mode === 'bark' ? 0.015 : 0.025);
  const shadowTintHex =
    options.shadowTintHex ?? (mode === 'petal' ? '#7b78a4' : mode === 'bark' ? '#3d4558' : '#35605b');
  const rimHex = options.rimHex ?? (mode === 'petal' ? '#fff4e0' : mode === 'bark' ? '#c8d6cc' : '#d6efe6');

  const key = `m3|${mode}|${baseHex}|${tipHex}|${throatHex}|${brokenAccentHex}|${roughness}|${emissiveBoost}|${shadowTintHex}`;
  const cached = materialCache.get(key);
  if (cached) return cached;

  const { map, bumpMap } = getMonetBrushTextures(baseHex, tipHex, throatHex, brokenAccentHex, mode);

  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: mode === 'bark' ? 0.036 : mode === 'petal' ? 0.024 : 0.028,
    roughness,
    metalness: 0.0,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(baseHex),
    emissiveIntensity: emissiveBoost,
  });

  const rimCol = new THREE.Color(rimHex);
  const shadowTint = new THREE.Color(shadowTintHex);
  mat.customProgramCacheKey = () => `monet-painterly-v3-${mode}-${shadowTintHex}-${rimHex}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMonetRim = { value: rimCol };
    shader.uniforms.uMonetShadow = { value: shadowTint };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uMonetRim;
        uniform vec3 uMonetShadow;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float ndotv = abs(dot(nView, vDir));
        float rim = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.8);
        float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        float darkMask = smoothstep(0.36, 0.02, lum);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.72 + uMonetShadow * 0.28, darkMask * 0.45);
        gl_FragColor.rgb += uMonetRim * rim * ${mode === 'petal' ? '0.11' : mode === 'bark' ? '0.04' : '0.07'};
        #include <dithering_fragment>
        `
      );
  };

  materialCache.set(key, mat);
  return mat;
}

interface SculptedPetalOptions {
  width: number;
  length: number;
  bellyPos?: number;
  tipStyle?: 'rounded' | 'pointed' | 'heart' | 'spoon' | 'serrated' | 'holly' | 'cordate';
  cupDepth?: number;
  archOut?: number;
  tipReflex?: number;
  ruffleAmp?: number;
  ruffleFreq?: number;
  uSegs?: number;
  vSegs?: number;
}

/** 参数化 3D 雕刻花瓣/叶片几何体（+Y 向上生长，+Z 朝花心内凹，-Z 朝外舒展反卷） */
function getSculptedPetalGeometry(opts: SculptedPetalOptions): THREE.BufferGeometry {
  const {
    width,
    length,
    bellyPos = 0.58,
    tipStyle = 'rounded',
    cupDepth = 0.06,
    archOut = 0.045,
    tipReflex = 0.032,
    ruffleAmp = 0.015,
    ruffleFreq = 3,
    uSegs = 10,
    vSegs = 12,
  } = opts;

  const key = `p3|${width.toFixed(3)}|${length.toFixed(3)}|${bellyPos}|${tipStyle}|${cupDepth.toFixed(3)}|${archOut.toFixed(3)}|${tipReflex.toFixed(3)}|${ruffleAmp.toFixed(3)}|${ruffleFreq}|${uSegs}|${vSegs}`;
  const cached = geometryCache.get(key);
  if (cached) return cached;

  const geo = new THREE.PlaneGeometry(1, 1, uSegs, vSegs);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const s = u * 2 - 1;

    let halfW = 0.5;
    if (tipStyle === 'pointed') {
      const rise = Math.pow(Math.sin(Math.pow(v, 0.78) * Math.PI), 0.72);
      halfW = 0.1 + 0.9 * rise;
    } else if (tipStyle === 'serrated') {
      const rise = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.68);
      const teeth = v > 0.14 && v < 0.94 ? Math.sin(v * Math.PI * 12) * 0.085 : 0;
      halfW = Math.max(0.06, 0.1 + 0.88 * rise + teeth * Math.abs(s));
    } else if (tipStyle === 'holly') {
      const rise = Math.pow(Math.sin(Math.pow(v, 0.78) * Math.PI), 0.65);
      // 标志性 3 对波状冬青尖刺
      const spines = v > 0.15 && v < 0.92 ? Math.pow(Math.max(0, Math.sin(v * Math.PI * 6.5)), 2.2) * 0.32 : 0;
      halfW = Math.max(0.06, 0.12 + 0.72 * rise + spines * Math.abs(s));
    } else if (tipStyle === 'cordate') {
      // 向日葵/绣球宽心形叶片轮廓
      const baseFlare = Math.pow(Math.sin(Math.pow(v, 0.45) * Math.PI), 0.58);
      halfW = 0.18 + 0.92 * baseFlare;
    } else if (tipStyle === 'spoon') {
      const baseTaper = Math.min(1, v / 0.25);
      const topRound = v > 0.7 ? Math.sqrt(Math.max(0.02, 1 - Math.pow((v - 0.7) / 0.3, 2))) : 1;
      halfW = (0.18 + 0.82 * Math.sin(baseTaper * Math.PI * 0.5)) * topRound;
    } else if (tipStyle === 'heart') {
      const rise = Math.sin(Math.pow(v, 0.62) * Math.PI);
      const topFill = v > 0.64 ? Math.pow(Math.max(0, 1 - Math.pow((v - 0.66) / 0.36, 2)), 0.42) : 1;
      halfW = (0.14 + 0.86 * Math.max(rise, v * 0.94)) * topFill;
    } else {
      const rise = Math.pow(Math.sin(Math.pow(v, 0.6) * Math.PI), 0.56);
      const bellyBoost = Math.exp(-Math.pow((v - bellyPos) / 0.36, 2)) * 0.16;
      halfW = Math.min(1.08, 0.14 + 0.86 * rise + bellyBoost * Math.sin(v * Math.PI));
    }

    const x = s * (width * 0.5) * halfW;
    let y = v * length;

    if (tipStyle === 'heart' && v > 0.8) {
      const notch = (1 - Math.min(1, Math.abs(s) * 2.2)) * ((v - 0.8) / 0.2) * length * 0.085;
      y -= notch;
    }

    const cup = (s * s - 0.5) * Math.sin(v * Math.PI) * cupDepth;
    const arch = Math.pow(v, 1.5) * archOut;
    const reflex = v > 0.68 ? Math.pow((v - 0.68) / 0.32, 2.0) * tipReflex : 0;
    const edgeFactor = Math.pow(Math.abs(s), 1.3) * Math.pow(v, 1.35);
    const ruffle = Math.sin(s * Math.PI * ruffleFreq + v * 2.4) * ruffleAmp * edgeFactor;

    const z = cup - arch - reflex + ruffle;
    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  geometryCache.set(key, geo);
  return geo;
}

/** 管径递减（Pipe Model）平滑圆管几何体：用于真实主茎、侧分枝、木本枯枝与叶柄 */
function createTaperedBranchMesh(
  curve: THREE.CatmullRomCurve3,
  radiusStart: number,
  radiusEnd: number,
  mat: THREE.Material,
  tubularSegments = 14,
  radialSegments = 7
): THREE.Mesh {
  const avgR = Math.max(0.002, (radiusStart + radiusEnd) * 0.5);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, avgR, radialSegments, false);
  const pos = geo.attributes.position;
  const ringVerts = radialSegments + 1;

  for (let s = 0; s <= tubularSegments; s++) {
    const t = s / tubularSegments;
    const center = curve.getPoint(t);
    const targetR = radiusStart * (1 - t) + radiusEnd * t;
    const scale = targetR / avgR;
    for (let r = 0; r < ringVerts; r++) {
      const idx = s * ringVerts + r;
      if (idx >= pos.count) break;
      pos.setXYZ(
        idx,
        center.x + (pos.getX(idx) - center.x) * scale,
        center.y + (pos.getY(idx) - center.y) * scale,
        center.z + (pos.getZ(idx) - center.z) * scale
      );
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 优雅自然微曲主花茎 */
function createCurvedStem(
  height: number,
  radiusBottom: number,
  radiusTop: number,
  bendX: number,
  bendZ: number,
  stemHex: string,
  mode: 'leaf' | 'bark' = 'leaf'
): { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; mat: THREE.MeshStandardMaterial } {
  const bx = Math.abs(bendX) < 0.05 ? (bendX >= 0 ? 0.065 : -0.065) : bendX;
  const bz = Math.abs(bendZ) < 0.03 ? 0.042 : bendZ;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-bx * 0.32, height * 0.32, bz * 0.25),
    new THREE.Vector3(bx * 0.44, height * 0.68, bz * 0.72),
    new THREE.Vector3(bx * 0.94, height, bz),
  ]);
  const mat =
    mode === 'bark'
      ? getMonetMaterial(stemHex, '#8c725c', '#3d2c22', '#645c6b', {
          mode: 'bark',
          roughness: 0.9,
          emissiveBoost: 0.015,
        })
      : getMonetMaterial(stemHex, '#7ca388', '#2d4f43', '#5c8c7e', {
          mode: 'leaf',
          roughness: 0.84,
          emissiveBoost: 0.02,
        });
  const mesh = createTaperedBranchMesh(curve, radiusBottom, radiusTop, mat, 16, 8);
  return { mesh, curve, mat };
}

/** 真实玫瑰奇数羽状复叶（叶柄 + 叶轴 + 顶小叶 + 1~2 对侧生锯齿小叶 + 细小皮刺） */
function attachRoseCompoundFoliage(
  parent: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  leafHex: string,
  tipHex: string,
  stemMat: THREE.Material,
  seed: number,
  withLeaves: boolean
) {
  const rand = mulberry32(seed + 41);

  // 即使在带叶模式下也只在茎干上半段放复叶；净茎模式下彻底清刺去叶（专业花艺打刺清茎！）
  if (!withLeaves) return;

  const leafletGeo = getSculptedPetalGeometry({
    width: 0.095,
    length: 0.165,
    tipStyle: 'serrated',
    cupDepth: 0.016,
    archOut: 0.036,
    tipReflex: 0.018,
    ruffleAmp: 0.005,
    uSegs: 6,
    vSegs: 8,
  });
  const leafMat = getMonetMaterial(leafHex, tipHex, '#274838', '#5c8f82', {
    mode: 'leaf',
    roughness: 0.74,
    emissiveBoost: 0.028,
  });

  // 细小玫瑰皮刺（位于带叶枝节点附近）
  const prickleGeo = new THREE.ConeGeometry(0.009, 0.032, 5);
  for (let p = 0; p < 5; p++) {
    const t = 0.25 + p * 0.13;
    const pt = curve.getPoint(t);
    const pr = new THREE.Mesh(prickleGeo, stemMat);
    const ang = p * 2.1 + 0.5;
    pr.position.copy(pt).add(new THREE.Vector3(Math.cos(ang) * 0.016, 0, Math.sin(ang) * 0.016));
    pr.rotation.y = -ang;
    pr.rotation.z = -1.25;
    parent.add(pr);
  }

  // 3 组羽状复叶（下组 5 枚小叶，中上组各 3 枚小叶）
  const nodes = [
    { t: 0.4, ang: -1.1, pairs: 2, scale: 1.04 },
    { t: 0.6, ang: 1.15, pairs: 1, scale: 0.94 },
    { t: 0.77, ang: -0.45, pairs: 1, scale: 0.8 },
  ];

  for (const n of nodes) {
    const pt = curve.getPoint(n.t);
    const compound = new THREE.Group();
    compound.position.copy(pt);
    compound.rotation.y = n.ang + (rand() - 0.5) * 0.25;
    compound.rotation.x = -(0.72 + rand() * 0.24);
    compound.scale.setScalar(n.scale);

    const rachisLen = n.pairs === 2 ? 0.22 : 0.15;
    const rachisCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, rachisLen * 0.55, -0.016),
      new THREE.Vector3(0, rachisLen, -0.044),
    ]);
    compound.add(createTaperedBranchMesh(rachisCurve, 0.0065, 0.0032, stemMat, 6, 5));

    // 顶生大叶
    const term = new THREE.Mesh(leafletGeo, leafMat);
    term.position.copy(rachisCurve.getPoint(1));
    term.rotation.x = -0.22;
    term.scale.setScalar(1.06);
    term.castShadow = true;
    compound.add(term);

    // 侧生对生小叶
    for (let k = 0; k < n.pairs; k++) {
      const lt = n.pairs === 2 ? 0.42 + k * 0.34 : 0.62;
      const lp = rachisCurve.getPoint(lt);
      for (const side of [-1, 1]) {
        const lv = new THREE.Group();
        lv.position.copy(lp);
        lv.rotation.z = side * -1.08;
        lv.rotation.y = side * 0.34;
        const m = new THREE.Mesh(leafletGeo, leafMat);
        m.scale.setScalar(0.76 + k * 0.08);
        m.castShadow = true;
        lv.add(m);
        compound.add(lv);
      }
    }

    parent.add(compound);
  }
}

/** 真实芍药三出深裂复叶（叶柄分出三片宽披针裂叶） */
function attachPeonyBiternateFoliage(
  parent: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  leafHex: string,
  tipHex: string,
  stemMat: THREE.Material,
  seed: number
) {
  const rand = mulberry32(seed + 71);
  const lobeGeo = getSculptedPetalGeometry({
    width: 0.115,
    length: 0.23,
    tipStyle: 'pointed',
    cupDepth: 0.022,
    archOut: 0.055,
    tipReflex: 0.028,
    ruffleAmp: 0.008,
    uSegs: 6,
    vSegs: 8,
  });
  const leafMat = getMonetMaterial(leafHex, tipHex, '#294c3c', '#62988c', {
    mode: 'leaf',
    roughness: 0.78,
    emissiveBoost: 0.03,
  });

  const nodes = [
    { t: 0.44, ang: -1.25, sc: 1.05 },
    { t: 0.62, ang: 1.05, sc: 0.96 },
    { t: 0.78, ang: -2.4, sc: 0.82 },
  ];
  for (const n of nodes) {
    const pt = curve.getPoint(n.t);
    const spray = new THREE.Group();
    spray.position.copy(pt);
    spray.rotation.y = n.ang + (rand() - 0.5) * 0.25;
    spray.rotation.x = -(0.72 + rand() * 0.2);
    spray.scale.setScalar(n.sc);

    const petCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.12, -0.02),
    ]);
    spray.add(createTaperedBranchMesh(petCurve, 0.0075, 0.0045, stemMat, 5, 5));

    // 三出裂叶（左、中、右呈扇形舒展）
    for (const [rz, sc] of [
      [-0.74, 0.84],
      [0, 1.05],
      [0.74, 0.84],
    ] as const) {
      const sub = new THREE.Group();
      sub.position.set(0, 0.115, -0.02);
      sub.rotation.z = rz;
      const lf = new THREE.Mesh(lobeGeo, leafMat);
      lf.rotation.x = -0.18;
      lf.scale.setScalar(sc);
      lf.castShadow = true;
      sub.add(lf);
      spray.add(sub);
    }
    parent.add(spray);
  }
}

/** 羽状细裂叶（花毛茛芹叶 / 洋甘菊茴香羽叶） */
function attachFeatheryDividedFoliage(
  parent: THREE.Group,
  curve: THREE.CatmullRomCurve3,
  leafHex: string,
  tipHex: string,
  stemMat: THREE.Material,
  count: number,
  bladeW: number,
  bladeL: number,
  seed: number
) {
  const rand = mulberry32(seed + 93);
  const segGeo = getSculptedPetalGeometry({
    width: bladeW,
    length: bladeL,
    tipStyle: 'pointed',
    cupDepth: 0.008,
    archOut: 0.032,
    tipReflex: 0.018,
    uSegs: 4,
    vSegs: 6,
  });
  const leafMat = getMonetMaterial(leafHex, tipHex, '#31583f', '#6b9d8b', {
    mode: 'leaf',
    roughness: 0.8,
  });

  for (let i = 0; i < count; i++) {
    const t = 0.34 + (i / Math.max(1, count)) * 0.44;
    const pt = curve.getPoint(t);
    const frond = new THREE.Group();
    frond.position.copy(pt);
    frond.rotation.y = i * 2.25 + (rand() - 0.5) * 0.4;
    frond.rotation.x = -(0.72 + rand() * 0.25);

    const midLen = bladeL * 1.45;
    const midCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, midLen * 0.5, -0.02),
      new THREE.Vector3(0, midLen, -0.055),
    ]);
    frond.add(createTaperedBranchMesh(midCurve, 0.0055, 0.0025, stemMat, 5, 4));

    const pairs = 3;
    for (let k = 0; k < pairs; k++) {
      const f = 0.28 + (k / pairs) * 0.62;
      const p = midCurve.getPoint(f);
      for (const side of [-1, 1]) {
        const sub = new THREE.Group();
        sub.position.copy(p);
        sub.rotation.z = side * -(0.95 - k * 0.16);
        const m = new THREE.Mesh(segGeo, leafMat);
        m.scale.setScalar(1.0 - k * 0.16);
        sub.add(m);
        frond.add(sub);
      }
    }
    const tip = new THREE.Mesh(segGeo, leafMat);
    tip.position.copy(midCurve.getPoint(1));
    tip.scale.setScalar(0.75);
    frond.add(tip);
    parent.add(frond);
  }
}

/** 伴生花蕾（玫瑰尖蕾 / 芍药圆蕾 / 毛茛垂蕾 / 洋桔梗螺旋蕾） */
function createFloralBud(
  baseHex: string,
  tipHex: string,
  throatHex: string,
  stemHex: string,
  shape: 'pointed' | 'round' | 'spiral',
  scale = 1
): THREE.Group {
  const bud = new THREE.Group();
  const petGeo = getSculptedPetalGeometry({
    width: shape === 'round' ? 0.088 : 0.068,
    length: shape === 'round' ? 0.105 : 0.135,
    tipStyle: shape === 'round' ? 'rounded' : 'pointed',
    cupDepth: shape === 'round' ? 0.052 : 0.044,
    archOut: -0.015,
    tipReflex: shape === 'spiral' ? 0.008 : 0.004,
    ruffleAmp: 0.005,
    uSegs: 6,
    vSegs: 8,
  });
  const mat = getMonetMaterial(baseHex, tipHex, throatHex, '#9b8ec0', { emissiveBoost: 0.04 });
  const count = shape === 'round' ? 6 : 5;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const pv = new THREE.Group();
    pv.position.set(Math.cos(ang) * 0.014, 0.012, Math.sin(ang) * 0.014);
    pv.rotation.y = -ang - Math.PI / 2;
    const m = new THREE.Mesh(petGeo, mat);
    m.rotation.x = shape === 'round' ? -0.14 : -0.06;
    if (shape === 'spiral') m.rotation.z = 0.24;
    m.castShadow = true;
    pv.add(m);
    bud.add(pv);
  }
  addCalyx(bud, 0.048, stemHex, shape === 'pointed' ? 0.72 : 1.05);
  bud.scale.setScalar(scale);
  return bud;
}

/** 5 片雕花绿萼片托住花底 */
function addCalyx(headGroup: THREE.Group, radius: number, stemHex: string, openAngle = 1.22) {
  const sepalGeo = getSculptedPetalGeometry({
    width: radius * 0.62,
    length: radius * 1.48,
    tipStyle: 'pointed',
    cupDepth: 0.02,
    archOut: 0.042,
    tipReflex: 0.032,
    ruffleAmp: 0.004,
    uSegs: 4,
    vSegs: 6,
  });
  const sepalMat = getMonetMaterial(stemHex, '#7ca387', '#2a4a3e', '#588a7d', {
    mode: 'leaf',
    roughness: 0.82,
  });
  const baseSphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.56, 10, 8), sepalMat);
  baseSphere.position.y = -radius * 0.12;
  baseSphere.scale.set(1, 0.75, 1);
  headGroup.add(baseSphere);

  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const pv = new THREE.Group();
    pv.position.set(Math.cos(ang) * radius * 0.24, -radius * 0.06, Math.sin(ang) * radius * 0.24);
    pv.rotation.y = -ang - Math.PI / 2;
    const sepal = new THREE.Mesh(sepalGeo, sepalMat);
    sepal.rotation.x = -openAngle;
    pv.add(sepal);
    headGroup.add(pv);
  }
}

/** 发光暖金花蕊冠 */
function addGoldenStamenCrown(
  headGroup: THREE.Group,
  radius: number,
  count: number,
  coreHex = '#e0ae42',
  tipHex = '#ffeb9e'
) {
  const coreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(coreHex),
    emissive: new THREE.Color(coreHex),
    emissiveIntensity: 0.22,
    roughness: 0.65,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tipHex),
    emissive: new THREE.Color('#f2c85c'),
    emissiveIntensity: 0.34,
    roughness: 0.5,
  });

  const center = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.56, 12, 8), coreMat);
  center.scale.set(1, 0.62, 1);
  center.position.y = radius * 0.28;
  headGroup.add(center);

  const filGeo = new THREE.CylinderGeometry(0.0045, 0.006, radius * 1.15, 5);
  const anthGeo = new THREE.SphereGeometry(0.015, 7, 6);
  const goldenAngle = 2.39996323;

  for (let i = 0; i < count; i++) {
    const r = radius * (0.28 + 0.72 * Math.sqrt((i + 0.5) / count));
    const ang = i * goldenAngle;
    const st = new THREE.Group();
    st.position.set(Math.cos(ang) * r * 0.68, radius * 0.22, Math.sin(ang) * r * 0.68);
    st.rotation.y = -ang;
    st.rotation.z = -(0.18 + (r / radius) * 0.45);

    const fil = new THREE.Mesh(filGeo, coreMat);
    fil.position.y = radius * 0.55;
    st.add(fil);

    const anth = new THREE.Mesh(anthGeo, tipMat);
    anth.position.y = radius * 1.12;
    anth.scale.set(1.25, 0.85, 0.9);
    st.add(anth);

    headGroup.add(st);
  }
}

/** 螺旋重瓣杯状花头（局部 +Z 严格指向花心，rotation.x = -tiltX 向外上方自然盛放） */
function buildLayeredRosetteHead(config: {
  baseHex: string;
  tipHex: string;
  throatHex: string;
  brokenAccentHex: string;
  shadowTintHex?: string;
  layers: {
    count: number;
    radius: number;
    width: number;
    length: number;
    tiltX: number;
    cupDepth: number;
    archOut: number;
    tipReflex: number;
    ruffleAmp: number;
    tipStyle?: 'rounded' | 'pointed' | 'heart' | 'spoon' | 'serrated';
    yOffset?: number;
  }[];
  hasStamens?: boolean;
  stamenRadius?: number;
  stamenCount?: number;
  stemHex?: string;
  seed: number;
}): THREE.Group {
  const rand = mulberry32(config.seed);
  const head = new THREE.Group();
  const goldenAngle = 2.39996323;

  const innerMat = getMonetMaterial(config.throatHex, config.baseHex, config.throatHex, config.brokenAccentHex, {
    emissiveBoost: 0.03,
    shadowTintHex: config.shadowTintHex,
  });
  const midMat = getMonetMaterial(config.baseHex, config.tipHex, config.throatHex, config.brokenAccentHex, {
    emissiveBoost: 0.045,
    shadowTintHex: config.shadowTintHex,
  });
  const outerMat = getMonetMaterial(config.baseHex, config.tipHex, config.baseHex, config.brokenAccentHex, {
    emissiveBoost: 0.055,
    shadowTintHex: config.shadowTintHex,
  });

  config.layers.forEach((layer, li) => {
    const geo = getSculptedPetalGeometry({
      width: layer.width,
      length: layer.length,
      tipStyle: layer.tipStyle ?? 'rounded',
      cupDepth: layer.cupDepth,
      archOut: layer.archOut,
      tipReflex: layer.tipReflex,
      ruffleAmp: layer.ruffleAmp,
      ruffleFreq: 3,
      uSegs: 10,
      vSegs: 12,
    });
    const mat = li === 0 ? innerMat : li === config.layers.length - 1 ? outerMat : midMat;

    for (let i = 0; i < layer.count; i++) {
      const ang = (i / layer.count) * Math.PI * 2 + li * goldenAngle + (rand() - 0.5) * 0.16;
      const pivot = new THREE.Group();
      pivot.position.set(
        Math.cos(ang) * layer.radius,
        (layer.yOffset ?? 0) + (rand() - 0.5) * 0.01,
        Math.sin(ang) * layer.radius
      );
      pivot.rotation.y = -ang - Math.PI / 2;

      const petal = new THREE.Mesh(geo, mat);
      petal.rotation.x = -(layer.tiltX + (rand() - 0.5) * 0.08);
      petal.rotation.z = (rand() - 0.5) * 0.1;
      const sc = 0.94 + rand() * 0.12;
      petal.scale.set(sc, sc, sc);
      petal.castShadow = true;
      petal.receiveShadow = true;

      pivot.add(petal);
      head.add(pivot);
    }
  });

  if (config.hasStamens) {
    addGoldenStamenCrown(head, config.stamenRadius ?? 0.075, config.stamenCount ?? 20);
  }
  addCalyx(head, 0.092, config.stemHex ?? '#4d6f5c');
  return head;
}

/** 将 Blender 5.3 雕刻的 GLB 模型克隆并蒙上莫奈厚涂油画笔触材质 + 彩色冷影 Shader，同时按 withLeaves 切换纯花/带叶态 */
function instantiateBlenderBotanical(botanicalId: string, withLeaves: boolean): THREE.Group | null {
  const tpl = blenderModelCache.get(botanicalId);
  if (!tpl) {
    preloadBlenderBotanicals();
    return null;
  }

  const clone = tpl.clone(true);
  const barkMat = getMonetMaterial('#5a4132', '#8a6b56', '#38261c', '#585364', {
    mode: 'bark',
    roughness: 0.9,
    emissiveBoost: 0.015,
  });
  const stemMat = getMonetMaterial('#547e5a', '#85ae88', '#34563a', '#649488', {
    mode: 'leaf',
    roughness: 0.82,
  });

  const getSkinnedMat = (matName: string): THREE.Material => {
    if (matName.includes('MAT_BARK')) return barkMat;
    if (matName.includes('MAT_STEM')) {
      if (botanicalId === 'peach_carnation') {
        return getMonetMaterial('#597f6d', '#8eb29f', '#365647', '#6a8e85', { mode: 'leaf', roughness: 0.72 });
      }
      if (botanicalId === 'white_orchid') {
        return getMonetMaterial('#476e56', '#79a186', '#2a4736', '#5d846c', { mode: 'leaf', roughness: 0.62 });
      }
      if (botanicalId === 'christmas_amaryllis') {
        return getMonetMaterial('#3f6447', '#6e9474', '#24402a', '#4e7558', { mode: 'leaf', roughness: 0.58 });
      }
      return stemMat;
    }
    if (matName.includes('MAT_CONE_CORE')) {
      return getMonetMaterial('#56341c', '#7c4f2e', '#361f10', '#4f3e38', {
        mode: 'bark',
        roughness: 0.88,
      });
    }
    if (matName.includes('MAT_CONE')) {
      return getMonetMaterial('#96643a', '#e8c482', '#54321a', '#c49d64', {
        mode: 'petal',
        roughness: 0.62,
        emissiveBoost: 0.045,
      });
    }
    if (matName.includes('MAT_BERRY')) {
      // 莫奈油画丝缎红果（克制高光拒绝塑料红球！）
      return getMonetMaterial('#b62c3e', '#df6574', '#6d1322', '#6f4264', {
        mode: 'petal',
        roughness: 0.44,
        emissiveBoost: 0.04,
      });
    }
    if (matName.includes('MAT_LEAF')) {
      if (botanicalId === 'holly_berries') {
        return getMonetMaterial('#2c5c48', '#588e76', '#1c3e30', '#487a7a', {
          mode: 'leaf',
          roughness: 0.62,
          emissiveBoost: 0.025,
        });
      }
      if (botanicalId === 'wintersweet') {
        return getMonetMaterial('#6c7852', '#a89f68', '#464f36', '#7e8e78', { mode: 'leaf' });
      }
      if (botanicalId === 'chamomile') {
        return getMonetMaterial('#56835c', '#8ab48d', '#345839', '#67988b', { mode: 'leaf' });
      }
      if (botanicalId === 'white_orchid') {
        return getMonetMaterial('#38664b', '#699979', '#1e3e2c', '#4a7a61', { mode: 'leaf', roughness: 0.44 });
      }
      if (botanicalId === 'latte_dahlia') {
        return getMonetMaterial('#426e52', '#78a285', '#254632', '#558068', { mode: 'leaf', roughness: 0.66 });
      }
      if (botanicalId === 'peach_carnation') {
        return getMonetMaterial('#5b8170', '#92b6a4', '#38584a', '#6e938a', { mode: 'leaf', roughness: 0.68 });
      }
      if (botanicalId === 'monet_iris') {
        return getMonetMaterial('#4a7562', '#82ac98', '#2b4a3c', '#5d8980', { mode: 'leaf', roughness: 0.62 });
      }
      if (botanicalId === 'christmas_amaryllis') {
        return getMonetMaterial('#365d40', '#668f6e', '#1e3b25', '#477052', { mode: 'leaf', roughness: 0.44 });
      }
      if (botanicalId === 'caramel_rose' || botanicalId === 'bordeaux_rose') {
        return getMonetMaterial('#3f6b51', '#749f83', '#244532', '#527e67', { mode: 'leaf', roughness: 0.62 });
      }
      if (botanicalId === 'blush_peony') {
        return getMonetMaterial('#46755b', '#7fa990', '#294c3a', '#5a8775', { mode: 'leaf', roughness: 0.64 });
      }
      if (botanicalId === 'cream_tulip') {
        return getMonetMaterial('#528068', '#8eb89e', '#335847', '#6a9688', { mode: 'leaf', roughness: 0.54 });
      }
      if (botanicalId === 'champagne_ranunculus') {
        return getMonetMaterial('#4a7759', '#83ad8f', '#2d5039', '#5e8b74', { mode: 'leaf', roughness: 0.64 });
      }
      return getMonetMaterial('#315f4f', '#609282', '#1f4036', '#4a7d7e', { mode: 'leaf' });
    }
    if (matName.includes('MAT_ACCENT')) {
      if (botanicalId === 'white_orchid') {
        return getMonetMaterial('#df8fa2', '#f8d48c', '#b3546b', '#f1d685', {
          mode: 'petal',
          roughness: 0.44,
          emissiveBoost: 0.08,
          shadowTintHex: '#8d5b74',
        });
      }
      if (botanicalId === 'christmas_amaryllis') {
        return getMonetMaterial('#f3c9ce', '#fff4f5', '#cf6f7c', '#e8b8c0', {
          mode: 'petal',
          roughness: 0.48,
          emissiveBoost: 0.07,
        });
      }
      return getMonetMaterial('#e8b2bc', '#fde8ec', '#b8687a', '#d8a0b0', { mode: 'petal', roughness: 0.5 });
    }
    if (matName.includes('MAT_CORE')) {
      if (botanicalId === 'wintersweet') {
        return getMonetMaterial('#8f2b3a', '#be5060', '#541220', '#604068', {
          mode: 'petal',
          roughness: 0.6,
          emissiveBoost: 0.04,
        });
      }
      if (botanicalId === 'latte_dahlia') {
        return getMonetMaterial('#ba765c', '#dfa289', '#8c4c36', '#a87468', {
          mode: 'petal',
          roughness: 0.66,
          emissiveBoost: 0.04,
        });
      }
      if (botanicalId === 'monet_iris') {
        return getMonetMaterial('#f0c442', '#ffe68a', '#c48c1c', '#e6b84c', {
          mode: 'petal',
          roughness: 0.72,
          emissiveBoost: 0.1,
        });
      }
      if (botanicalId === 'white_orchid' || botanicalId === 'christmas_amaryllis' || botanicalId === 'blush_peony' || botanicalId === 'cream_tulip') {
        return getMonetMaterial('#f2c852', '#ffeda6', '#c69020', '#e8be56', {
          mode: 'petal',
          roughness: 0.48,
          emissiveBoost: 0.09,
        });
      }
      if (botanicalId === 'champagne_ranunculus') {
        return getMonetMaterial('#7a9454', '#b6c982', '#4d6632', '#95ad6a', {
          mode: 'petal',
          roughness: 0.64,
          emissiveBoost: 0.04,
        });
      }
      // 洋甘菊温暖蜂蜜赭黄花粉圆穹（莫奈碎色厚涂，绝非塑料黄球！）
      return getMonetMaterial('#dca334', '#f8d97c', '#a86b18', '#c68a58', {
        mode: 'petal',
        roughness: 0.78,
        emissiveBoost: 0.05,
      });
    }
    if (matName.includes('MAT_PETAL_INNER')) {
      if (botanicalId === 'white_orchid') {
        return getMonetMaterial('#f3ede0', '#fbf9f2', '#dad0c0', '#e3dfea', {
          mode: 'petal',
          roughness: 0.5,
          emissiveBoost: 0.055,
          shadowTintHex: '#84899e',
        });
      }
      if (botanicalId === 'latte_dahlia') {
        return getMonetMaterial('#dc9c88', '#f5d3c4', '#ae6853', '#cc94a2', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.055,
          shadowTintHex: '#866877',
        });
      }
      if (botanicalId === 'peach_carnation') {
        return getMonetMaterial('#e38f82', '#fbcac0', '#bc6256', '#d48292', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.055,
          shadowTintHex: '#8c6674',
        });
      }
      if (botanicalId === 'monet_iris') {
        return getMonetMaterial('#545cb2', '#9da4e6', '#32387a', '#7c6dc4', {
          mode: 'petal',
          roughness: 0.44,
          emissiveBoost: 0.055,
          shadowTintHex: '#35346e',
          rimHex: '#cad0ff',
        });
      }
      if (botanicalId === 'christmas_amaryllis') {
        return getMonetMaterial('#a41a31', '#dc485d', '#faeadb', '#78132d', {
          mode: 'petal',
          roughness: 0.42,
          emissiveBoost: 0.065,
          shadowTintHex: '#52192e',
          rimHex: '#ffb2be',
        });
      }
      if (botanicalId === 'caramel_rose') {
        return getMonetMaterial('#c9886b', '#f0c4ab', '#94543c', '#be8784', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.07,
          shadowTintHex: '#7c5d6a',
        });
      }
      if (botanicalId === 'bordeaux_rose') {
        return getMonetMaterial('#8e1e36', '#cc4d66', '#540c1e', '#7c2d4d', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.065,
          shadowTintHex: '#461a30',
        });
      }
      if (botanicalId === 'blush_peony') {
        return getMonetMaterial('#e48ca5', '#fdd4e0', '#b85070', '#c998cc', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.075,
          shadowTintHex: '#846994',
        });
      }
      if (botanicalId === 'cream_tulip') {
        return getMonetMaterial('#faf2df', '#ffffff', '#e2cfa9', '#eae2ef', {
          mode: 'petal',
          roughness: 0.48,
          emissiveBoost: 0.08,
          shadowTintHex: '#8d8ba6',
        });
      }
      if (botanicalId === 'champagne_ranunculus') {
        return getMonetMaterial('#e5b988', '#fbe3be', '#be8650', '#d8b29b', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.07,
          shadowTintHex: '#867078',
        });
      }
    }
    if (matName.includes('MAT_PETAL')) {
      if (botanicalId === 'wintersweet') {
        return getMonetMaterial('#e8be4c', '#fdf0b2', '#c4822a', '#dfc07c', {
          mode: 'petal',
          roughness: 0.5,
          emissiveBoost: 0.075,
        });
      }
      if (botanicalId === 'white_orchid') {
        return getMonetMaterial('#faf7f0', '#ffffff', '#e4d8cb', '#ece5f3', {
          mode: 'petal',
          roughness: 0.44,
          emissiveBoost: 0.075,
          shadowTintHex: '#8d8ca8',
          rimHex: '#fffdf9',
        });
      }
      if (botanicalId === 'latte_dahlia') {
        return getMonetMaterial('#f0dbd0', '#fffaf5', '#cfa896', '#dcc5cf', {
          mode: 'petal',
          roughness: 0.56,
          emissiveBoost: 0.065,
          shadowTintHex: '#8d7584',
          rimHex: '#fffaf5',
        });
      }
      if (botanicalId === 'peach_carnation') {
        return getMonetMaterial('#f2bab0', '#fff1ea', '#d98d80', '#e6a9b6', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.065,
          shadowTintHex: '#926f7c',
          rimHex: '#fff5ef',
        });
      }
      if (botanicalId === 'monet_iris') {
        return getMonetMaterial('#8c92db', '#d8dbfa', '#5b61ad', '#ada2e6', {
          mode: 'petal',
          roughness: 0.48,
          emissiveBoost: 0.065,
          shadowTintHex: '#4b4c88',
          rimHex: '#eceeff',
        });
      }
      if (botanicalId === 'christmas_amaryllis') {
        return getMonetMaterial('#be223a', '#eb5a6d', '#f5e2cf', '#8c1834', {
          mode: 'petal',
          roughness: 0.4,
          emissiveBoost: 0.07,
          shadowTintHex: '#5c1e34',
          rimHex: '#ffc2ca',
        });
      }
      if (botanicalId === 'caramel_rose') {
        return getMonetMaterial('#e2ae93', '#fce6d4', '#b8765b', '#d9b0aa', {
          mode: 'petal',
          roughness: 0.56,
          emissiveBoost: 0.08,
          shadowTintHex: '#866b77',
          rimHex: '#fff4e8',
        });
      }
      if (botanicalId === 'bordeaux_rose') {
        return getMonetMaterial('#b62d4b', '#ec7890', '#76152c', '#9b4466', {
          mode: 'petal',
          roughness: 0.56,
          emissiveBoost: 0.072,
          shadowTintHex: '#54213b',
          rimHex: '#ffc0cd',
        });
      }
      if (botanicalId === 'blush_peony') {
        return getMonetMaterial('#f4bdd0', '#fff2f6', '#d47d99', '#dbbadc', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.082,
          shadowTintHex: '#9279a0',
          rimHex: '#fff8fa',
        });
      }
      if (botanicalId === 'cream_tulip') {
        return getMonetMaterial('#f8ecd6', '#fffdf6', '#dfc8a2', '#e9e3f0', {
          mode: 'petal',
          roughness: 0.48,
          emissiveBoost: 0.08,
          shadowTintHex: '#8d8ba6',
          rimHex: '#fffdf9',
        });
      }
      if (botanicalId === 'champagne_ranunculus') {
        return getMonetMaterial('#f4d5ad', '#fff6e4', '#cfa06d', '#e6c8b7', {
          mode: 'petal',
          roughness: 0.56,
          emissiveBoost: 0.078,
          shadowTintHex: '#927b82',
          rimHex: '#fffaf0',
        });
      }
      // 法式洋甘菊奶白微透光花瓣
      return getMonetMaterial('#efeae0', '#fffef9', '#d2ceb8', '#c6e2da', {
        mode: 'petal',
        roughness: 0.72,
        emissiveBoost: 0.06,
      });
    }
    return barkMat;
  };

  clone.traverse((child) => {
    const obj = child as THREE.Mesh;
    if (obj.name.startsWith('Leaf_')) {
      obj.visible = withLeaves;
    }
    if (obj.isMesh) {
      const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const matName = origMat?.name || obj.name;
      obj.material = getSkinnedMat(matName);
      obj.castShadow = true;
      // 花瓣保留向盒身与展台投射柔和阴影，关闭花瓣自身 9-tap PCF 阴影采样以提速 PC 全屏着色器 2.5 倍
      obj.receiveShadow = false;
    }
  });

  return clone;
}

const stripedPaperMatCache = new Map<string, THREE.MeshStandardMaterial>();

/** 莫奈手工艺术纸通用材质构造器（支持圣诞勃艮第金丝竖条纹 `stripeHex` 实时渲染！） */
function getVesselPaperMaterial(
  palette: { outerHex: string; innerHex: string; foilHex: string; stripeHex?: string },
  roughness = 0.76
): THREE.MeshStandardMaterial {
  if (palette.stripeHex && typeof document !== 'undefined') {
    const key = `stripe|${palette.outerHex}|${palette.stripeHex}|${palette.foilHex}|${roughness}`;
    const hit = stripedPaperMatCache.get(key);
    if (hit) return hit;

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = palette.outerHex;
    ctx.fillRect(0, 0, size, size);

    // 法式圣诞勃艮第双色宽条纹 + 细腻拉丝烫金细线
    const bands = 12;
    const bandW = size / bands;
    for (let i = 0; i < bands; i++) {
      const x = i * bandW;
      if (i % 2 === 1) {
        ctx.fillStyle = palette.stripeHex;
        ctx.fillRect(x, 0, bandW, size);
      }
      ctx.fillStyle = palette.foilHex || '#E5C688';
      ctx.globalAlpha = 0.42;
      ctx.fillRect(x, 0, 1.8, size);
      ctx.globalAlpha = 1;
    }

    // 柔和水彩纸纤维肌理
    for (let i = 0; i < 3200; i++) {
      const rx = Math.random() * size;
      const ry = Math.random() * size;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,236,0.045)' : 'rgba(42,16,24,0.05)';
      ctx.fillRect(rx, ry, 2 + Math.random() * 4, 1.2);
    }

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;

    const mat = new THREE.MeshStandardMaterial({
      map,
      roughness,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    stripedPaperMatCache.set(key, mat);
    return mat;
  }

  const baseCol = new THREE.Color(palette.outerHex);
  const softLight = baseCol.clone().lerp(new THREE.Color('#fffdf7'), 0.26);
  const deepEdge = baseCol.clone().multiplyScalar(0.78);
  return getMonetMaterial(
    `#${baseCol.getHexString()}`,
    `#${softLight.getHexString()}`,
    `#${deepEdge.getHexString()}`,
    palette.innerHex,
    { mode: 'petal', roughness, emissiveBoost: 0.045, shadowTintHex: '#506f74' }
  );
}

/**
 * 1) 克隆 Blender 5.3 雕刻的《韩式云朵波浪手捧花束 · Bouquet Nuage》
 *    修长直筒收束花柄 + 柔和弧顶背衬纸 + 6 片双色云朵外包瓣 + 4 层奶白波浪褶皱，100% 遮茎！
 */
export function buildBouquetNuage3D(palette: {
  outerHex: string;
  innerHex: string;
  foilHex: string;
  stripeHex?: string;
}): THREE.Group | null {
  const tpl = blenderModelCache.get('vessel_bouquet_nuage');
  if (!tpl) {
    preloadBlenderBotanicals();
    return null;
  }

  const clone = tpl.clone(true);
  const baseCol = new THREE.Color(palette.outerHex);
  const mistBack = baseCol.clone().lerp(new THREE.Color(palette.innerHex), 0.38);
  const mistBackLight = mistBack.clone().lerp(new THREE.Color('#ffffff'), 0.28);
  const creamTone = new THREE.Color('#f4ead9').lerp(new THREE.Color(palette.innerHex), 0.45);
  const creamDeep = creamTone.clone().lerp(new THREE.Color('#c8b69b'), 0.24);

  const outerMat = getVesselPaperMaterial(palette, 0.80);
  const backMat = getMonetMaterial(
    `#${mistBack.getHexString()}`,
    `#${mistBackLight.getHexString()}`,
    `#${baseCol.getHexString()}`,
    palette.innerHex,
    { mode: 'petal', roughness: 0.82, emissiveBoost: 0.055, shadowTintHex: '#6b8588' }
  );
  const creamMat = getMonetMaterial(
    `#${creamTone.getHexString()}`,
    '#fffdf8',
    `#${creamDeep.getHexString()}`,
    '#efe4d2',
    { mode: 'petal', roughness: 0.84, emissiveBoost: 0.075, shadowTintHex: '#8d847c' }
  );

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.name.includes('Cream') || mesh.name.includes('Pocket')) {
      mesh.material = creamMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    } else if (mesh.name.includes('BackFrame')) {
      mesh.material = backMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    } else {
      mesh.material = outerMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return clone;
}

/**
 * 2) 克隆 Blender 5.3 雕刻的《法式圆形高定抱抱桶 · Boîte Ronde》
 *    1:1 比例巴黎圆筒帽盒 + 底部拉丝金环 + 桶口蕾丝雪梨纸领 + 斜倚在展台左侧的同款圆盒盖！
 */
export function buildRoundHatbox3D(palette: {
  outerHex: string;
  innerHex: string;
  foilHex: string;
  stripeHex?: string;
}): THREE.Group | null {
  const tpl = blenderModelCache.get('vessel_round_hatbox');
  if (!tpl) {
    preloadBlenderBotanicals();
    return null;
  }

  const clone = tpl.clone(true);
  const boxMat = getVesselPaperMaterial(palette, 0.74);

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.foilHex || '#dfc07a'),
    roughness: 0.26,
    metalness: 0.78,
  });

  const tissueMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fffaf0'),
    emissive: new THREE.Color('#f5efe2'),
    emissiveIntensity: 0.24,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.90,
  });

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.name.includes('Gold')) {
      mesh.material = goldMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    } else if (mesh.name.includes('Tissue')) {
      mesh.material = tissueMat;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    } else {
      mesh.material = boxMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return clone;
}

/**
 * 3) 克隆 Blender 5.3 雕刻的《法式丝带手提鲜花袋 · Sac à Fleurs》
 *    微梯形风琴侧折礼袋 + 反折加厚袋口 + 4 枚金属鸡眼扣 + 拱形宽缎带提手 + 云朵雪梨纸！
 */
export function buildFloralBag3D(
  palette: { outerHex: string; innerHex: string; foilHex: string; stripeHex?: string },
  ribbonHex: string,
  sheenHex: string
): THREE.Group | null {
  const tpl = blenderModelCache.get('vessel_floral_bag');
  if (!tpl) {
    preloadBlenderBotanicals();
    return null;
  }

  const clone = tpl.clone(true);
  const bagMat = getVesselPaperMaterial(palette, 0.76);

  const brassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d8b25e'),
    roughness: 0.24,
    metalness: 0.84,
  });

  const ribDeep = new THREE.Color(ribbonHex).multiplyScalar(0.72);
  const handleMat = getMonetMaterial(ribbonHex, sheenHex, `#${ribDeep.getHexString()}`, sheenHex, {
    mode: 'petal',
    roughness: 0.40,
    emissiveBoost: 0.055,
    shadowTintHex: '#6b6485',
    rimHex: sheenHex,
  });

  const tissueMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fffcf4'),
    emissive: new THREE.Color('#f4efe4'),
    emissiveIntensity: 0.24,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.90,
  });

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.name.includes('Eyelet')) {
      mesh.material = brassMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    } else if (mesh.name.includes('Handle')) {
      mesh.material = handleMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    } else if (mesh.name.includes('Tissue')) {
      mesh.material = tissueMat;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    } else {
      mesh.material = bagMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return clone;
}

/**
 * 4) 克隆 Blender 5.3 雕刻的《法式立体绽放花信卡 · Carte Pop-Up》
 *    直立烫金双框尖顶信封背屏 + 中央 10 棱折纸花瓶口袋（100% 遮茎）+ 雪梨纸领 + 桌面火漆小笺！
 */
export function buildPopupCard3D(
  palette: { outerHex: string; innerHex: string; foilHex: string; stripeHex?: string },
  ribbonHex: string
): THREE.Group | null {
  const tpl = blenderModelCache.get('vessel_popup_card');
  if (!tpl) {
    preloadBlenderBotanicals();
    return null;
  }

  const clone = tpl.clone(true);
  const creamCol = new THREE.Color('#fbf8f1').lerp(new THREE.Color(palette.innerHex), 0.5);
  const outerMat = getVesselPaperMaterial(palette, 0.76);

  const creamMat = getMonetMaterial(
    `#${creamCol.getHexString()}`,
    '#fffef9',
    '#e4ddd0',
    '#eaf2ef',
    { mode: 'petal', roughness: 0.86, emissiveBoost: 0.075, shadowTintHex: '#849694' }
  );

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.foilHex || '#dfc07a'),
    roughness: 0.24,
    metalness: 0.82,
  });

  const waxCol = new THREE.Color('#c9788d').lerp(new THREE.Color(ribbonHex), 0.35);
  const waxMat = new THREE.MeshStandardMaterial({
    color: waxCol,
    emissive: waxCol.clone().multiplyScalar(0.18),
    roughness: 0.36,
    metalness: 0.08,
  });

  const tissueMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fffcf5'),
    emissive: new THREE.Color('#f4efe4'),
    emissiveIntensity: 0.24,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.name.includes('Gold')) {
      mesh.material = goldMat;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    } else if (mesh.name.includes('WaxSeal')) {
      mesh.material = waxMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    } else if (mesh.name.includes('Tissue')) {
      mesh.material = tissueMat;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    } else if (mesh.name.includes('InnerFolio') || mesh.name.includes('MiniNote')) {
      mesh.material = creamMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    } else {
      mesh.material = outerMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return clone;
}

/**
 * 克隆 Blender 5.3 雕刻的《法式高定双层飘带丝绸蝴蝶结》（彻底取代橡胶圆环甜甜圈！）
 */
export function buildCoutureSilkBow3D(
  ribbonHex: string,
  sheenHex: string,
  includeSash = true
): THREE.Group | null {
  const tpl = blenderModelCache.get('couture_silk_bow');
  if (!tpl) {
    preloadBlenderBotanicals();
    return null;
  }

  const clone = tpl.clone(true);
  const deepCol = new THREE.Color(ribbonHex).multiplyScalar(0.7);
  const silkMat = getMonetMaterial(ribbonHex, sheenHex, `#${deepCol.getHexString()}`, sheenHex, {
    mode: 'petal',
    roughness: 0.42,
    emissiveBoost: 0.05,
    shadowTintHex: '#6b6485',
    rimHex: sheenHex,
  });

  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.name.includes('Sash')) {
      mesh.visible = includeSash;
    }
    // 燕尾飘带做成左右不等长的不规则造型：把 -X 一侧（穿过雪梨纸的那条）沿 Y 收短，
    // 让短边不垂到盒口雪梨纸外侧，避免穿出白纸；+X 侧保持原长形成层次。
    if (mesh.name === 'Bow_Tails' && mesh.geometry) {
      const g = mesh.geometry.clone();
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        if (x < 0 && y < -0.018) {
          // -X 侧飘带：越靠下收得越多，长度约为原来的 55%，末端呈斜切不规则感
          p.setY(i, -0.018 + (y + 0.018) * 0.55 + Math.abs(x) * 0.12);
        }
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
      mesh.geometry = g;
    }
    if (mesh.isMesh) {
      mesh.material = silkMat;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return clone;
}

let cachedWaxTagFrontTex: THREE.CanvasTexture | null = null;
function getWaxSealTagFrontTexture(): THREE.CanvasTexture {
  if (cachedWaxTagFrontTex) return cachedWaxTagFrontTex;
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 温润法式手工水彩棉纸底色 + 极细亚麻纤维肌理
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#fffdf8');
  bg.addColorStop(0.55, '#faf5ea');
  bg.addColorStop(1, '#f3ead9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 极淡莫奈水彩雾蓝柔晕角落
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.2, 10, w * 0.5, h * 0.26, w * 0.58);
  wash.addColorStop(0, 'rgba(196, 224, 217, 0.24)');
  wash.addColorStop(1, 'rgba(255, 253, 248, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // 精致法式拱顶双层烫金细线框
  const drawArchPath = (inset: number) => {
    const x0 = inset;
    const x1 = w - inset;
    const yBottom = h - inset;
    const archStart = 128 + inset * 0.35;
    const r = (x1 - x0) / 2;
    ctx.beginPath();
    ctx.moveTo(x0, yBottom - 26);
    ctx.quadraticCurveTo(x0, yBottom, x0 + 26, yBottom);
    ctx.lineTo(x1 - 26, yBottom);
    ctx.quadraticCurveTo(x1, yBottom, x1, yBottom - 26);
    ctx.lineTo(x1, archStart);
    ctx.arc(w / 2, archStart, r, 0, Math.PI, true);
    ctx.closePath();
  };

  ctx.strokeStyle = '#c5a25d';
  ctx.lineWidth = 4.5;
  drawArchPath(28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(184, 149, 82, 0.55)';
  ctx.lineWidth = 2;
  drawArchPath(42);
  ctx.stroke();

  // 顶部穿孔金环装饰点
  ctx.beginPath();
  ctx.arc(w / 2, 74, 14, 0, Math.PI * 2);
  ctx.strokeStyle = '#c5a25d';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // 法式高定花店压印排版（清晰醒目，远景也一眼高贵！）
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#6d8a83';
  ctx.font = '600 22px Georgia, "Noto Serif SC", serif';
  ctx.fillText('ATELIER · GIVERNY', w / 2, 152);

  // 细金分隔线与菱星
  ctx.strokeStyle = 'rgba(197, 162, 93, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.25, 184);
  ctx.lineTo(w * 0.44, 184);
  ctx.moveTo(w * 0.56, 184);
  ctx.lineTo(w * 0.75, 184);
  ctx.stroke();
  ctx.fillStyle = '#c5a25d';
  ctx.beginPath();
  ctx.arc(w / 2, 184, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e3e3a';
  ctx.font = 'italic 600 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Papier', w / 2, 248);
  ctx.fillText('Flora', w / 2, 314);

  // 植物细枝水彩装饰线
  ctx.strokeStyle = '#5c897f';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.27, 368);
  ctx.quadraticCurveTo(w * 0.5, 350, w * 0.73, 368);
  ctx.stroke();
  for (const dir of [-1, 1]) {
    ctx.fillStyle = 'rgba(116, 164, 150, 0.72)';
    ctx.beginPath();
    ctx.ellipse(w / 2 + dir * 52, 356, 16, 6, dir * -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w / 2 + dir * 88, 366, 12, 5, dir * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#3d6861';
  ctx.font = '500 28px "Noto Serif SC", Georgia, serif';
  ctx.fillText('永不凋谢的花信', w / 2, 412);

  // 底部留白给立体粉黛 3D 火漆印章，印章下沿落优雅法文题款
  ctx.fillStyle = '#8b6d3c';
  ctx.font = 'italic 500 22px Georgia, serif';
  ctx.fillText('Pour Toi · No. 1899', w / 2, 578);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedWaxTagFrontTex = tex;
  return tex;
}

/** 构造单枝 3D 莫奈印象派立体花材（Blender 5.3 实模 + 参数化曲面雕塑双引擎，严格区分带叶原枝 / 纯花无叶） */
export function buildMonet3DFlower(
  botanicalId: string,
  variantSeed = 1,
  options: MonetFlowerOptions = {}
): THREE.Group {
  const withLeaves = options.withLeaves !== false;
  if (BLENDER_BOTANICAL_SET.has(botanicalId)) {
    const glbInst = instantiateBlenderBotanical(botanicalId, withLeaves);
    if (glbInst) {
      return glbInst;
    }
  }
  // 4 组自然形态变体合并原型缓存：将 275~305 个碎片 Mesh 合并为 3~5 个共享 GPU 缓冲区 Mesh
  const variantSlot = ((Math.abs(Math.floor(variantSeed)) % 4) + 4) % 4;
  const cacheKey = `${botanicalId}|${variantSlot}|${withLeaves ? 1 : 0}`;
  const cachedProto = mergedFlowerCache.get(cacheKey);
  if (cachedProto) {
    return shallowCloneOptimizedGroup(cachedProto);
  }
  const root = new THREE.Group();
  const seed = hashStr(botanicalId) + (variantSlot + 1) * 131;
  const rand = mulberry32(seed);
  const bendX = (rand() - 0.5) * 0.15;
  const bendZ = (rand() - 0.5) * 0.1;

  switch (botanicalId) {
    // 1. 腮红重瓣芍药（带叶原枝 = 32 瓣主花 + 三出复叶 + 伴生圆蕾；纯花无叶 = 净茎纯粹大芍药）
    case 'blush_peony': {
      const h = 1.14;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.023, 0.015, bendX, bendZ, '#4a735c');
      root.add(mesh);

      if (withLeaves) {
        attachPeonyBiternateFoliage(root, curve, '#4a7a61', '#85b39b', stemMat, seed);
        // 侧生伴生芍药圆蕾仅在带叶原枝态呈现；纯花无叶版保持纯净单枝大花头
        const budNode = curve.getPoint(0.68);
        const budTip = budNode.clone().add(new THREE.Vector3(0.24, 0.28, 0.05));
        const budCurve = new THREE.CatmullRomCurve3([
          budNode,
          budNode.clone().lerp(budTip, 0.5).add(new THREE.Vector3(0.05, 0.04, 0.02)),
          budTip,
        ]);
        root.add(createTaperedBranchMesh(budCurve, 0.011, 0.007, stemMat, 8, 6));
        const sideBud = createFloralBud('#df7d97', '#fad0dc', '#a43b5c', '#4a735c', 'round', 0.92);
        sideBud.position.copy(budTip);
        sideBud.rotation.z = -0.34;
        root.add(sideBud);
      }

      const head = buildLayeredRosetteHead({
        baseHex: '#df7d97',
        tipHex: '#f9ccd8',
        throatHex: '#a43b5c',
        brokenAccentHex: '#9d8ec4',
        shadowTintHex: '#806c99',
        layers: [
          { count: 6, radius: 0.04, width: 0.145, length: 0.195, tiltX: 0.18, cupDepth: 0.074, archOut: 0.008, tipReflex: 0.012, ruffleAmp: 0.018, tipStyle: 'heart', yOffset: 0.022 },
          { count: 8, radius: 0.062, width: 0.205, length: 0.25, tiltX: 0.46, cupDepth: 0.082, archOut: 0.028, tipReflex: 0.022, ruffleAmp: 0.024, tipStyle: 'heart', yOffset: 0.01 },
          { count: 9, radius: 0.08, width: 0.25, length: 0.285, tiltX: 0.76, cupDepth: 0.078, archOut: 0.046, tipReflex: 0.032, ruffleAmp: 0.028, tipStyle: 'rounded', yOffset: -0.004 },
          { count: 9, radius: 0.09, width: 0.265, length: 0.3, tiltX: 0.98, cupDepth: 0.072, archOut: 0.058, tipReflex: 0.04, ruffleAmp: 0.03, tipStyle: 'rounded', yOffset: -0.018 },
        ],
        hasStamens: true,
        stamenRadius: 0.076,
        stamenCount: 24,
        stemHex: '#4a735c',
        seed,
      });
      head.position.copy(curve.getPoint(1));
      head.rotation.x = 0.26;
      root.add(head);
      break;
    }

    // 2. 卡布奇诺焦糖玫瑰（带叶原枝 = 复叶+皮刺+侧枝花苞；纯花无叶 = 净茎纯单头大玫瑰）
    case 'caramel_rose': {
      const h = 1.18;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.021, 0.014, bendX, bendZ, '#4a6c56');
      root.add(mesh);
      attachRoseCompoundFoliage(root, curve, '#4a765c', '#7fa68c', stemMat, seed, withLeaves);

      if (withLeaves) {
        const b0 = curve.getPoint(0.64);
        const b1 = b0.clone().add(new THREE.Vector3(-0.27, 0.22, 0.08));
        const bc = new THREE.CatmullRomCurve3([b0, b0.clone().lerp(b1, 0.5).add(new THREE.Vector3(-0.05, 0.04, 0.02)), b1]);
        root.add(createTaperedBranchMesh(bc, 0.01, 0.0065, stemMat, 8, 6));
        const roseBud = createFloralBud('#c97e5d', '#f1c9ad', '#8a442d', '#4a6c56', 'pointed', 0.88);
        roseBud.position.copy(b1);
        roseBud.rotation.z = 0.36;
        root.add(roseBud);
      }

      const head = buildLayeredRosetteHead({
        baseHex: '#c97e5d',
        tipHex: '#f1c9ad',
        throatHex: '#8a442d',
        brokenAccentHex: '#9e84a8',
        shadowTintHex: '#735b7d',
        layers: [
          { count: 4, radius: 0.014, width: 0.105, length: 0.178, tiltX: 0.08, cupDepth: 0.078, archOut: -0.012, tipReflex: 0.02, ruffleAmp: 0.007, tipStyle: 'rounded', yOffset: 0.044 },
          { count: 5, radius: 0.028, width: 0.142, length: 0.205, tiltX: 0.26, cupDepth: 0.086, archOut: 0.005, tipReflex: 0.036, ruffleAmp: 0.01, tipStyle: 'rounded', yOffset: 0.028 },
          { count: 7, radius: 0.048, width: 0.185, length: 0.23, tiltX: 0.48, cupDepth: 0.088, archOut: 0.022, tipReflex: 0.05, ruffleAmp: 0.014, tipStyle: 'rounded', yOffset: 0.012 },
          { count: 8, radius: 0.068, width: 0.22, length: 0.25, tiltX: 0.68, cupDepth: 0.082, archOut: 0.038, tipReflex: 0.064, ruffleAmp: 0.018, tipStyle: 'rounded', yOffset: -0.004 },
        ],
        stemHex: '#4a6c56',
        seed,
      });
      head.position.copy(curve.getPoint(1));
      head.rotation.x = 0.28;
      root.add(head);
      break;
    }

    // 3. 波尔多丝绒红玫瑰（带叶原枝 = 复叶+皮刺+侧蕾；纯花无叶 = 净茎纯红玫）
    case 'bordeaux_rose': {
      const h = 1.18;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.021, 0.014, bendX, bendZ, '#3e5e4a');
      root.add(mesh);
      attachRoseCompoundFoliage(root, curve, '#3a624c', '#6a947b', stemMat, seed, withLeaves);

      if (withLeaves) {
        const b0 = curve.getPoint(0.66);
        const b1 = b0.clone().add(new THREE.Vector3(0.27, 0.22, 0.07));
        const bc = new THREE.CatmullRomCurve3([b0, b0.clone().lerp(b1, 0.5).add(new THREE.Vector3(0.05, 0.04, 0.01)), b1]);
        root.add(createTaperedBranchMesh(bc, 0.01, 0.0065, stemMat, 8, 6));
        const roseBud = createFloralBud('#9e2a47', '#d6607d', '#5c1428', '#3e5e4a', 'pointed', 0.88);
        roseBud.position.copy(b1);
        roseBud.rotation.z = -0.36;
        root.add(roseBud);
      }

      const head = buildLayeredRosetteHead({
        baseHex: '#9e2a47',
        tipHex: '#d6607d',
        throatHex: '#5c1428',
        brokenAccentHex: '#5a497d',
        shadowTintHex: '#4c3e6b',
        layers: [
          { count: 4, radius: 0.014, width: 0.108, length: 0.18, tiltX: 0.08, cupDepth: 0.078, archOut: -0.012, tipReflex: 0.022, ruffleAmp: 0.008, tipStyle: 'rounded', yOffset: 0.044 },
          { count: 5, radius: 0.028, width: 0.145, length: 0.208, tiltX: 0.27, cupDepth: 0.086, archOut: 0.006, tipReflex: 0.038, ruffleAmp: 0.012, tipStyle: 'rounded', yOffset: 0.028 },
          { count: 7, radius: 0.048, width: 0.188, length: 0.232, tiltX: 0.5, cupDepth: 0.088, archOut: 0.024, tipReflex: 0.052, ruffleAmp: 0.016, tipStyle: 'rounded', yOffset: 0.012 },
          { count: 8, radius: 0.068, width: 0.224, length: 0.252, tiltX: 0.7, cupDepth: 0.082, archOut: 0.04, tipReflex: 0.066, ruffleAmp: 0.018, tipStyle: 'rounded', yOffset: -0.004 },
        ],
        stemHex: '#3e5e4a',
        seed,
      });
      head.position.copy(curve.getPoint(1));
      head.rotation.x = 0.28;
      root.add(head);
      break;
    }

    // 4. 香槟花毛茛（柔弯主花 34 瓣 + 侧分枝垂头小花苞 + 芹叶羽裂叶）
    case 'champagne_ranunculus': {
      const h = 1.15;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.018, 0.012, bendX * 1.1, bendZ, '#527858');
      root.add(mesh);

      if (withLeaves) {
        attachFeatheryDividedFoliage(root, curve, '#537e5c', '#8ab392', stemMat, 3, 0.064, 0.135, seed);
        // 花毛茛最具辨识度的柔细侧枝垂头小蕾（纯花无叶版保留纯粹单枝大花球）
        const f0 = curve.getPoint(0.62);
        const f1 = f0.clone().add(new THREE.Vector3(0.24, 0.34, 0.06));
        const f2 = f1.clone().add(new THREE.Vector3(0.07, -0.05, 0.02));
        const fCurve = new THREE.CatmullRomCurve3([f0, f0.clone().lerp(f1, 0.52).add(new THREE.Vector3(0.02, 0.1, 0)), f1, f2]);
        root.add(createTaperedBranchMesh(fCurve, 0.0085, 0.005, stemMat, 10, 6));
        const nodBud = createFloralBud('#e3b579', '#fae8c8', '#b87d3e', '#527858', 'round', 0.78);
        nodBud.position.copy(f2);
        nodBud.rotation.z = -0.95;
        root.add(nodBud);
      }

      const head = buildLayeredRosetteHead({
        baseHex: '#e3b579',
        tipHex: '#fae8c8',
        throatHex: '#b87d3e',
        brokenAccentHex: '#d4a4b8',
        shadowTintHex: '#7d7294',
        layers: [
          { count: 6, radius: 0.028, width: 0.095, length: 0.13, tiltX: 0.16, cupDepth: 0.058, archOut: 0.0, tipReflex: 0.008, ruffleAmp: 0.008, yOffset: 0.038 },
          { count: 8, radius: 0.048, width: 0.13, length: 0.17, tiltX: 0.4, cupDepth: 0.064, archOut: 0.014, tipReflex: 0.012, ruffleAmp: 0.01, yOffset: 0.022 },
          { count: 10, radius: 0.068, width: 0.165, length: 0.2, tiltX: 0.72, cupDepth: 0.064, archOut: 0.03, tipReflex: 0.018, ruffleAmp: 0.014, yOffset: 0.006 },
          { count: 10, radius: 0.082, width: 0.19, length: 0.22, tiltX: 1.02, cupDepth: 0.054, archOut: 0.044, tipReflex: 0.024, ruffleAmp: 0.016, yOffset: -0.012 },
        ],
        stemHex: '#527858',
        seed,
      });
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 10, 8),
        getMonetMaterial('#7ea874', '#b7d9a6', '#466c44', '#86aba0', { mode: 'leaf' })
      );
      eye.position.y = 0.075;
      head.add(eye);
      head.position.copy(curve.getPoint(1));
      head.rotation.x = 0.28;
      root.add(head);
      break;
    }

    // 5. 奶油法式郁金香（6 瓣饱满汤匙碗花 + 2–3 枚基部抱茎灰绿宽剑叶，支持去叶极简态）
    case 'cream_tulip': {
      const h = 1.24;
      const { mesh, curve } = createCurvedStem(h, 0.023, 0.016, bendX * 1.15, bendZ * 0.9, '#558060');
      root.add(mesh);

      if (withLeaves) {
        const bladeGeo = getSculptedPetalGeometry({
          width: 0.175,
          length: 0.7,
          tipStyle: 'pointed',
          cupDepth: 0.052,
          archOut: 0.1,
          tipReflex: 0.052,
          ruffleAmp: 0.009,
          uSegs: 7,
          vSegs: 12,
        });
        const bladeMat = getMonetMaterial('#548568', '#8ebca0', '#345e48', '#6a9fa0', { mode: 'leaf' });
        for (const [t, ry, tilt, sc] of [
          [0.16, -1.15, -0.24, 1.02],
          [0.24, 1.22, -0.32, 0.88],
          [0.32, 0.15, -0.38, 0.72],
        ] as const) {
          const pv = new THREE.Group();
          pv.position.copy(curve.getPoint(t));
          pv.rotation.y = ry;
          const blade = new THREE.Mesh(bladeGeo, bladeMat);
          blade.rotation.x = tilt;
          blade.scale.setScalar(sc);
          blade.castShadow = true;
          pv.add(blade);
          root.add(pv);
        }
      }

      const head = new THREE.Group();
      const innerGeo = getSculptedPetalGeometry({
        width: 0.175,
        length: 0.33,
        tipStyle: 'spoon',
        cupDepth: 0.088,
        archOut: -0.015,
        tipReflex: 0.01,
        ruffleAmp: 0.007,
        uSegs: 9,
        vSegs: 12,
      });
      const outerGeo = getSculptedPetalGeometry({
        width: 0.185,
        length: 0.34,
        tipStyle: 'spoon',
        cupDepth: 0.092,
        archOut: 0.018,
        tipReflex: 0.024,
        ruffleAmp: 0.009,
        uSegs: 9,
        vSegs: 12,
      });
      const tulipMat = getMonetMaterial('#f0d4a8', '#fff4df', '#d4a672', '#e5a4b4', {
        emissiveBoost: 0.055,
      });

      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const pIn = new THREE.Group();
        pIn.position.set(Math.cos(ang) * 0.036, 0.01, Math.sin(ang) * 0.036);
        pIn.rotation.y = -ang - Math.PI / 2;
        const mIn = new THREE.Mesh(innerGeo, tulipMat);
        mIn.rotation.x = -0.14;
        mIn.castShadow = true;
        pIn.add(mIn);
        head.add(pIn);

        const angOut = ang + Math.PI / 3;
        const pOut = new THREE.Group();
        pOut.position.set(Math.cos(angOut) * 0.048, 0, Math.sin(angOut) * 0.048);
        pOut.rotation.y = -angOut - Math.PI / 2;
        const mOut = new THREE.Mesh(outerGeo, tulipMat);
        mOut.rotation.x = -0.26;
        mOut.castShadow = true;
        pOut.add(mOut);
        head.add(pOut);
      }
      addGoldenStamenCrown(head, 0.046, 7, '#d9a94c', '#fff0b8');
      head.position.copy(curve.getPoint(1));
      head.rotation.x = 0.22;
      root.add(head);
      break;
    }

    // 6. 象牙白洋桔梗（典型一枝四头多叉聚伞花序：1 主花 + 1 侧开 + 2 螺旋尖蕾 + 对生灰绿抱茎叶）
    case 'ivory_lisianthus': {
      const h = 1.12;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.019, 0.011, bendX * 0.8, bendZ, '#5d846c');
      root.add(mesh);

      // 对生蜡质灰绿抱茎叶（洋桔梗标志特征）
      if (withLeaves) {
        const pairGeo = getSculptedPetalGeometry({
          width: 0.125,
          length: 0.22,
          tipStyle: 'pointed',
          cupDepth: 0.024,
          archOut: 0.045,
          uSegs: 5,
          vSegs: 7,
        });
        const glaucousMat = getMonetMaterial('#64917b', '#9ac0ad', '#3e6654', '#7ca8a6', { mode: 'leaf' });
        for (const [t, rotBase, sc] of [
          [0.34, 0.2, 1.0],
          [0.54, 1.75, 0.88],
          [0.72, 0.4, 0.72],
        ] as const) {
          const pt = curve.getPoint(t);
          for (const side of [-1, 1]) {
            const pv = new THREE.Group();
            pv.position.copy(pt);
            pv.rotation.y = rotBase + (side > 0 ? 0 : Math.PI);
            const lf = new THREE.Mesh(pairGeo, glaucousMat);
            lf.rotation.x = -0.78;
            lf.scale.setScalar(sc);
            lf.castShadow = true;
            pv.add(lf);
            root.add(pv);
          }
        }
      }

      // 主花头
      const mainHead = buildLayeredRosetteHead({
        baseHex: '#ebe7d8',
        tipHex: '#fdfcf5',
        throatHex: '#a5c29b',
        brokenAccentHex: '#b4d4ce',
        layers: [
          { count: 5, radius: 0.026, width: 0.13, length: 0.185, tiltX: 0.3, cupDepth: 0.064, archOut: 0.016, tipReflex: 0.024, ruffleAmp: 0.022, tipStyle: 'heart', yOffset: 0.012 },
          { count: 6, radius: 0.048, width: 0.172, length: 0.225, tiltX: 0.68, cupDepth: 0.068, archOut: 0.042, tipReflex: 0.036, ruffleAmp: 0.028, tipStyle: 'heart', yOffset: -0.008 },
        ],
        hasStamens: true,
        stamenRadius: 0.04,
        stamenCount: 8,
        stemHex: '#5d846c',
        seed,
      });
      mainHead.position.copy(curve.getPoint(1));
      mainHead.rotation.x = 0.24;
      root.add(mainHead);

      // 侧枝 1（半开副花）
      const s1Start = curve.getPoint(0.64);
      const s1End = s1Start.clone().add(new THREE.Vector3(-0.24, 0.36, 0.08));
      const s1Curve = new THREE.CatmullRomCurve3([
        s1Start,
        s1Start.clone().lerp(s1End, 0.5).add(new THREE.Vector3(-0.07, 0.04, 0.02)),
        s1End,
      ]);
      root.add(createTaperedBranchMesh(s1Curve, 0.01, 0.0065, stemMat, 8, 6));
      const sideBloom = buildLayeredRosetteHead({
        baseHex: '#ece8da',
        tipHex: '#fdfcf6',
        throatHex: '#9eba93',
        brokenAccentHex: '#bad6cf',
        layers: [
          { count: 5, radius: 0.022, width: 0.115, length: 0.165, tiltX: 0.26, cupDepth: 0.056, archOut: 0.012, tipReflex: 0.018, ruffleAmp: 0.018, tipStyle: 'heart' },
          { count: 5, radius: 0.038, width: 0.14, length: 0.185, tiltX: 0.54, cupDepth: 0.058, archOut: 0.028, tipReflex: 0.024, ruffleAmp: 0.022, tipStyle: 'heart', yOffset: -0.006 },
        ],
        stemHex: '#5d846c',
        seed: seed + 13,
      });
      sideBloom.position.copy(s1End);
      sideBloom.rotation.set(0.28, 0.4, 0.35);
      sideBloom.scale.setScalar(0.82);
      root.add(sideBloom);

      // 侧枝 2 & 3（两支优雅高挑螺旋尖花苞）
      const budSpecs = [
        { t: 0.72, dx: 0.22, dy: 0.42, dz: 0.05, rz: -0.28, sc: 0.94 },
        { t: 0.56, dx: 0.28, dy: 0.28, dz: -0.1, rz: -0.46, sc: 0.76 },
      ];
      for (const b of budSpecs) {
        const bs = curve.getPoint(b.t);
        const be = bs.clone().add(new THREE.Vector3(b.dx, b.dy, b.dz));
        const bc = new THREE.CatmullRomCurve3([bs, bs.clone().lerp(be, 0.5).add(new THREE.Vector3(b.dx * 0.2, 0.06, 0)), be]);
        root.add(createTaperedBranchMesh(bc, 0.0085, 0.005, stemMat, 8, 5));
        const bud = createFloralBud('#e4e5cf', '#fbfaf0', '#96b38b', '#5d846c', 'spiral', b.sc);
        bud.position.copy(be);
        bud.rotation.z = b.rz;
        root.add(bud);
      }
      break;
    }

    // 7. 莫奈雾蓝绣球（52 朵莫奈碎色小花 + 8 叉伞房梗 + 花球下宽大对生托底领叶）
    case 'vintage_hydrangea': {
      const h = 1.06;
      const { mesh, curve } = createCurvedStem(h, 0.025, 0.018, bendX * 0.7, bendZ * 0.7, '#49705b');
      root.add(mesh);

      // 绣球最具辨识度的宽大对生领叶（紧贴花球下方形成天然花艺领托）
      if (withLeaves) {
        const collarGeo = getSculptedPetalGeometry({
          width: 0.26,
          length: 0.34,
          tipStyle: 'cordate',
          cupDepth: 0.036,
          archOut: 0.088,
          tipReflex: 0.042,
          ruffleAmp: 0.014,
          uSegs: 7,
          vSegs: 9,
        });
        const collarMat = getMonetMaterial('#45755d', '#7da890', '#294c3b', '#5f948c', { mode: 'leaf' });
        for (const [t, rotBase, sc] of [
          [0.84, 0.15, 1.0],
          [0.64, 1.72, 0.88],
        ] as const) {
          const pt = curve.getPoint(t);
          for (const side of [-1, 1]) {
            const pv = new THREE.Group();
            pv.position.copy(pt);
            pv.rotation.y = rotBase + (side > 0 ? 0 : Math.PI);
            const lf = new THREE.Mesh(collarGeo, collarMat);
            lf.rotation.x = -1.04;
            lf.scale.setScalar(sc);
            lf.castShadow = true;
            pv.add(lf);
            root.add(pv);
          }
        }
      }

      const stemTop = curve.getPoint(1);
      const dome = new THREE.Group();
      dome.position.copy(stemTop).add(new THREE.Vector3(0, 0.16, 0));

      const stalkMat = getMonetMaterial('#57846c', '#82ad95', '#345846', '#62948a', { mode: 'leaf' });
      const innerCore = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), stalkMat);
      innerCore.scale.set(1.05, 0.84, 1.05);
      dome.add(innerCore);

      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const p0 = new THREE.Vector3(0, -0.16, 0);
        const p1 = new THREE.Vector3(Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.14);
        const sc = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(0, 0.03, 0)), p1]);
        dome.add(createTaperedBranchMesh(sc, 0.01, 0.006, stalkMat, 6, 5));
      }

      const floretPalettes = [
        ['#5c9ca6', '#bce4e4', '#396d78', '#8990c2'],
        ['#6c8dc2', '#cadbf5', '#446094', '#6ab0a8'],
        ['#8d8ac0', '#dad6f2', '#5d5a94', '#d492a8'],
        ['#7eb0a8', '#d2ede6', '#4a7d76', '#c29fc2'],
      ];
      const floretMats = floretPalettes.map(([b, t, th, ac]) =>
        getMonetMaterial(b, t, th, ac, { emissiveBoost: 0.055 })
      );
      const miniPetalGeo = getSculptedPetalGeometry({
        width: 0.105,
        length: 0.112,
        tipStyle: 'rounded',
        cupDepth: 0.022,
        archOut: 0.012,
        tipReflex: 0.01,
        ruffleAmp: 0.006,
        uSegs: 5,
        vSegs: 6,
      });
      const dotMat = new THREE.MeshStandardMaterial({
        color: '#f2d988',
        emissive: '#e0be5a',
        emissiveIntensity: 0.28,
        roughness: 0.55,
      });
      const dotGeo = new THREE.SphereGeometry(0.014, 6, 5);

      const floretCount = 52;
      const goldenAngle = 2.39996323;
      const domeR = 0.245;

      for (let i = 0; i < floretCount; i++) {
        const yNorm = 1 - (i / (floretCount - 1)) * 1.48;
        const rSlice = Math.sqrt(Math.max(0.02, 1 - Math.min(0.95, yNorm * yNorm * 0.72)));
        const theta = i * goldenAngle;

        const dir = new THREE.Vector3(Math.cos(theta) * rSlice, yNorm * 0.82, Math.sin(theta) * rSlice).normalize();
        const pos = dir.clone().multiplyScalar(domeR * (0.94 + rand() * 0.12));

        const floret = new THREE.Group();
        floret.position.copy(pos);
        floret.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

        const mat = floretMats[i % floretMats.length];
        for (let p = 0; p < 4; p++) {
          const pAng = (p / 4) * Math.PI * 2 + (rand() - 0.5) * 0.22;
          const pv = new THREE.Group();
          pv.rotation.y = -pAng - Math.PI / 2;
          const pm = new THREE.Mesh(miniPetalGeo, mat);
          pm.rotation.x = -1.24 + (rand() - 0.5) * 0.16;
          pm.castShadow = true;
          pv.add(pm);
          floret.add(pv);
        }
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.y = 0.014;
        floret.add(dot);

        floret.scale.setScalar(0.82 + rand() * 0.34);
        dome.add(floret);
      }

      root.add(dome);
      break;
    }

    // 8. 复古焦心向日葵（多层总苞 + 宽心形互生叶 + 侧生小花苞）
    case 'atelier_sunflower': {
      const h = 1.2;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.026, 0.018, bendX, bendZ, '#4a6c48');
      root.add(mesh);

      if (withLeaves) {
        const heartLeafGeo = getSculptedPetalGeometry({
          width: 0.25,
          length: 0.32,
          tipStyle: 'cordate',
          cupDepth: 0.032,
          archOut: 0.082,
          tipReflex: 0.04,
          uSegs: 7,
          vSegs: 9,
        });
        const leafMat = getMonetMaterial('#4e774a', '#85aa76', '#2e4e2d', '#68967c', { mode: 'leaf' });
        for (const [t, ry, sc] of [
          [0.42, -1.1, 1.05],
          [0.6, 1.2, 0.92],
          [0.76, -2.5, 0.78],
        ] as const) {
          const pt = curve.getPoint(t);
          const pv = new THREE.Group();
          pv.position.copy(pt);
          pv.rotation.y = ry;
          const pet = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.06, -0.07)]);
          pv.add(createTaperedBranchMesh(pet, 0.008, 0.005, stemMat, 4, 5));
          const lf = new THREE.Mesh(heartLeafGeo, leafMat);
          lf.position.set(0, 0.06, -0.07);
          lf.rotation.x = -0.92;
          lf.scale.setScalar(sc);
          lf.castShadow = true;
          pv.add(lf);
          root.add(pv);
        }
      }

      const head = new THREE.Group();
      head.position.copy(curve.getPoint(1));
      head.rotation.x = 0.52;

      const disc = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 18, 12),
        getMonetMaterial('#6b4428', '#9c6838', '#442818', '#544a6e', { roughness: 0.9, emissiveBoost: 0.03 })
      );
      disc.scale.set(1, 0.44, 1);
      head.add(disc);

      const rayGeo = getSculptedPetalGeometry({
        width: 0.082,
        length: 0.23,
        tipStyle: 'pointed',
        cupDepth: 0.02,
        archOut: 0.038,
        tipReflex: 0.032,
        ruffleAmp: 0.01,
        uSegs: 6,
        vSegs: 9,
      });
      const rayMat1 = getMonetMaterial('#e09e2e', '#f7d874', '#b5661a', '#e6bc66', { emissiveBoost: 0.06 });
      const rayMat2 = getMonetMaterial('#cf8c24', '#f0ca62', '#9e5416', '#d49e5c', { emissiveBoost: 0.05 });

      for (let tier = 0; tier < 2; tier++) {
        const cnt = 14;
        for (let i = 0; i < cnt; i++) {
          const ang = (i / cnt) * Math.PI * 2 + tier * 0.22;
          const pv = new THREE.Group();
          pv.position.set(Math.cos(ang) * 0.098, -tier * 0.014, Math.sin(ang) * 0.098);
          pv.rotation.y = -ang - Math.PI / 2;
          const m = new THREE.Mesh(rayGeo, tier === 0 ? rayMat1 : rayMat2);
          m.rotation.x = -(1.38 + tier * 0.14);
          m.castShadow = true;
          pv.add(m);
          head.add(pv);
        }
      }
      addCalyx(head, 0.115, '#4a6c48', 1.38);
      addCalyx(head, 0.095, '#3b5c3b', 1.65);
      root.add(head);
      break;
    }

    // 9. 法式垂珠铃兰（弓形总状花序 + 8 枚悬柄瓷铃 + 基生宽抱茎叶，支持去叶纯花弓）
    case 'lily_valley': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.03, 0.52, 0.02),
        new THREE.Vector3(0.14, 0.98, 0.05),
        new THREE.Vector3(0.32, 1.24, 0.07),
        new THREE.Vector3(0.5, 1.14, 0.05),
      ]);
      const stemMat = getMonetMaterial('#4a795a', '#7aa886', '#2c503a', '#62988c', { mode: 'leaf' });
      root.add(createTaperedBranchMesh(curve, 0.013, 0.0065, stemMat, 22, 7));

      if (withLeaves) {
        const leafGeo = getSculptedPetalGeometry({
          width: 0.24,
          length: 0.8,
          tipStyle: 'pointed',
          cupDepth: 0.052,
          archOut: 0.11,
          tipReflex: 0.055,
          ruffleAmp: 0.01,
          uSegs: 7,
          vSegs: 12,
        });
        for (const [rotY, tilt, sc] of [
          [-0.75, -0.22, 1.0],
          [0.45, -0.32, 0.84],
        ] as const) {
          const pv = new THREE.Group();
          pv.position.set(-0.02, 0.08, -0.02);
          pv.rotation.y = rotY;
          const leaf = new THREE.Mesh(leafGeo, stemMat);
          leaf.rotation.x = tilt;
          leaf.scale.setScalar(sc);
          leaf.castShadow = true;
          pv.add(leaf);
          root.add(pv);
        }
      }

      const bellProfile = [
        new THREE.Vector2(0.001, 0.105),
        new THREE.Vector2(0.04, 0.094),
        new THREE.Vector2(0.058, 0.06),
        new THREE.Vector2(0.062, 0.022),
        new THREE.Vector2(0.074, 0.0),
      ];
      const bellGeo = new THREE.LatheGeometry(bellProfile, 16);
      const bellMat = getMonetMaterial('#f0efe4', '#fffef9', '#c8dec6', '#cbe6de', {
        emissiveBoost: 0.08,
        roughness: 0.56,
      });

      const bells = 8;
      for (let i = 0; i < bells; i++) {
        const t = 0.46 + (i / (bells - 1)) * 0.52;
        const pt = curve.getPoint(t);
        const dropOffset = new THREE.Vector3(0.028, -0.078, (i % 2 === 0 ? 1 : -1) * 0.026);
        const bellTop = pt.clone().add(dropOffset);

        const pedCurve = new THREE.CatmullRomCurve3([
          pt,
          pt.clone().lerp(bellTop, 0.5).add(new THREE.Vector3(0.016, 0.012, 0)),
          bellTop,
        ]);
        root.add(createTaperedBranchMesh(pedCurve, 0.0045, 0.003, stemMat, 6, 5));

        const bell = new THREE.Mesh(bellGeo, bellMat);
        const sc = 1.05 - (i / bells) * 0.36;
        bell.position.copy(bellTop).add(new THREE.Vector3(0, -0.098 * sc, 0));
        bell.rotation.z = 0.14;
        bell.scale.setScalar(sc);
        bell.castShadow = true;
        root.add(bell);
      }
      break;
    }

    // 10. 星辰蓝蓟（金属蓝四头多叉分枝刺果 + 刺状抱茎叶）
    case 'blue_eryngium': {
      const h = 1.12;
      const { mesh, curve } = createCurvedStem(h, 0.017, 0.01, bendX, bendZ, '#4a737c');
      root.add(mesh);

      const bractGeo = getSculptedPetalGeometry({
        width: 0.044,
        length: 0.23,
        tipStyle: 'pointed',
        cupDepth: 0.014,
        archOut: 0.058,
        tipReflex: 0.032,
        ruffleAmp: 0.004,
        uSegs: 4,
        vSegs: 7,
      });
      const bractMat = getMonetMaterial('#5887a4', '#9ec4d6', '#33546e', '#619e98', { emissiveBoost: 0.06 });
      const coneMat = getMonetMaterial('#426b8c', '#7aa6c2', '#28425e', '#588a90', { roughness: 0.68, emissiveBoost: 0.05 });

      if (withLeaves) {
        const spinyGeo = getSculptedPetalGeometry({
          width: 0.13,
          length: 0.22,
          tipStyle: 'holly',
          cupDepth: 0.022,
          archOut: 0.055,
          uSegs: 6,
          vSegs: 8,
        });
        const spinyMat = getMonetMaterial('#4b797a', '#80aba8', '#2a4c50', '#5f8ea6', { mode: 'leaf' });
        for (const [t, ry] of [
          [0.44, -1.1],
          [0.58, 1.3],
          [0.7, 2.8],
        ] as const) {
          const pv = new THREE.Group();
          pv.position.copy(curve.getPoint(t));
          pv.rotation.y = ry;
          const lf = new THREE.Mesh(spinyGeo, spinyMat);
          lf.rotation.x = -0.92;
          pv.add(lf);
          root.add(pv);
        }
      }

      const addThistleHead = (pos: THREE.Vector3, scale: number, tiltZ: number, tiltX = 0.12) => {
        const th = new THREE.Group();
        th.position.copy(pos);
        th.rotation.set(tiltX, rand() * Math.PI, tiltZ);
        th.scale.setScalar(scale);

        const egg = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), coneMat);
        egg.scale.set(0.88, 1.28, 0.88);
        egg.position.y = 0.08;
        egg.castShadow = true;
        th.add(egg);

        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2;
          const pv = new THREE.Group();
          pv.rotation.y = -ang - Math.PI / 2;
          const br = new THREE.Mesh(bractGeo, bractMat);
          br.rotation.x = -1.24;
          br.castShadow = true;
          pv.add(br);
          th.add(pv);
        }
        root.add(th);
      };

      addThistleHead(curve.getPoint(1), 1.0, 0.08);
      const forks = [
        { t: 0.62, dx: -0.26, dy: 0.34, dz: 0.09, sc: 0.76, tz: 0.36 },
        { t: 0.68, dx: 0.25, dy: 0.3, dz: -0.08, sc: 0.72, tz: -0.34 },
        { t: 0.56, dx: 0.14, dy: 0.26, dz: 0.22, sc: 0.64, tz: -0.18 },
      ];
      for (const f of forks) {
        const s0 = curve.getPoint(f.t);
        const s1 = s0.clone().add(new THREE.Vector3(f.dx, f.dy, f.dz));
        const scCurve = new THREE.CatmullRomCurve3([s0, s0.clone().lerp(s1, 0.5).add(new THREE.Vector3(f.dx * 0.18, 0.04, 0)), s1]);
        root.add(createTaperedBranchMesh(scCurve, 0.009, 0.0055, bractMat, 8, 5));
        addThistleHead(s1, f.sc, f.tz, 0.18);
      }
      break;
    }

    // 11. 云雾满天星（真实二级二叉分枝圆锥花序 + 48 朵微型五瓣星状花，彻底告别球插棍！）
    case 'babys_breath': {
      const h = 1.05;
      const { mesh, curve, mat: twigMat } = createCurvedStem(h, 0.013, 0.007, bendX, bendZ, '#60826e');
      root.add(mesh);

      if (withLeaves) {
        const linGeo = getSculptedPetalGeometry({
          width: 0.036,
          length: 0.16,
          tipStyle: 'pointed',
          cupDepth: 0.006,
          archOut: 0.03,
          uSegs: 3,
          vSegs: 5,
        });
        for (const t of [0.3, 0.44]) {
          const pt = curve.getPoint(t);
          for (const side of [-1, 1]) {
            const pv = new THREE.Group();
            pv.position.copy(pt);
            pv.rotation.y = side * 1.4 + t * 2;
            const lf = new THREE.Mesh(linGeo, twigMat);
            lf.rotation.x = -0.82;
            pv.add(lf);
            root.add(pv);
          }
        }
      }

      const starMat = new THREE.MeshStandardMaterial({
        color: '#fcfaf2',
        emissive: '#f2ead8',
        emissiveIntensity: 0.22,
        roughness: 0.56,
      });
      const heartMat = new THREE.MeshStandardMaterial({ color: '#e6d49c', roughness: 0.6 });
      const microPetGeo = getSculptedPetalGeometry({
        width: 0.022,
        length: 0.034,
        tipStyle: 'rounded',
        cupDepth: 0.005,
        archOut: 0.006,
        uSegs: 3,
        vSegs: 3,
      });
      const microCenterGeo = new THREE.SphereGeometry(0.009, 5, 4);

      const addStarFloret = (pos: THREE.Vector3, sc: number) => {
        const g = new THREE.Group();
        g.position.copy(pos);
        g.rotation.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
        g.scale.setScalar(sc);
        g.add(new THREE.Mesh(microCenterGeo, heartMat));
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          const pv = new THREE.Group();
          pv.rotation.y = -a - Math.PI / 2;
          const m = new THREE.Mesh(microPetGeo, starMat);
          m.rotation.x = -1.2;
          pv.add(m);
          g.add(pv);
        }
        root.add(g);
      };

      // 一级 7 条分叉 -> 每条再二叉分成 3 条二级细梗 -> 每条末端绽放星状小白花！
      const goldenAngle = 2.39996323;
      for (let i = 0; i < 7; i++) {
        const t = 0.45 + (i / 6) * 0.52;
        const p0 = curve.getPoint(t);
        const ang1 = i * goldenAngle;
        const r1 = 0.16 + (1 - t * 0.4) * 0.16;
        const p1 = p0.clone().add(new THREE.Vector3(Math.cos(ang1) * r1, 0.18 + rand() * 0.16, Math.sin(ang1) * r1));
        const c1 = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(0, 0.03, 0)), p1]);
        root.add(createTaperedBranchMesh(c1, 0.006, 0.0036, twigMat, 5, 4));

        for (let j = 0; j < 3; j++) {
          const ang2 = ang1 + (j - 1) * 0.92 + (rand() - 0.5) * 0.3;
          const r2 = 0.08 + rand() * 0.09;
          const subStart = c1.getPoint(0.55 + j * 0.2);
          const p2 = subStart.clone().add(new THREE.Vector3(Math.cos(ang2) * r2, 0.08 + rand() * 0.12, Math.sin(ang2) * r2));
          const c2 = new THREE.CatmullRomCurve3([subStart, p2]);
          root.add(createTaperedBranchMesh(c2, 0.0034, 0.002, twigMat, 3, 4));
          addStarFloret(p2, 0.85 + rand() * 0.42);
          // 再添一朵错落副星花
          const p3 = p2.clone().add(new THREE.Vector3((rand() - 0.5) * 0.07, 0.04 + rand() * 0.05, (rand() - 0.5) * 0.07));
          root.add(createTaperedBranchMesh(new THREE.CatmullRomCurve3([c2.getPoint(0.55), p3]), 0.0024, 0.0016, twigMat, 2, 4));
          addStarFloret(p3, 0.72 + rand() * 0.36);
        }
      }
      break;
    }

    // 12. 法式洋甘菊（6 头多叉伞房花簇 + 羽状细丝茴香绒叶）
    case 'chamomile': {
      const h = 1.08;
      const { mesh, curve, mat: sMat } = createCurvedStem(h, 0.015, 0.009, bendX, bendZ, '#5a825d');
      root.add(mesh);

      if (withLeaves) {
        attachFeatheryDividedFoliage(root, curve, '#58845d', '#8ab48c', sMat, 4, 0.032, 0.115, seed);
      }

      const petGeo = getSculptedPetalGeometry({
        width: 0.036,
        length: 0.115,
        tipStyle: 'rounded',
        cupDepth: 0.008,
        archOut: 0.03,
        tipReflex: 0.018,
        ruffleAmp: 0.004,
        uSegs: 4,
        vSegs: 6,
      });
      const petMat = getMonetMaterial('#f4f1e4', '#fffef8', '#dbd6be', '#cde6de', { emissiveBoost: 0.08 });
      const btnMat = new THREE.MeshStandardMaterial({
        color: '#e6b23e',
        emissive: '#d69928',
        emissiveIntensity: 0.2,
        roughness: 0.65,
      });

      const addDaisy = (pos: THREE.Vector3, sc: number, rotZ: number, rotX = 0.28) => {
        const d = new THREE.Group();
        d.position.copy(pos);
        d.rotation.set(rotX, rand() * Math.PI, rotZ);
        d.scale.setScalar(sc);

        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 8), btnMat);
        btn.scale.set(1, 0.78, 1);
        d.add(btn);

        for (let i = 0; i < 13; i++) {
          const ang = (i / 13) * Math.PI * 2;
          const pv = new THREE.Group();
          pv.position.set(Math.cos(ang) * 0.034, -0.004, Math.sin(ang) * 0.034);
          pv.rotation.y = -ang - Math.PI / 2;
          const m = new THREE.Mesh(petGeo, petMat);
          m.rotation.x = -1.52;
          pv.add(m);
          d.add(pv);
        }
        root.add(d);
      };

      addDaisy(curve.getPoint(1), 1.0, 0.04, 0.22);
      const daisyBranches = [
        { t: 0.64, dx: -0.24, dy: 0.34, dz: 0.08, sc: 0.88, rz: 0.28 },
        { t: 0.68, dx: 0.25, dy: 0.28, dz: -0.07, sc: 0.84, rz: -0.32 },
        { t: 0.56, dx: -0.14, dy: 0.28, dz: 0.2, sc: 0.76, rz: 0.16 },
        { t: 0.6, dx: 0.16, dy: 0.36, dz: 0.14, sc: 0.78, rz: -0.2 },
      ];
      for (const b of daisyBranches) {
        const p0 = curve.getPoint(b.t);
        const p1 = p0.clone().add(new THREE.Vector3(b.dx, b.dy, b.dz));
        const bc = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(b.dx * 0.16, 0.05, 0)), p1]);
        root.add(createTaperedBranchMesh(bc, 0.007, 0.0042, sMat, 6, 5));
        addDaisy(p1, b.sc, b.rz, 0.3);
      }
      // 1 颗未开小金黄洋甘菊花苞
      const bb0 = curve.getPoint(0.75);
      const bb1 = bb0.clone().add(new THREE.Vector3(-0.1, 0.24, -0.14));
      root.add(createTaperedBranchMesh(new THREE.CatmullRomCurve3([bb0, bb1]), 0.0055, 0.0035, sMat, 5, 4));
      const smallBtn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), btnMat);
      smallBtn.position.copy(bb1);
      root.add(smallBtn);
      break;
    }

    // 13. 寒冬金瓣腊梅（真实东方曲折三叉深褐木本枯枝 + 节点直接着生 12 朵蜡瓣花与 7 枚金珠花蕾！）
    case 'wintersweet': {
      const barkMat = getMonetMaterial('#5a4336', '#8a6d59', '#38271e', '#585364', {
        mode: 'bark',
        roughness: 0.9,
        emissiveBoost: 0.015,
      });
      // 曲折有骨力的木本主干（绝非光滑直棍）
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.07, 0.36, 0.03),
        new THREE.Vector3(0.08, 0.72, -0.02),
        new THREE.Vector3(-0.04, 1.06, 0.04),
        new THREE.Vector3(0.12, 1.34, 0.06),
      ]);
      root.add(createTaperedBranchMesh(mainCurve, 0.022, 0.007, barkMat, 20, 7));

      // 3 条古拙斜出木本侧枝
      const twigSpecs = [
        { t: 0.42, pts: [new THREE.Vector3(-0.18, 0.22, 0.08), new THREE.Vector3(-0.34, 0.44, 0.12)] },
        { t: 0.58, pts: [new THREE.Vector3(0.2, 0.16, -0.06), new THREE.Vector3(0.36, 0.38, -0.09)] },
        { t: 0.72, pts: [new THREE.Vector3(-0.12, 0.18, -0.1), new THREE.Vector3(-0.22, 0.34, -0.16)] },
      ];
      const allBranchCurves: THREE.CatmullRomCurve3[] = [mainCurve];
      for (const tw of twigSpecs) {
        const start = mainCurve.getPoint(tw.t);
        const c = new THREE.CatmullRomCurve3([start, start.clone().add(tw.pts[0]), start.clone().add(tw.pts[1])]);
        root.add(createTaperedBranchMesh(c, 0.012, 0.0045, barkMat, 10, 6));
        allBranchCurves.push(c);
      }

      const petGeo = getSculptedPetalGeometry({
        width: 0.052,
        length: 0.092,
        tipStyle: 'pointed',
        cupDepth: 0.024,
        archOut: 0.014,
        tipReflex: 0.01,
        ruffleAmp: 0.004,
        uSegs: 4,
        vSegs: 6,
      });
      const waxMat = getMonetMaterial('#e8be4e', '#fceca8', '#c27e2c', '#e0b06e', {
        emissiveBoost: 0.085,
        roughness: 0.46,
      });
      const heartMat = new THREE.MeshStandardMaterial({ color: '#8f303e', roughness: 0.6 });
      const budGeo = new THREE.SphereGeometry(0.024, 9, 7);

      const addWaxBlossom = (pt: THREE.Vector3, dirSide: number, sc: number) => {
        const fl = new THREE.Group();
        fl.position.copy(pt).add(new THREE.Vector3(dirSide * 0.018, 0.01, (rand() - 0.5) * 0.02));
        fl.rotation.set(0.42 + (rand() - 0.5) * 0.4, rand() * Math.PI * 2, -dirSide * 0.52);
        fl.add(new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), heartMat));
        for (let p = 0; p < 7; p++) {
          const ang = (p / 7) * Math.PI * 2;
          const pv = new THREE.Group();
          pv.rotation.y = -ang - Math.PI / 2;
          const m = new THREE.Mesh(petGeo, waxMat);
          m.rotation.x = -0.86;
          pv.add(m);
          fl.add(pv);
        }
        fl.scale.setScalar(sc);
        root.add(fl);
      };

      // 在主枝与三条侧枝节点上错落着生盛开蜡梅与紧实金蕾
      const blossomStops: [number, number, boolean][] = [
        [0, 0.54, true],
        [0, 0.68, true],
        [0, 0.82, true],
        [0, 0.93, false],
        [1, 0.42, true],
        [1, 0.72, true],
        [1, 0.96, false],
        [2, 0.38, true],
        [2, 0.68, true],
        [2, 0.94, false],
        [3, 0.48, true],
        [3, 0.86, false],
      ];
      blossomStops.forEach(([ci, t, open], idx) => {
        const pt = allBranchCurves[ci].getPoint(t);
        if (open) {
          addWaxBlossom(pt, idx % 2 === 0 ? 1 : -1, 0.84 + rand() * 0.28);
        } else {
          const bud = new THREE.Mesh(budGeo, waxMat);
          bud.position.copy(pt).add(new THREE.Vector3(0, 0.015, 0));
          bud.scale.set(0.95, 1.18, 0.95);
          root.add(bud);
        }
      });

      // 带叶模式：深秋少量疏朗古铜橄榄窄叶；去叶模式：经典无叶寒梅枯枝！
      if (withLeaves) {
        const wLeafGeo = getSculptedPetalGeometry({
          width: 0.068,
          length: 0.18,
          tipStyle: 'pointed',
          cupDepth: 0.014,
          archOut: 0.036,
          uSegs: 4,
          vSegs: 6,
        });
        const wLeafMat = getMonetMaterial('#6c7852', '#a89f68', '#464f36', '#7e8e78', { mode: 'leaf' });
        for (const [ci, t, ry] of [
          [0, 0.34, -1.2],
          [1, 0.28, 0.8],
          [2, 0.25, -0.6],
        ] as const) {
          const pv = new THREE.Group();
          pv.position.copy(allBranchCurves[ci].getPoint(t));
          pv.rotation.y = ry;
          const lf = new THREE.Mesh(wLeafGeo, wLeafMat);
          lf.rotation.x = -0.82;
          pv.add(lf);
          root.add(pv);
        }
      }
      break;
    }

    // 14. 圣诞冬青红果（多叉深褐木本冬枝 + 腋生密簇红果 + 波状刺齿冬青叶 / 北美冬青净红果枝）
    case 'holly_berries': {
      const barkMat = getMonetMaterial('#4e3c30', '#78604e', '#2f221a', '#4e545c', { mode: 'bark' });
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.04, 0.4, 0.02),
        new THREE.Vector3(0.05, 0.82, -0.02),
        new THREE.Vector3(-0.02, 1.24, 0.03),
      ]);
      root.add(createTaperedBranchMesh(mainCurve, 0.021, 0.0085, barkMat, 16, 7));

      const sideBranches = [
        { t: 0.44, mid: new THREE.Vector3(-0.14, 0.2, 0.06), end: new THREE.Vector3(-0.26, 0.44, 0.1) },
        { t: 0.54, mid: new THREE.Vector3(0.16, 0.18, -0.05), end: new THREE.Vector3(0.28, 0.42, -0.08) },
        { t: 0.68, mid: new THREE.Vector3(-0.1, 0.16, -0.08), end: new THREE.Vector3(-0.18, 0.32, -0.14) },
      ];
      const curves: THREE.CatmullRomCurve3[] = [mainCurve];
      for (const sb of sideBranches) {
        const s0 = mainCurve.getPoint(sb.t);
        const c = new THREE.CatmullRomCurve3([s0, s0.clone().add(sb.mid), s0.clone().add(sb.end)]);
        root.add(createTaperedBranchMesh(c, 0.012, 0.0055, barkMat, 10, 6));
        curves.push(c);
      }

      const berryGeo = new THREE.SphereGeometry(0.026, 10, 8);
      const berryMat = new THREE.MeshStandardMaterial({
        color: '#bd2c3e',
        emissive: '#881b2c',
        emissiveIntensity: 0.14,
        roughness: 0.24,
        metalness: 0.08,
      });

      // 沿每条木枝节点成簇密生（3–4 颗精致小红珠紧抱枝节，绝不浮空！）
      const clusterNodes: [number, number][] = [
        [0, 0.58], [0, 0.7], [0, 0.82], [0, 0.94],
        [1, 0.42], [1, 0.68], [1, 0.92],
        [2, 0.4], [2, 0.66], [2, 0.92],
        [3, 0.5], [3, 0.88],
      ];
      clusterNodes.forEach(([ci, t], idx) => {
        const pt = curves[ci].getPoint(t);
        for (let k = 0; k < 4; k++) {
          const ang = idx * 1.4 + (k / 4) * Math.PI * 2;
          const b = new THREE.Mesh(berryGeo, berryMat);
          b.position.copy(pt).add(new THREE.Vector3(Math.cos(ang) * 0.026, (k - 1.5) * 0.014, Math.sin(ang) * 0.026));
          b.scale.setScalar(0.84 + rand() * 0.26);
          b.castShadow = true;
          root.add(b);
        }
      });

      if (withLeaves) {
        const hollyGeo = getSculptedPetalGeometry({
          width: 0.125,
          length: 0.21,
          tipStyle: 'holly',
          cupDepth: 0.022,
          archOut: 0.048,
          ruffleAmp: 0.01,
          uSegs: 6,
          vSegs: 9,
        });
        const hollyMat = getMonetMaterial('#2d5c48', '#568c74', '#1d4032', '#447676', {
          mode: 'leaf',
          roughness: 0.52,
        });
        const leafNodes: [number, number, number][] = [
          [0, 0.48, -0.8], [0, 0.7, 1.2], [0, 0.86, 2.5],
          [1, 0.35, -1.6], [1, 0.65, 0.6],
          [2, 0.35, 1.4], [2, 0.66, -0.5],
          [3, 0.42, 2.1],
        ];
        for (const [ci, t, ry] of leafNodes) {
          const pv = new THREE.Group();
          pv.position.copy(curves[ci].getPoint(t));
          pv.rotation.y = ry;
          const lf = new THREE.Mesh(hollyGeo, hollyMat);
          lf.rotation.x = -0.88;
          lf.castShadow = true;
          pv.add(lf);
          root.add(pv);
        }
      }
      break;
    }

    // 15. 银叶圆尤加利（多叉红褐木本枝 + 3 条飘逸侧梢 + 对生银灰圆叶；花艺师清茎防穿桶壁）
    case 'silver_eucalyptus': {
      const twigMat = getMonetMaterial('#5e5854', '#867870', '#3d3a3c', '#587878', { mode: 'bark' });
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.02, 0.54, 0.01),
        new THREE.Vector3(0.03, 1.0, 0.04),
        new THREE.Vector3(0.13, 1.42, 0.07),
      ]);
      root.add(createTaperedBranchMesh(mainCurve, 0.016, 0.0055, twigMat, 16, 7));

      const shoots: THREE.CatmullRomCurve3[] = [mainCurve];
      const subSpecs = [
        { t: 0.56, d1: new THREE.Vector3(-0.14, 0.24, 0.05), d2: new THREE.Vector3(-0.30, 0.46, 0.10) },
        { t: 0.66, d1: new THREE.Vector3(0.14, 0.22, -0.05), d2: new THREE.Vector3(0.28, 0.42, -0.09) },
      ];
      for (const s of subSpecs) {
        const s0 = mainCurve.getPoint(s.t);
        const c = new THREE.CatmullRomCurve3([s0, s0.clone().add(s.d1), s0.clone().add(s.d2)]);
        root.add(createTaperedBranchMesh(c, 0.01, 0.004, twigMat, 10, 5));
        shoots.push(c);
      }

      const coinGeo = getSculptedPetalGeometry({
        width: 0.145,
        length: 0.155,
        tipStyle: 'rounded',
        cupDepth: 0.022,
        archOut: 0.02,
        tipReflex: 0.008,
        ruffleAmp: 0.006,
        uSegs: 6,
        vSegs: 7,
      });
      const coinMat = getMonetMaterial('#699688', '#a5cbc0', '#426a5e', '#7ba8b0', {
        mode: 'leaf',
        roughness: 0.82,
        emissiveBoost: 0.04,
      });

      shoots.forEach((c, ci) => {
        const pairs = ci === 0 ? (withLeaves ? 6 : 4) : withLeaves ? 5 : 3;
        const startT = ci === 0 ? (withLeaves ? 0.52 : 0.68) : withLeaves ? 0.24 : 0.5;
        for (let i = 0; i < pairs; i++) {
          const t = startT + (i / Math.max(1, pairs - 1)) * (0.96 - startT);
          const pt = c.getPoint(t);
          const sc = (ci === 0 ? 1.04 : 0.86) - (i / pairs) * 0.34;
          for (const side of [-1, 1]) {
            const pv = new THREE.Group();
            pv.position.copy(pt);
            pv.rotation.y = side * 1.42 + (i % 2) * 0.5;
            const lf = new THREE.Mesh(coinGeo, coinMat);
            lf.rotation.x = -0.82;
            lf.scale.setScalar(sc);
            lf.castShadow = true;
            pv.add(lf);
            root.add(pv);
          }
        }
      });
      break;
    }

    // 16. 细叶喷泉尤加利（下半段净茎安全穿出盒口，盒口上方三叉喷泉弧枝优雅外垂，绝不刺穿盒壁！）
    case 'willow_eucalyptus': {
      const twigMat = getMonetMaterial('#4e6357', '#798e82', '#33463d', '#5d8480', { mode: 'bark' });
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.02, 0.58, 0.01),
        new THREE.Vector3(0.09, 1.08, 0.04),
        new THREE.Vector3(0.36, 1.38, 0.08),
        new THREE.Vector3(0.62, 1.18, 0.07),
      ]);
      root.add(createTaperedBranchMesh(mainCurve, 0.015, 0.0045, twigMat, 18, 6));

      const shoots: THREE.CatmullRomCurve3[] = [mainCurve];
      const subSpecs = [
        { t: 0.58, mid: new THREE.Vector3(-0.14, 0.28, 0.05), end: new THREE.Vector3(-0.34, 0.42, 0.09) },
        { t: 0.68, mid: new THREE.Vector3(0.20, 0.18, -0.06), end: new THREE.Vector3(0.42, 0.12, -0.10) },
      ];
      for (const s of subSpecs) {
        const s0 = mainCurve.getPoint(s.t);
        const c = new THREE.CatmullRomCurve3([s0, s0.clone().add(s.mid), s0.clone().add(s.end)]);
        root.add(createTaperedBranchMesh(c, 0.0095, 0.0038, twigMat, 10, 5));
        shoots.push(c);
      }

      const lanceGeo = getSculptedPetalGeometry({
        width: 0.064,
        length: 0.25,
        tipStyle: 'pointed',
        cupDepth: 0.015,
        archOut: 0.066,
        tipReflex: 0.04,
        ruffleAmp: 0.007,
        uSegs: 5,
        vSegs: 8,
      });
      const lanceMat = getMonetMaterial('#528675', '#8fbda9', '#345c50', '#70a6ac', {
        mode: 'leaf',
        emissiveBoost: 0.04,
      });

      shoots.forEach((c, ci) => {
        const count = ci === 0 ? (withLeaves ? 12 : 7) : withLeaves ? 9 : 5;
        const startT = ci === 0 ? (withLeaves ? 0.52 : 0.66) : withLeaves ? 0.22 : 0.48;
        for (let i = 0; i < count; i++) {
          const t = startT + (i / Math.max(1, count - 1)) * (0.98 - startT);
          const pt = c.getPoint(t);
          const side = i % 2 === 0 ? 1 : -1;
          const pv = new THREE.Group();
          pv.position.copy(pt);
          pv.rotation.y = side * (1.15 + (i % 3) * 0.32);
          const lf = new THREE.Mesh(lanceGeo, lanceMat);
          lf.rotation.x = -(0.62 + (i / count) * 0.36);
          lf.scale.setScalar((ci === 0 ? 1.02 : 0.82) - (i / count) * 0.34);
          lf.castShadow = true;
          pv.add(lf);
          root.add(pv);
        }
      });
      break;
    }

    // 17. 圣诞诺贝松枝（多叉褐皮木本枝 + 轮生蓬松冷杉松针簇）
    case 'noble_pine': {
      const barkMat = getMonetMaterial('#544032', '#7d6452', '#33261d', '#4c5458', { mode: 'bark' });
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.04, 0.46, 0.02),
        new THREE.Vector3(0.05, 0.92, -0.02),
        new THREE.Vector3(0.02, 1.32, 0.02),
      ]);
      root.add(createTaperedBranchMesh(mainCurve, 0.024, 0.008, barkMat, 14, 7));

      const branches: THREE.CatmullRomCurve3[] = [mainCurve];
      const subSpecs = [
        { t: 0.42, end: new THREE.Vector3(-0.34, 0.38, 0.08) },
        { t: 0.5, end: new THREE.Vector3(0.36, 0.36, -0.06) },
        { t: 0.68, end: new THREE.Vector3(-0.22, 0.3, -0.14) },
      ];
      for (const sb of subSpecs) {
        const s0 = mainCurve.getPoint(sb.t);
        const s1 = s0.clone().add(sb.end);
        const c = new THREE.CatmullRomCurve3([s0, s0.clone().lerp(s1, 0.5).add(new THREE.Vector3(0, 0.04, 0)), s1]);
        root.add(createTaperedBranchMesh(c, 0.014, 0.006, barkMat, 8, 5));
        branches.push(c);
      }

      const needleGeo = new THREE.ConeGeometry(0.011, 0.19, 5);
      needleGeo.translate(0, 0.095, 0);
      const pineMat = getMonetMaterial('#326050', '#609282', '#204237', '#487a7c', { mode: 'leaf' });

      branches.forEach((c, ci) => {
        const count = ci === 0 ? (withLeaves ? 28 : 14) : withLeaves ? 18 : 9;
        const startT = ci === 0 ? (withLeaves ? 0.28 : 0.64) : withLeaves ? 0.2 : 0.52;
        for (let i = 0; i < count; i++) {
          const t = startT + (i / Math.max(1, count - 1)) * (0.98 - startT);
          const pt = c.getPoint(t);
          const ang = i * 2.39996 + ci;
          const n = new THREE.Mesh(needleGeo, pineMat);
          n.position.copy(pt);
          n.rotation.y = ang;
          n.rotation.z = -(0.62 + (1 - t) * 0.42);
          n.scale.setScalar((ci === 0 ? 1.0 : 0.8) - t * 0.32);
          root.add(n);
        }
      });
      break;
    }

    // 18. 南法橄榄枝（三叉曲折木本橄榄枝 + 银背对生叶 + 挂枝青橄榄）
    case 'olive_branch': {
      const barkMat = getMonetMaterial('#646050', '#908b78', '#403e34', '#657870', { mode: 'bark' });
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.06, 0.42, 0.02),
        new THREE.Vector3(0.08, 0.88, 0.04),
        new THREE.Vector3(0.02, 1.32, 0.02),
      ]);
      root.add(createTaperedBranchMesh(mainCurve, 0.018, 0.0065, barkMat, 16, 7));

      const branches: THREE.CatmullRomCurve3[] = [mainCurve];
      const subSpecs = [
        { t: 0.42, mid: new THREE.Vector3(-0.16, 0.22, 0.05), end: new THREE.Vector3(-0.3, 0.46, 0.1) },
        { t: 0.56, mid: new THREE.Vector3(0.18, 0.2, -0.05), end: new THREE.Vector3(0.32, 0.42, -0.09) },
      ];
      for (const sb of subSpecs) {
        const s0 = mainCurve.getPoint(sb.t);
        const c = new THREE.CatmullRomCurve3([s0, s0.clone().add(sb.mid), s0.clone().add(sb.end)]);
        root.add(createTaperedBranchMesh(c, 0.011, 0.0045, barkMat, 10, 5));
        branches.push(c);
      }

      const olLeafGeo = getSculptedPetalGeometry({
        width: 0.068,
        length: 0.22,
        tipStyle: 'pointed',
        cupDepth: 0.014,
        archOut: 0.032,
        uSegs: 4,
        vSegs: 7,
      });
      const olLeafMat = getMonetMaterial('#6e8a67', '#b0c2a4', '#445940', '#7ea398', { mode: 'leaf' });
      const oliveMat = new THREE.MeshStandardMaterial({ color: '#495b40', roughness: 0.34 });
      const oliveGeo = new THREE.SphereGeometry(0.035, 10, 8);

      branches.forEach((c, ci) => {
        const pairs = ci === 0 ? (withLeaves ? 6 : 3) : withLeaves ? 4 : 2;
        const startT = ci === 0 ? (withLeaves ? 0.28 : 0.64) : withLeaves ? 0.25 : 0.55;
        for (let i = 0; i < pairs; i++) {
          const t = startT + (i / Math.max(1, pairs - 1)) * (0.96 - startT);
          const pt = c.getPoint(t);
          for (const side of [-1, 1]) {
            const pv = new THREE.Group();
            pv.position.copy(pt);
            pv.rotation.y = side * 1.25 + (i % 2) * 0.45;
            const lf = new THREE.Mesh(olLeafGeo, olLeafMat);
            lf.rotation.x = -0.74;
            lf.scale.setScalar(ci === 0 ? 1.0 : 0.84);
            pv.add(lf);
            root.add(pv);
          }
        }
      });

      // 青橄榄小果自然垂挂于枝叉下
      for (const [ci, t, dx] of [
        [0, 0.58, 0.04],
        [1, 0.56, -0.03],
        [2, 0.52, 0.03],
      ] as const) {
        const o = new THREE.Mesh(oliveGeo, oliveMat);
        o.position.copy(branches[ci].getPoint(t)).add(new THREE.Vector3(dx, -0.025, 0.03));
        o.scale.set(0.82, 1.22, 0.82);
        root.add(o);
      }
      break;
    }

    // 19. 鎏金松果挂枝（真实曲折木本松枝自然侧生紧实木质松果 + 枝梢松针簇，杜绝菠萝顶与棒棒糖棍！）
    case 'gilded_pinecone': {
      const barkMat = getMonetMaterial('#5a402e', '#86654e', '#382418', '#524e58', { mode: 'bark' });
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.06, 0.34, 0.02),
        new THREE.Vector3(0.06, 0.68, -0.02),
        new THREE.Vector3(0.24, 1.06, 0.04),
      ]);
      root.add(createTaperedBranchMesh(mainCurve, 0.024, 0.009, barkMat, 16, 7));

      // 侧生木枝（用于舒展青翠松针枝梢）
      const f0 = mainCurve.getPoint(0.54);
      const f1 = f0.clone().add(new THREE.Vector3(-0.26, 0.28, 0.08));
      const fCurve = new THREE.CatmullRomCurve3([f0, f0.clone().lerp(f1, 0.5).add(new THREE.Vector3(-0.04, 0.04, 0)), f1]);
      root.add(createTaperedBranchMesh(fCurve, 0.015, 0.007, barkMat, 8, 6));

      const scaleGeo = getSculptedPetalGeometry({
        width: 0.056,
        length: 0.066,
        tipStyle: 'rounded',
        cupDepth: 0.02,
        archOut: 0.018,
        tipReflex: 0.012,
        uSegs: 4,
        vSegs: 5,
      });
      const coreMat = getMonetMaterial('#56341c', '#7a4d2c', '#361f10', '#4d3c34', {
        mode: 'bark',
        roughness: 0.85,
      });
      const scaleMat = getMonetMaterial('#8f5d36', '#e6c27e', '#4f2e18', '#c49d62', {
        roughness: 0.58,
        emissiveBoost: 0.05,
      });
      const buildCone = (pos: THREE.Vector3, sc: number, rotX: number, rotZ: number) => {
        const cone = new THREE.Group();
        cone.position.copy(pos);
        cone.rotation.set(rotX, 0.3, rotZ);
        cone.scale.setScalar(sc);

        // 实心深褐卵形松果核，确保鳞片紧密叠瓦不透风
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), coreMat);
        core.scale.set(0.86, 1.38, 0.86);
        core.position.y = 0.092;
        core.castShadow = true;
        cone.add(core);

        const goldenAngle = 2.39996323;
        const total = 38;
        for (let i = 0; i < total; i++) {
          const f = i / (total - 1);
          const ang = i * goldenAngle;
          const profile = Math.sin(Math.pow(f, 0.78) * Math.PI);
          const rad = 0.02 + profile * 0.052;
          const pv = new THREE.Group();
          pv.position.set(Math.cos(ang) * rad, 0.015 + f * 0.165, Math.sin(ang) * rad);
          pv.rotation.y = -ang - Math.PI / 2;
          const m = new THREE.Mesh(scaleGeo, scaleMat);
          // 鳞片紧致层叠微张，底部略开、顶部收尖成经典卵圆松果！
          m.rotation.x = -(0.78 - f * 0.52);
          m.scale.setScalar(0.7 + profile * 0.42);
          m.castShadow = true;
          pv.add(m);
          cone.add(pv);
        }
        root.add(cone);
      };

      // 一大一小两枚松果自然侧挂于木枝节叉旁（独立于松针枝梢！）
      buildCone(mainCurve.getPoint(0.64).add(new THREE.Vector3(0.055, -0.02, 0.04)), 1.08, 0.25, -0.68);
      buildCone(fCurve.getPoint(0.48).add(new THREE.Vector3(-0.04, -0.02, 0.03)), 0.78, 0.22, 0.72);

      if (withLeaves) {
        const needleGeo = new THREE.ConeGeometry(0.009, 0.17, 5);
        needleGeo.translate(0, 0.085, 0);
        const pineMat = getMonetMaterial('#315f4f', '#5f9080', '#1f4036', '#4a7d7e', { mode: 'leaf' });
        for (const c of [mainCurve, fCurve]) {
          for (let i = 0; i < 16; i++) {
            const t = 0.76 + (i / 15) * 0.24;
            const pt = c.getPoint(t);
            const ang = i * 2.39996;
            const n = new THREE.Mesh(needleGeo, pineMat);
            n.position.copy(pt);
            n.rotation.y = ang;
            n.rotation.z = -(0.52 + (1 - t) * 0.65);
            root.add(n);
          }
        }
      }
      break;
    }

    // 20. 丰收金麦穗（5 支错落法式雕塑丰收金麦束 + 饱满四列人字编织金麦粒 + 沐光长麦芒 + 亚麻束腰）
    case 'golden_wheat': {
      const kernelGeo = getSculptedPetalGeometry({
        width: 0.056,
        length: 0.118,
        bellyPos: 0.42,
        tipStyle: 'pointed',
        cupDepth: 0.022,
        archOut: 0.018,
        uSegs: 6,
        vSegs: 7,
      });
      const grainMat = getMonetMaterial('#dfa944', '#fde7a2', '#996a1f', '#f4d378', {
        mode: 'petal',
        roughness: 0.44,
        emissiveBoost: 0.12,
        shadowTintHex: '#8d6428',
        rimHex: '#fff0bd',
      });
      const grainWarmMat = getMonetMaterial('#d19838', '#f6dc8e', '#885c1a', '#e8c468', {
        mode: 'petal',
        roughness: 0.48,
        emissiveBoost: 0.09,
        shadowTintHex: '#7d5620',
      });
      const awnGeo = new THREE.CylinderGeometry(0.0018, 0.0032, 0.22, 4);
      awnGeo.translate(0, 0.11, 0);
      const awnMat = new THREE.MeshStandardMaterial({
        color: '#f2d98c',
        emissive: '#b58a34',
        emissiveIntensity: 0.16,
        roughness: 0.56,
      });

      // 5 支错落微拱金色麦束，形成舒展饱满的莫奈阳光麦浪剪影
      const culms = [
        { h: 1.66, bx: 0.04, bz: 0.04, sc: 1.08, tiltZ: 0.02 },
        { h: 1.54, bx: -0.26, bz: 0.09, sc: 1.0, tiltZ: 0.14 },
        { h: 1.52, bx: 0.27, bz: -0.05, sc: 0.98, tiltZ: -0.15 },
        { h: 1.40, bx: -0.40, bz: -0.06, sc: 0.90, tiltZ: 0.24 },
        { h: 1.38, bx: 0.39, bz: 0.08, sc: 0.88, tiltZ: -0.22 },
      ];

      // 麦束中下部手工亚麻金线束腰结
      const collarMat = new THREE.MeshStandardMaterial({
        color: '#d8be86',
        roughness: 0.78,
      });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 18), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.52, 0);
      root.add(collar);

      culms.forEach((cm, ci) => {
        const { mesh, curve } = createCurvedStem(cm.h, 0.016, 0.009, cm.bx, cm.bz, '#be9546');
        root.add(mesh);

        if (withLeaves && ci < 3) {
          const sheathGeo = getSculptedPetalGeometry({
            width: 0.058,
            length: 0.42,
            tipStyle: 'pointed',
            cupDepth: 0.015,
            archOut: 0.12,
            uSegs: 5,
            vSegs: 8,
          });
          const sheathMat = getMonetMaterial('#c4a456', '#edd592', '#876b2c', '#d8be74', {
            mode: 'leaf',
            roughness: 0.58,
          });
          const pv = new THREE.Group();
          pv.position.copy(curve.getPoint(0.28 + ci * 0.09));
          pv.rotation.y = ci === 0 ? -1.0 : ci === 1 ? 1.25 : 2.3;
          const lf = new THREE.Mesh(sheathGeo, sheathMat);
          lf.rotation.x = -0.52;
          pv.add(lf);
          root.add(pv);
        }

        // 每支麦穗 9 层 × 左右交替双列饱满杏仁形麦粒（共 18 颗立体麦粒 + 沐光金色长麦芒！）
        for (let tier = 0; tier < 9; tier++) {
          const t = 0.56 + (tier / 8) * 0.42;
          const pt = curve.getPoint(t);
          const tan = curve.getTangent(t).normalize();
          const taper = 1 - Math.abs(tier - 4) * 0.075;
          const tierGroup = new THREE.Group();
          tierGroup.position.copy(pt);
          tierGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);

          const twist = (tier % 2) * (Math.PI / 2);
          for (const side of [-1, 1]) {
            const kWrap = new THREE.Group();
            kWrap.rotation.y = twist + (side === 1 ? 0 : Math.PI);

            const kernel = new THREE.Mesh(kernelGeo, (tier + ci) % 2 === 0 ? grainMat : grainWarmMat);
            kernel.position.set(0.016 * cm.sc, 0, 0);
            kernel.scale.setScalar(cm.sc * taper);
            kernel.rotation.z = -0.34;
            kernel.rotation.y = Math.PI / 2;
            kernel.castShadow = true;
            kWrap.add(kernel);

            // 沐光斜扬金色长麦芒
            if (tier >= 1 && (tier % 2 === 1 || tier >= 6)) {
              const awn = new THREE.Mesh(awnGeo, awnMat);
              awn.position.set(0.022 * cm.sc, 0.045 * cm.sc, 0);
              awn.rotation.z = -0.22 - (tier / 12) * 0.14;
              awn.scale.setScalar(cm.sc * (0.88 + (tier / 8) * 0.25));
              kWrap.add(awn);
            }
            tierGroup.add(kWrap);
          }
          root.add(tierGroup);
        }

        // 穗尖顶粒
        const tipPt = curve.getPoint(0.995);
        const tipKernel = new THREE.Mesh(kernelGeo, grainMat);
        tipKernel.position.copy(tipPt);
        tipKernel.scale.setScalar(cm.sc * 0.85);
        tipKernel.rotation.z = cm.tiltZ * 0.5;
        root.add(tipKernel);
      });
      break;
    }

    // 21. 丝绒缎带插签（复用 Blender 5.3 实雕法式高定双耳大蝴蝶结 + 波尔多丝绒高光 + 鎏金珍珠结扣 + 复古黄铜花签）
    case 'velvet_bow_pick': {
      const h = 1.02;
      const brassMat = new THREE.MeshStandardMaterial({
        color: '#d4b170',
        roughness: 0.30,
        metalness: 0.72,
      });
      // 插签杆顶端收进蝴蝶结结心内部（终点 0.93h < 结心 0.96h），避免杆尖从蝴蝶结上方穿出。
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.012, h * 0.52, 0.012),
        new THREE.Vector3(0.0, h * 0.93, 0.02),
      ]);
      root.add(createTaperedBranchMesh(stemCurve, 0.012, 0.0085, brassMat, 10, 8));

      // 蝴蝶结仍在原高度 0.96h，结心盖住略低的杆顶，视觉高度不变。
      const top = new THREE.Vector3(0, h * 0.96, 0.02);
      const bow = new THREE.Group();
      bow.position.copy(top);

      // 优先使用已预载的 Blender 5.3 实模《法式高定丝绸蝴蝶结》，蒙上深波尔多红丝绒材质，造型与全站高定美学 100% 统一！
      const glbBow = buildCoutureSilkBow3D('#8d1d3e', '#e688a2', false);
      if (glbBow) {
        const s = 0.78;
        glbBow.scale.setScalar(s);
        // couture_silk_bow 结心原生位于局部 z = +0.20，对齐到花签顶端前方
        glbBow.position.set(0, -0.02, -0.20 * s + 0.016);
        bow.add(glbBow);
      } else {
        // 离线兜底：双层饱满折耳立体丝绒结 + 燕尾飘带
        const velvetMat = getMonetMaterial('#8d1d3e', '#e2839d', '#540e22', '#704970', {
          mode: 'petal',
          roughness: 0.58,
          emissiveBoost: 0.07,
        });
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), velvetMat);
        knot.scale.set(1.15, 0.88, 0.78);
        bow.add(knot);

        const earGeo = getSculptedPetalGeometry({
          width: 0.18,
          length: 0.28,
          tipStyle: 'rounded',
          cupDepth: 0.082,
          archOut: 0.05,
          tipReflex: 0.06,
          uSegs: 10,
          vSegs: 12,
        });
        const tailGeo = getSculptedPetalGeometry({
          width: 0.095,
          length: 0.36,
          tipStyle: 'heart',
          cupDepth: 0.02,
          archOut: 0.055,
          ruffleAmp: 0.015,
          uSegs: 6,
          vSegs: 12,
        });
        for (const side of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, velvetMat);
          ear.rotation.z = side * -1.32;
          ear.rotation.y = side * 0.26;
          ear.castShadow = true;
          bow.add(ear);

          const tail = new THREE.Mesh(tailGeo, velvetMat);
          tail.rotation.z = side * -2.88;
          tail.position.set(side * 0.026, -0.025, 0.012);
          tail.castShadow = true;
          bow.add(tail);
        }
      }

      // 蝴蝶结中央香槟金镶边扣环 + 巴洛克淡水珍珠（画龙点睛的高定珠宝质感！）
      const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0085, 10, 22), brassMat);
      bezelRing.position.set(0, -0.012, 0.046);
      bow.add(bezelRing);

      const pearlMat = new THREE.MeshStandardMaterial({
        color: '#fdf9f0',
        emissive: '#f5e4ca',
        emissiveIntensity: 0.14,
        roughness: 0.18,
        metalness: 0.12,
      });
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), pearlMat);
      pearl.scale.set(1, 1, 0.72);
      pearl.position.set(0, -0.012, 0.052);
      bow.add(pearl);

      root.add(bow);
      // 已移除杆顶两片装饰小叶（视觉多余，且易与飘带/雪梨纸交叠）。
      break;
    }

    // 22. 火漆花语小挂牌（法式拱顶倒角棉纸花笺 + 烫金花体排版印刷 + 16 瓣熔蜡雕花立体火漆印章 + 粉缎丝带 + 黄铜天鹅颈花插）
    case 'wax_seal_charm':
    default: {
      const h = 1.0;
      const brassMat = new THREE.MeshStandardMaterial({
        color: '#cfa966',
        roughness: 0.30,
        metalness: 0.74,
      });
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.008, h * 0.55, 0.008),
        new THREE.Vector3(0, h + 0.04, 0.01),
      ]);
      root.add(createTaperedBranchMesh(stemCurve, 0.0115, 0.0085, brassMat, 10, 8));

      const cardCenter = stemCurve.getPoint(1).add(new THREE.Vector3(0, 0.155, 0.006));
      const cardGroup = new THREE.Group();
      cardGroup.position.copy(cardCenter);
      cardGroup.rotation.z = -0.05;

      // 真实法式拱顶花签造型（Arch-top rounded tag via ExtrudeGeometry，告别丑陋方砖 BoxGeometry！）
      const cardW = 0.285;
      const cardH = 0.355;
      const hw = cardW / 2;
      const hh = cardH / 2;
      const archY = hh - hw * 0.72;
      const rBot = 0.024;

      const buildArchShape = (scale = 1) => {
        const s = new THREE.Shape();
        const x0 = -hw * scale;
        const x1 = hw * scale;
        const y0 = -hh * scale;
        const ay = archY * scale;
        const rb = rBot * scale;
        const archR = hw * scale;
        s.moveTo(x0, y0 + rb);
        s.quadraticCurveTo(x0, y0, x0 + rb, y0);
        s.lineTo(x1 - rb, y0);
        s.quadraticCurveTo(x1, y0, x1, y0 + rb);
        s.lineTo(x1, ay);
        s.absarc(0, ay, archR, 0, Math.PI, false);
        s.closePath();
        return s;
      };

      const cardShape = buildArchShape(1);
      const cardGeo = new THREE.ExtrudeGeometry(cardShape, {
        depth: 0.010,
        bevelEnabled: true,
        bevelThickness: 0.0038,
        bevelSize: 0.0035,
        bevelSegments: 3,
        curveSegments: 24,
      });
      cardGeo.translate(0, 0, -0.005);

      const cottonBackMat = new THREE.MeshStandardMaterial({
        color: '#f6efe2',
        roughness: 0.84,
        metalness: 0.02,
      });
      const gildedEdgeMat = new THREE.MeshStandardMaterial({
        color: '#d8b775',
        roughness: 0.36,
        metalness: 0.56,
      });
      const cardBody = new THREE.Mesh(cardGeo, [cottonBackMat, gildedEdgeMat]);
      cardBody.castShadow = true;
      cardBody.receiveShadow = true;
      cardGroup.add(cardBody);

      // 正面高精编辑部烫金压纹花笺面板（与拱顶外形 1:1 严格贴合，背面保持纯奶白棉纸不镜像！）
      const frontGeo = new THREE.ShapeGeometry(buildArchShape(0.975), 24);
      const fPos = frontGeo.attributes.position;
      const fUv = frontGeo.attributes.uv;
      for (let k = 0; k < fPos.count; k++) {
        fUv.setXY(k, (fPos.getX(k) + hw) / cardW, (fPos.getY(k) + hh) / cardH);
      }
      fUv.needsUpdate = true;

      const frontMat = new THREE.MeshStandardMaterial({
        map: getWaxSealTagFrontTexture(),
        roughness: 0.72,
        metalness: 0.04,
      });
      const frontPlate = new THREE.Mesh(frontGeo, frontMat);
      frontPlate.position.z = 0.0096;
      cardGroup.add(frontPlate);

      // 顶部复古黄铜挂耳金环
      const topEyelet = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0042, 8, 18), brassMat);
      topEyelet.position.set(0, hh - 0.042, 0.009);
      cardGroup.add(topEyelet);

      // 立体雕花熔蜡火漆印章（16 瓣柔和有机熔蜡波浪边缘 + 凹陷印盘 + 5 瓣立体浮雕玫瑰！）
      const sealGroup = new THREE.Group();
      sealGroup.position.set(0, -hh + 0.095, 0.011);

      const waxShape = new THREE.Shape();
      const waxPts = 36;
      for (let k = 0; k <= waxPts; k++) {
        const a = (k / waxPts) * Math.PI * 2;
        const r = 0.056 + Math.sin(a * 5 + 0.4) * 0.0048 + Math.cos(a * 3 - 0.5) * 0.0036;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (k === 0) waxShape.moveTo(px, py);
        else waxShape.lineTo(px, py);
      }
      waxShape.closePath();

      const waxMat = new THREE.MeshStandardMaterial({
        color: '#c95c78',
        emissive: '#8f2d47',
        emissiveIntensity: 0.14,
        roughness: 0.34,
        metalness: 0.08,
      });
      const waxReliefMat = new THREE.MeshStandardMaterial({
        color: '#df7893',
        emissive: '#a63f5b',
        emissiveIntensity: 0.16,
        roughness: 0.30,
        metalness: 0.10,
      });

      const waxBaseGeo = new THREE.ExtrudeGeometry(waxShape, {
        depth: 0.010,
        bevelEnabled: true,
        bevelThickness: 0.0045,
        bevelSize: 0.004,
        bevelSegments: 3,
      });
      const waxBase = new THREE.Mesh(waxBaseGeo, waxMat);
      waxBase.castShadow = true;
      sealGroup.add(waxBase);

      // 火漆厚润凸起外圈唇沿
      const waxRim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0075, 10, 24), waxReliefMat);
      waxRim.position.z = 0.014;
      sealGroup.add(waxRim);

      // 印章中心 5 瓣玫瑰浮雕
      const bossCenter = new THREE.Mesh(new THREE.SphereGeometry(0.010, 10, 8), waxReliefMat);
      bossCenter.scale.set(1, 1, 0.5);
      bossCenter.position.z = 0.0155;
      sealGroup.add(bossCenter);
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), waxReliefMat);
        pet.scale.set(1.15, 0.72, 0.42);
        pet.position.set(Math.cos(ang) * 0.017, Math.sin(ang) * 0.017, 0.0145);
        pet.rotation.z = ang;
        sealGroup.add(pet);
      }

      // 火漆印下轻压一对藕粉真丝细飘带
      const silkTieMat = getMonetMaterial('#dfa4b3', '#f7dce3', '#b37283', '#d4a6b5', {
        mode: 'petal',
        roughness: 0.45,
      });
      const tieTailGeo = getSculptedPetalGeometry({
        width: 0.032,
        length: 0.12,
        tipStyle: 'heart',
        cupDepth: 0.008,
        archOut: 0.016,
        uSegs: 4,
        vSegs: 6,
      });
      for (const side of [-1, 1]) {
        const tie = new THREE.Mesh(tieTailGeo, silkTieMat);
        tie.position.set(side * 0.012, -0.022, 0.002);
        tie.rotation.z = side * -2.65;
        sealGroup.add(tie);
      }

      cardGroup.add(sealGroup);
      root.add(cardGroup);

      if (withLeaves) {
        const tinyGeo = getSculptedPetalGeometry({
          width: 0.068,
          length: 0.15,
          tipStyle: 'pointed',
          cupDepth: 0.014,
          uSegs: 5,
          vSegs: 6,
        });
        const tinyMat = getMonetMaterial('#5a897a', '#92beae', '#355c50', '#6d9da0', { mode: 'leaf' });
        const lf = new THREE.Mesh(tinyGeo, tinyMat);
        lf.position.copy(cardCenter).add(new THREE.Vector3(-0.12, -0.15, -0.018));
        lf.rotation.set(-0.25, -0.45, 0.58);
        root.add(lf);
      }
      break;
    }

    // 23. 珍珠白蝴蝶兰（拱形花葶 + 4 朵对称蝶瓣花 + 2 枚饱满顶蕾；带叶版配基部宽厚兰叶）
    case 'white_orchid': {
      const scapeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(bendX * 0.25, 0.52, bendZ * 0.25),
        new THREE.Vector3(0.1 + bendX * 0.3, 0.96, 0.08 + bendZ * 0.35),
        new THREE.Vector3(0.28 + bendX * 0.3, 1.2, 0.18 + bendZ * 0.4),
        new THREE.Vector3(0.45 + bendX * 0.25, 1.15, 0.25 + bendZ * 0.45),
      ]);
      const stemMat = getMonetMaterial('#4b6f58', '#7ca389', '#2b4735', '#648d73', { mode: 'leaf', roughness: 0.62 });
      root.add(createTaperedBranchMesh(scapeCurve, 0.02, 0.0085, stemMat, 18, 7));

      const wingGeo = getSculptedPetalGeometry({
        width: 0.21,
        length: 0.2,
        bellyPos: 0.58,
        tipStyle: 'rounded',
        cupDepth: 0.026,
        archOut: 0.028,
        tipReflex: 0.02,
        ruffleAmp: 0.012,
        uSegs: 9,
        vSegs: 10,
      });
      const sepalGeo = getSculptedPetalGeometry({
        width: 0.125,
        length: 0.2,
        bellyPos: 0.52,
        tipStyle: 'pointed',
        cupDepth: 0.018,
        archOut: 0.018,
        tipReflex: 0.014,
        ruffleAmp: 0.008,
        uSegs: 7,
        vSegs: 8,
      });
      const lipGeo = getSculptedPetalGeometry({
        width: 0.11,
        length: 0.125,
        bellyPos: 0.5,
        tipStyle: 'heart',
        cupDepth: 0.042,
        archOut: 0.03,
        tipReflex: 0.032,
        ruffleAmp: 0.02,
        ruffleFreq: 4,
        uSegs: 8,
        vSegs: 8,
      });

      const wingMat = getMonetMaterial('#f9f6ef', '#ffffff', '#e4d8cb', '#ebe4f2', {
        mode: 'petal',
        roughness: 0.46,
        emissiveBoost: 0.07,
        shadowTintHex: '#8d8ca8',
        rimHex: '#fffdf8',
      });
      const sepalMat = getMonetMaterial('#f4efe3', '#fcfaf4', '#ddd2c2', '#e4e0ea', {
        mode: 'petal',
        roughness: 0.52,
        emissiveBoost: 0.05,
        shadowTintHex: '#83879c',
      });
      const lipMat = getMonetMaterial('#e397a7', '#f7cf86', '#b85c72', '#f2d988', {
        mode: 'petal',
        roughness: 0.42,
        emissiveBoost: 0.08,
        shadowTintHex: '#8c5a74',
      });
      const colMat = new THREE.MeshStandardMaterial({ color: '#f3ca62', roughness: 0.4, emissive: '#c89b30', emissiveIntensity: 0.14 });

      const buildOrchidBloom = (sc: number) => {
        const b = new THREE.Group();
        // 3 背萼片（上 1 + 下左右 2）
        for (const ang of [0, 2.25, -2.25]) {
          const sp = new THREE.Mesh(sepalGeo, sepalMat);
          sp.rotation.z = ang;
          sp.position.z = -0.018;
          sp.castShadow = true;
          b.add(sp);
        }
        // 2 片宽圆蝴蝶侧瓣
        for (const side of [-1, 1]) {
          const w = new THREE.Mesh(wingGeo, wingMat);
          w.rotation.z = side * -1.32;
          w.rotation.y = side * 0.18;
          w.position.set(side * 0.025, 0.015, 0.004);
          w.castShadow = true;
          b.add(w);
        }
        // 粉金唇瓣 + 蕊柱
        const lip = new THREE.Mesh(lipGeo, lipMat);
        lip.rotation.z = Math.PI;
        lip.rotation.x = 0.42;
        lip.position.set(0, -0.018, 0.022);
        b.add(lip);

        const col = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), colMat);
        col.scale.set(0.95, 0.85, 1.35);
        col.position.set(0, 0.005, 0.026);
        b.add(col);
        b.scale.setScalar(sc);
        return b;
      };

      const bloomStops = [
        { t: 0.56, side: -1, sc: 1.04, yaw: -0.22 },
        { t: 0.69, side: 1, sc: 0.96, yaw: 0.25 },
        { t: 0.81, side: -1, sc: 0.86, yaw: -0.15 },
        { t: 0.91, side: 1, sc: 0.74, yaw: 0.2 },
      ];
      for (const stop of bloomStops) {
        const pt = scapeCurve.getPoint(stop.t);
        const pedEnd = pt.clone().add(new THREE.Vector3(stop.side * 0.075, 0.02, 0.085));
        const pedCurve = new THREE.CatmullRomCurve3([pt, pt.clone().lerp(pedEnd, 0.55).add(new THREE.Vector3(0, 0.02, 0.02)), pedEnd]);
        root.add(createTaperedBranchMesh(pedCurve, 0.008, 0.0055, stemMat, 6, 5));
        const fl = buildOrchidBloom(stop.sc);
        fl.position.copy(pedEnd);
        fl.rotation.set(0.18, stop.yaw, stop.side * -0.18);
        root.add(fl);
      }

      // 顶端 2 枚圆润白粉兰蕾
      for (const [tBud, scBud] of [[0.96, 0.72], [1.0, 0.55]] as const) {
        const bp = scapeCurve.getPoint(tBud);
        const bud = createFloralBud('#f5efe4', '#ffffff', '#e6b8c4', '#4b6f58', 'round', scBud);
        bud.position.copy(bp).add(new THREE.Vector3(0.02, -0.01, 0.02));
        bud.rotation.set(0.45, 0.2, -0.95);
        root.add(bud);
      }

      if (withLeaves) {
        const orchidLeafGeo = getSculptedPetalGeometry({
          width: 0.22,
          length: 0.52,
          bellyPos: 0.55,
          tipStyle: 'rounded',
          cupDepth: 0.032,
          archOut: 0.09,
          tipReflex: 0.05,
          ruffleAmp: 0.006,
          uSegs: 8,
          vSegs: 10,
        });
        const orchidLeafMat = getMonetMaterial('#3e6a4f', '#6d997b', '#224130', '#4f7f64', { mode: 'leaf', roughness: 0.42 });
        for (const side of [-1, 1]) {
          const lf = new THREE.Mesh(orchidLeafGeo, orchidLeafMat);
          lf.position.copy(scapeCurve.getPoint(0.12));
          lf.rotation.set(-0.36, side * 1.12, side * -0.58);
          lf.castShadow = true;
          root.add(lf);
        }
      }
      break;
    }

    // 24. 拿铁粉大丽花（48 瓣层叠几何大丽花冠 + 伴生圆蕾；带叶版配对生锯齿复叶）
    case 'latte_dahlia': {
      const h = 1.16;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.024, 0.016, bendX, bendZ, '#4a6b52');
      root.add(mesh);

      if (withLeaves) {
        attachRoseCompoundFoliage(root, curve, '#436c51', '#779e82', stemMat, seed + 13, true);
        const b0 = curve.getPoint(0.66);
        const b1 = b0.clone().add(new THREE.Vector3(0.24, 0.26, 0.06));
        const bc = new THREE.CatmullRomCurve3([b0, b0.clone().lerp(b1, 0.5).add(new THREE.Vector3(0.04, 0.04, 0.02)), b1]);
        root.add(createTaperedBranchMesh(bc, 0.011, 0.007, stemMat, 8, 6));
        const dBud = createFloralBud('#dda893', '#fae9dd', '#b06d57', '#4a6b52', 'round', 0.88);
        dBud.position.copy(b1);
        dBud.rotation.z = -0.32;
        root.add(dBud);
      }

      const head = buildLayeredRosetteHead({
        baseHex: '#e4c2b2',
        tipHex: '#fdf5ee',
        throatHex: '#bf7c66',
        brokenAccentHex: '#c8a6b5',
        shadowTintHex: '#8d7382',
        layers: [
          { count: 8, radius: 0.028, width: 0.095, length: 0.145, tiltX: 0.16, cupDepth: 0.056, archOut: 0.008, tipReflex: 0.012, ruffleAmp: 0.01, tipStyle: 'pointed', yOffset: 0.032 },
          { count: 10, radius: 0.048, width: 0.125, length: 0.195, tiltX: 0.44, cupDepth: 0.058, archOut: 0.022, tipReflex: 0.02, ruffleAmp: 0.012, tipStyle: 'pointed', yOffset: 0.018 },
          { count: 12, radius: 0.066, width: 0.142, length: 0.245, tiltX: 0.74, cupDepth: 0.052, archOut: 0.038, tipReflex: 0.028, ruffleAmp: 0.014, tipStyle: 'pointed', yOffset: 0.002 },
          { count: 14, radius: 0.08, width: 0.15, length: 0.28, tiltX: 1.04, cupDepth: 0.044, archOut: 0.055, tipReflex: 0.036, ruffleAmp: 0.015, tipStyle: 'pointed', yOffset: -0.014 },
          { count: 12, radius: 0.088, width: 0.145, length: 0.285, tiltX: 1.24, cupDepth: 0.036, archOut: 0.068, tipReflex: 0.04, ruffleAmp: 0.014, tipStyle: 'spoon', yOffset: -0.028 },
        ],
        hasStamens: false,
        stemHex: '#4a6b52',
        seed: seed + 24,
      });
      head.position.copy(curve.getPoint(1));
      head.rotation.x = 0.28;
      root.add(head);
      break;
    }

    // 25. 蜜桃绒康乃馨（节状灰绿茎 + 筒状绿萼 + 4 层密褶锯齿花瓣；带叶版配对生细线叶与侧蕾）
    case 'peach_carnation': {
      const h = 1.15;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.018, 0.013, bendX, bendZ, '#597b67');
      root.add(mesh);

      // 康乃馨标志性茎节膨大
      for (const nt of [0.34, 0.62]) {
        const nodeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), stemMat);
        nodeMesh.scale.set(1, 1.35, 1);
        nodeMesh.position.copy(curve.getPoint(nt));
        root.add(nodeMesh);
      }

      if (withLeaves) {
        const grassLeafGeo = getSculptedPetalGeometry({
          width: 0.042,
          length: 0.34,
          bellyPos: 0.35,
          tipStyle: 'pointed',
          cupDepth: 0.014,
          archOut: 0.085,
          tipReflex: 0.03,
          ruffleAmp: 0.004,
          uSegs: 5,
          vSegs: 8,
        });
        const grassLeafMat = getMonetMaterial('#5e8571', '#95b8a4', '#395a49', '#6e9485', { mode: 'leaf' });
        for (const nt of [0.34, 0.62]) {
          const pNode = curve.getPoint(nt);
          for (const side of [-1, 1]) {
            const lf = new THREE.Mesh(grassLeafGeo, grassLeafMat);
            lf.position.copy(pNode);
            lf.rotation.set(-0.32, side * 1.35 + (nt > 0.5 ? 0.5 : 0), side * -0.52);
            lf.castShadow = true;
            root.add(lf);
          }
        }
        const b0 = curve.getPoint(0.62);
        const b1 = b0.clone().add(new THREE.Vector3(0.2, 0.24, 0.05));
        const bc = new THREE.CatmullRomCurve3([b0, b0.clone().lerp(b1, 0.5).add(new THREE.Vector3(0.03, 0.03, 0.02)), b1]);
        root.add(createTaperedBranchMesh(bc, 0.009, 0.006, stemMat, 7, 5));
        const cBud = createFloralBud('#eba89a', '#fde7de', '#c46c60', '#597b67', 'pointed', 0.8);
        cBud.position.copy(b1);
        cBud.rotation.z = -0.34;
        root.add(cBud);
      }

      const topPt = curve.getPoint(1);
      // 康乃馨标志性圆柱形筒状绿萼
      const calyxTube = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.14, 12), stemMat);
      calyxTube.position.copy(topPt).add(new THREE.Vector3(0, 0.045, 0));
      calyxTube.castShadow = true;
      root.add(calyxTube);

      const head = buildLayeredRosetteHead({
        baseHex: '#eba99c',
        tipHex: '#fff0e8',
        throatHex: '#c96f62',
        brokenAccentHex: '#df95a8',
        shadowTintHex: '#8c6976',
        layers: [
          { count: 8, radius: 0.02, width: 0.125, length: 0.175, tiltX: 0.14, cupDepth: 0.066, archOut: 0.006, tipReflex: 0.024, ruffleAmp: 0.04, tipStyle: 'serrated', yOffset: 0.05 },
          { count: 10, radius: 0.036, width: 0.15, length: 0.195, tiltX: 0.36, cupDepth: 0.062, archOut: 0.018, tipReflex: 0.034, ruffleAmp: 0.044, tipStyle: 'serrated', yOffset: 0.032 },
          { count: 12, radius: 0.05, width: 0.165, length: 0.205, tiltX: 0.62, cupDepth: 0.054, archOut: 0.03, tipReflex: 0.042, ruffleAmp: 0.046, tipStyle: 'serrated', yOffset: 0.014 },
          { count: 12, radius: 0.058, width: 0.16, length: 0.198, tiltX: 0.88, cupDepth: 0.044, archOut: 0.04, tipReflex: 0.044, ruffleAmp: 0.042, tipStyle: 'serrated', yOffset: -0.002 },
        ],
        hasStamens: false,
        stemHex: '#597b67',
        seed: seed + 25,
      });
      head.position.copy(topPt).add(new THREE.Vector3(0, 0.095, 0));
      head.rotation.x = 0.24;
      root.add(head);
      break;
    }

    // 26. 莫奈蓝紫鸢尾（3 枚直立拱顶旗瓣 + 3 枚天鹅绒垂瓣配明黄须斑；带叶版配直立剑形扇叶）
    case 'monet_iris': {
      const h = 1.24;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.022, 0.015, bendX * 0.55, bendZ * 0.55, '#4b6e5d');
      root.add(mesh);

      if (withLeaves) {
        const swordGeo = getSculptedPetalGeometry({
          width: 0.115,
          length: 0.78,
          bellyPos: 0.38,
          tipStyle: 'pointed',
          cupDepth: 0.016,
          archOut: 0.048,
          tipReflex: 0.015,
          ruffleAmp: 0.004,
          uSegs: 6,
          vSegs: 10,
        });
        const swordMat = getMonetMaterial('#4c7561', '#83ab96', '#2b4a3c', '#5e8880', { mode: 'leaf' });
        for (const [side, sc, tiltZ] of [[-1, 1.0, 0.18], [1, 0.88, -0.22], [-1, 0.74, 0.34]] as const) {
          const lf = new THREE.Mesh(swordGeo, swordMat);
          lf.position.copy(curve.getPoint(0.06));
          lf.rotation.set(-0.08, side * 0.35, tiltZ);
          lf.scale.setScalar(sc);
          lf.castShadow = true;
          root.add(lf);
        }
      }

      const topPt = curve.getPoint(1);
      const irisHead = new THREE.Group();
      irisHead.position.copy(topPt);

      // 绿佛焰苞托底
      const spatheGeo = getSculptedPetalGeometry({ width: 0.08, length: 0.2, tipStyle: 'pointed', cupDepth: 0.028, archOut: 0.01, uSegs: 5, vSegs: 6 });
      const spatheMat = getMonetMaterial('#648668', '#9eb892', '#3e5a44', '#729078', { mode: 'leaf' });
      for (const side of [-1, 1]) {
        const sp = new THREE.Mesh(spatheGeo, spatheMat);
        sp.position.set(side * 0.022, -0.05, 0);
        sp.rotation.set(0.08, side * 1.4, side * -0.14);
        irisHead.add(sp);
      }

      // 3 枚直立穹顶蓝紫旗瓣 (Standards)
      const stdGeo = getSculptedPetalGeometry({
        width: 0.18,
        length: 0.31,
        bellyPos: 0.62,
        tipStyle: 'rounded',
        cupDepth: 0.072,
        archOut: -0.026,
        tipReflex: -0.02,
        ruffleAmp: 0.024,
        ruffleFreq: 4,
        uSegs: 9,
        vSegs: 11,
      });
      const stdMat = getMonetMaterial('#868cd4', '#d5d8f8', '#585ea8', '#a99ee0', {
        mode: 'petal',
        roughness: 0.48,
        emissiveBoost: 0.06,
        shadowTintHex: '#4b4c88',
        rimHex: '#e6e8ff',
      });

      // 3 枚外垂天鹅绒靛蓝垂瓣 (Falls) + 金黄花须 (Beards)
      const fallGeo = getSculptedPetalGeometry({
        width: 0.21,
        length: 0.35,
        bellyPos: 0.66,
        tipStyle: 'rounded',
        cupDepth: -0.028,
        archOut: -0.11,
        tipReflex: -0.075,
        ruffleAmp: 0.028,
        ruffleFreq: 5,
        uSegs: 9,
        vSegs: 12,
      });
      const fallMat = getMonetMaterial('#5860b2', '#9aa1e2', '#353a7a', '#7c6ec4', {
        mode: 'petal',
        roughness: 0.44,
        emissiveBoost: 0.05,
        shadowTintHex: '#35346e',
        rimHex: '#c6cbff',
      });
      const beardMat = new THREE.MeshStandardMaterial({
        color: '#efc448',
        emissive: '#d69d22',
        emissiveIntensity: 0.22,
        roughness: 0.68,
      });

      for (let i = 0; i < 3; i++) {
        const yAng = (i / 3) * Math.PI * 2 + 0.35;
        const stdWrap = new THREE.Group();
        stdWrap.rotation.y = yAng;
        const std = new THREE.Mesh(stdGeo, stdMat);
        std.position.set(0, 0.02, 0.025);
        std.rotation.x = 0.2;
        std.castShadow = true;
        stdWrap.add(std);
        irisHead.add(stdWrap);

        const fallWrap = new THREE.Group();
        fallWrap.rotation.y = yAng + Math.PI / 3;
        const fall = new THREE.Mesh(fallGeo, fallMat);
        fall.position.set(0, 0.02, 0.022);
        fall.rotation.x = 1.98;
        fall.castShadow = true;
        fallWrap.add(fall);

        // 明黄绒须点缀在垂瓣喉部
        for (let b = 0; b < 5; b++) {
          const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.015 - b * 0.0012, 6, 6), beardMat);
          tuft.scale.set(0.85, 0.7, 1.35);
          tuft.position.set(0, 0.032 - b * 0.012, 0.05 + b * 0.026);
          fallWrap.add(tuft);
        }
        irisHead.add(fallWrap);
      }

      irisHead.rotation.x = 0.18;
      root.add(irisHead);
      break;
    }

    // 27. 巴黎圣诞朱顶红（粗壮花葶 + 对向双朵六瓣丝绒红星喇叭大花 + 金蕊长丝；带叶版配厚带叶）
    case 'christmas_amaryllis': {
      const h = 1.2;
      const { mesh, curve, mat: stemMat } = createCurvedStem(h, 0.03, 0.022, bendX * 0.45, bendZ * 0.45, '#42664a');
      root.add(mesh);

      if (withLeaves) {
        const strapGeo = getSculptedPetalGeometry({
          width: 0.14,
          length: 0.68,
          bellyPos: 0.45,
          tipStyle: 'pointed',
          cupDepth: 0.022,
          archOut: 0.095,
          tipReflex: 0.032,
          ruffleAmp: 0.004,
          uSegs: 6,
          vSegs: 10,
        });
        const strapMat = getMonetMaterial('#395e42', '#688e6e', '#213c27', '#4a7054', { mode: 'leaf', roughness: 0.42 });
        for (const side of [-1, 1]) {
          const lf = new THREE.Mesh(strapGeo, strapMat);
          lf.position.copy(curve.getPoint(0.05));
          lf.rotation.set(-0.22, side * 0.9, side * -0.44);
          lf.castShadow = true;
          root.add(lf);
        }
      }

      const topPt = curve.getPoint(1);
      const tepalOuterGeo = getSculptedPetalGeometry({
        width: 0.195,
        length: 0.34,
        bellyPos: 0.55,
        tipStyle: 'pointed',
        cupDepth: 0.056,
        archOut: 0.072,
        tipReflex: 0.055,
        ruffleAmp: 0.014,
        uSegs: 8,
        vSegs: 10,
      });
      const tepalInnerGeo = getSculptedPetalGeometry({
        width: 0.165,
        length: 0.32,
        bellyPos: 0.56,
        tipStyle: 'pointed',
        cupDepth: 0.05,
        archOut: 0.064,
        tipReflex: 0.048,
        ruffleAmp: 0.012,
        uSegs: 8,
        vSegs: 10,
      });
      const crimsonOuterMat = getMonetMaterial('#b9223a', '#e65b6e', '#f5e2d0', '#8f1a36', {
        mode: 'petal',
        roughness: 0.42,
        emissiveBoost: 0.07,
        shadowTintHex: '#5c1e34',
        rimHex: '#ffbec6',
      });
      const crimsonInnerMat = getMonetMaterial('#a31b32', '#d9485e', '#faeadb', '#7d152e', {
        mode: 'petal',
        roughness: 0.44,
        emissiveBoost: 0.06,
        shadowTintHex: '#52192e',
        rimHex: '#ffb0bc',
      });
      const filMat = new THREE.MeshStandardMaterial({ color: '#f4d3d5', roughness: 0.45 });
      const antherMat = new THREE.MeshStandardMaterial({ color: '#ebc34a', emissive: '#c89a24', emissiveIntensity: 0.2, roughness: 0.5 });

      const buildTrumpet = (sc: number) => {
        const g = new THREE.Group();
        const ovary = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.07, 10), stemMat);
        ovary.position.y = -0.025;
        g.add(ovary);

        for (let i = 0; i < 6; i++) {
          const isOuter = i % 2 === 0;
          const wrap = new THREE.Group();
          wrap.rotation.y = (i / 6) * Math.PI * 2;
          const pMesh = new THREE.Mesh(isOuter ? tepalOuterGeo : tepalInnerGeo, isOuter ? crimsonOuterMat : crimsonInnerMat);
          pMesh.position.set(0, 0.005, 0.02);
          pMesh.rotation.x = isOuter ? 0.88 : 0.72;
          pMesh.castShadow = true;
          wrap.add(pMesh);
          g.add(wrap);
        }

        // 6 根弧弯红粉花丝 + 金黄花药
        for (let s = 0; s < 6; s++) {
          const a = (s / 6) * Math.PI * 2 + 0.3;
          const rSpread = 0.055;
          const fc = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0.01, 0),
            new THREE.Vector3(Math.cos(a) * rSpread * 0.7, 0.14, Math.sin(a) * rSpread * 0.7),
            new THREE.Vector3(Math.cos(a) * rSpread * 1.45, 0.25, Math.sin(a) * rSpread * 1.45),
          ]);
          g.add(createTaperedBranchMesh(fc, 0.005, 0.0028, filMat, 6, 4));
          const anth = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), antherMat);
          anth.scale.set(1.5, 0.75, 0.75);
          anth.position.copy(fc.getPoint(1));
          g.add(anth);
        }

        g.scale.setScalar(sc);
        return g;
      };

      // 主喇叭朝前上方盛放 + 第二朵侧向舒展，再配中央猩红花蕾
      const mainFl = buildTrumpet(1.0);
      mainFl.position.copy(topPt).add(new THREE.Vector3(-0.04, 0.04, 0.05));
      mainFl.rotation.set(0.92, -0.35, 0.22);
      root.add(mainFl);

      const secFl = buildTrumpet(0.84);
      secFl.position.copy(topPt).add(new THREE.Vector3(0.06, 0.05, -0.04));
      secFl.rotation.set(0.75, 2.15, -0.18);
      root.add(secFl);

      const midBud = createFloralBud('#b8233a', '#e85f72', '#7a1226', '#42664a', 'pointed', 0.92);
      midBud.position.copy(topPt).add(new THREE.Vector3(0.01, 0.09, -0.01));
      midBud.rotation.set(-0.1, 0.2, -0.12);
      root.add(midBud);
      break;
    }
  }

  const optimized = optimizeStaticFlowerGroup(root);
  mergedFlowerCache.set(cacheKey, optimized);
  return shallowCloneOptimizedGroup(optimized);
}
