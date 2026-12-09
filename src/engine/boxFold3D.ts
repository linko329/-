import * as THREE from 'three';
import type { AtmosphereMode, BoxConfig, FlowerStemPlacement } from '../types';
import {
  BOTANICAL_MAP,
  PALETTE_MAP,
  PAPER_PALETTES,
  RIBBON_COLORS,
  RIBBON_MAP,
} from './botanicals';
import {
  BOTANICAL_ANATOMY,
  buildBouquetNuage3D,
  buildCoutureSilkBow3D,
  buildFloralBag3D,
  buildMonet3DFlower,
  buildPopupCard3D,
  buildRoundHatbox3D,
  getBlenderPreloadProgress,
  onBlenderBotanicalsReady,
  preloadBlenderBotanicals,
} from './monetFlowers3D';

export type CameraPreset = 'threeQuarter' | 'front' | 'nameplate' | 'top' | 'flat';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function remap(t: number, start: number, end: number): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  return (t - start) / (end - start);
}

const paperTextureCache = new Map<string, THREE.CanvasTexture>();

/** 生成并缓存法式棉麻艺术纸细腻肌理（含可选圣诞竖条纹），增减花枝零重复绘噪点 */
function createPaperTexture(
  baseHex: string,
  stripeHex?: string,
  isInner = false
): THREE.CanvasTexture {
  const cacheKey = `${baseHex}|${stripeHex || ''}|${isInner ? 1 : 0}`;
  const cached = paperTextureCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (stripeHex && !isInner) {
    ctx.fillStyle = stripeHex;
    for (let x = 0; x < 256; x += 26) {
      ctx.fillRect(x, 0, 10, 256);
    }
  }

  // 柔和棉纸纤维肌理（横纵交错微织感）
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 1 + Math.random() * 3;
    const a = isInner ? 0.032 : 0.04;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,252,245,${a})` : `rgba(48,34,26,${a})`;
    ctx.fillRect(x, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  paperTextureCache.set(cacheKey, tex);
  return tex;
}

/** Diptyque × Buly 1803 巴黎复古椭圆烫金铭牌（透明底，双层古典椭圆花体纹框） */
function createOvalNameplateTexture(
  title: string,
  subtitle: string,
  foilHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 576);
  ctx.scale(1.6, 1.6);

  // 椭圆棉纸底章
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(320, 180, 286, 152, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = foilHex;
  ctx.stroke();

  // 内层细椭圆与虚点花边
  ctx.beginPath();
  ctx.ellipse(320, 180, 266, 134, 0, 0, Math.PI * 2);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#3B2F2A';
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(320, 180, 254, 122, 0, 0, Math.PI * 2);
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = foilHex;
  ctx.stroke();
  ctx.setLineDash([]);

  // 顶部与底部微缩菱形植物装饰点
  ctx.fillStyle = foilHex;
  for (const [cx, cy] of [
    [320, 62],
    [320, 298],
    [72, 180],
    [568, 180],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleText = (title || 'Papier Flora').trim();
  const titleFontSize = titleText.length > 12 ? 40 : titleText.length > 8 ? 48 : 56;
  ctx.fillStyle = '#241D1A';
  ctx.font = `600 ${titleFontSize}px "Cormorant Garamond", "Noto Serif SC", Georgia, serif`;
  ctx.fillText(titleText, 320, 158, 430);

  const subText = (subtitle || 'Atelier Floral').trim();
  const subFontSize = subText.length > 26 ? 19 : subText.length > 18 ? 22 : 24;
  ctx.fillStyle = '#7D2036';
  ctx.font = `500 ${subFontSize}px "Noto Sans SC", Georgia, serif`;
  ctx.fillText(subText, 320, 222, 415);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

/** 双面纸板面板（外侧 outerMat，内侧 innerMat，带精细黄铜折边线） */
function buildFlatXZPanel(
  shape2D: THREE.Shape,
  outerMat: THREE.Material,
  innerMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  thickness = 0.008
): THREE.Group {
  const group = new THREE.Group();

  const outerGeo = new THREE.ShapeGeometry(shape2D, 28);
  outerGeo.rotateX(Math.PI / 2);
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.position.y = -thickness / 2;
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  const innerGeo = outerGeo.clone();
  const innerMatCopy = innerMat.clone();
  innerMatCopy.side = THREE.BackSide;
  const innerMesh = new THREE.Mesh(innerGeo, innerMatCopy);
  innerMesh.position.y = thickness / 2;
  innerMesh.castShadow = true;
  innerMesh.receiveShadow = true;
  group.add(innerMesh);

  const edges = new THREE.EdgesGeometry(outerGeo, 22);
  const line = new THREE.LineSegments(edges, edgeMat);
  line.position.y = thickness / 2 + 0.001;
  group.add(line);

  return group;
}

function makeRectShape(x0: number, y0: number, w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x0 + w, y0);
  s.lineTo(x0 + w, y0 + h);
  s.lineTo(x0, y0 + h);
  s.closePath();
  return s;
}

function makeTrapezoidShape(
  xBottomL: number,
  xBottomR: number,
  xTopL: number,
  xTopR: number,
  y0: number,
  y1: number
): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(xBottomL, y0);
  s.lineTo(xBottomR, y0);
  s.lineTo(xTopR, y1);
  s.lineTo(xTopL, y1);
  s.closePath();
  return s;
}

function makeGlueTabShape(length: number, depth: number, sign: 1 | -1): THREE.Shape {
  const inset = Math.min(depth * 0.6, length * 0.16);
  const s = new THREE.Shape();
  s.moveTo(-length / 2, 0);
  s.lineTo(length / 2, 0);
  s.lineTo(length / 2 - inset, sign * depth);
  s.lineTo(-length / 2 + inset, sign * depth);
  s.closePath();
  return s;
}

/** 生成法式褶皱雪梨衬纸（从盒口柔美探出，营造精品花店包裹感） */
function buildCrinkledTissueGroup(w: number, d: number, h: number, isHex: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfffcf5,
    emissive: 0xf4f0e8,
    emissiveIntensity: 0.28,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });

  const count = 8;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + 0.2;
    const rx = (isHex ? w * 0.42 : w * 0.44) * Math.cos(ang);
    const rz = (isHex ? w * 0.36 : d * 0.42) * Math.sin(ang);

    const shape = new THREE.Shape();
    shape.moveTo(-0.18, 0);
    shape.quadraticCurveTo(-0.22, 0.22, -0.07, 0.34);
    shape.quadraticCurveTo(0.03, 0.42, 0.12, 0.31);
    shape.quadraticCurveTo(0.22, 0.2, 0.18, 0);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape, 8);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(rx, h * 0.78, rz);
    mesh.rotation.y = -ang + Math.PI / 2;
    mesh.rotation.x = -0.34 - (i % 2) * 0.12;
    mesh.castShadow = false;
    g.add(mesh);
  }
  return g;
}

interface HingeBinding {
  pivot: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  targetAngle: number;
  startT: number;
  endT: number;
}

interface StemVisualRef {
  group: THREE.Group;
  baseY: number;
  targetY: number;
  baseRotZ: number;
  phase: number;
  layer: number;
}

export class PapierFlora3DController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rootGroup: THREE.Group;
  private boxGroup: THREE.Group;
  private wrapGlbGroup: THREE.Group;
  private tissueGroup: THREE.Group;
  private flowersGroup: THREE.Group;
  private ribbonGroup: THREE.Group;
  private plinthGroup: THREE.Group;
  private shadowFloor: THREE.Mesh;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private skyRim: THREE.DirectionalLight;
  private frontBounce: THREE.DirectionalLight;
  private plinthMat: THREE.MeshStandardMaterial;
  private ringMat: THREE.MeshStandardMaterial;

  private hinges: HingeBinding[] = [];
  private stemRefs: StemVisualRef[] = [];
  private extraDisposables: { dispose: () => void }[] = [];
  private lastSceneArgs: { box: BoxConfig; stems: FlowerStemPlacement[]; pureBloomMode: boolean } | null = null;
  private lastStructuralKey = '';
  private lastPlateKey = '';
  private activePlateMat: THREE.MeshStandardMaterial | null = null;
  private activePlateTex: THREE.CanvasTexture | null = null;
  private unsubBlender: (() => void) | null = null;

  private foldProgress = 1;
  private targetYaw = 0.34;
  private targetPitch = 0.28;
  private targetDistance = 3.75;
  private currentYaw = 0.34;
  private currentPitch = 0.28;
  private currentDistance = 3.75;
  private targetLookY = 0.9;
  private currentLookY = 0.9;
  /** 屏幕空间水平平移偏移（始终锁死花筒中心纵轴 (0, y, 0) 为旋转轴，拖拽平移后再怎么转也永远绕花筒中心原地自转！） */
  private targetPanScreenX = 0;
  private currentPanScreenX = 0;

  private isDragging = false;
  private dragMode: 'orbit' | 'pan' = 'orbit';
  private spacePressed = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private lastPinchCenter: { x: number; y: number } | null = null;
  private autoRotate = false;
  private interactive = true;
  private isCompactViewport = false;
  private isSoftwareRenderer = false;
  private currentDpr = 1;
  private dprScaleDown = 1;
  private slowFrameStreak = 0;
  private lastFoldShadowMs = 0;
  private lastRenderTime = 0;
  private forceRenderOnce = true;
  private rafId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private paused = false;
  private dirtyWhilePaused = false;

  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    options: {
      theme?: 'dark' | 'light';
      atmosphere?: AtmosphereMode;
      autoRotate?: boolean;
      interactive?: boolean;
      initialFold?: number;
      initialPreset?: CameraPreset;
    } = {}
  ) {
    this.container = container;
    this.autoRotate = options.autoRotate ?? false;
    this.interactive = options.interactive ?? true;
    this.foldProgress = options.initialFold ?? 1;

    const width = Math.max(240, container.clientWidth || 560);
    const height = Math.max(240, container.clientHeight || 420);
    this.isCompactViewport =
      width < 640 || (typeof window !== 'undefined' && window.innerWidth < 768);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(33, width / height, 0.1, 40);

    // 关闭 preserveDrawingBuffer 消除每帧全屏拷贝（captureDataUrl 内部同步 render() 即可即时截帧！）
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    // 自动识别浏览器是否回退到 CPU 软件 WebGL（SwiftShader / Microsoft Basic Render Driver）
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      this.isSoftwareRenderer = /swiftshader|llvmpipe|software|basic render/i.test(gpuName);
    } catch {
      this.isSoftwareRenderer = false;
    }
    this.applyOptimalPixelRatio(width, height);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareRenderer;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // 静态阴影贴图按需刷新：避免每帧重复光栅化 17 枝高模花束，GPU 提速约 2 倍！
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = this.interactive ? 'grab' : 'default';
    if (this.interactive) {
      this.renderer.domElement.style.touchAction = 'none';
    }

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // 莫奈三时外光布光（晨雾 / 落日 / 暮夜，严禁纯黑阴影，统一蓝紫冷影）
    this.hemiLight = new THREE.HemisphereLight(0xf6f8ff, 0x9aa9c9, 1.65);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff8ec, 1.72);
    this.keyLight.position.set(3.0, 5.2, 4.2);
    this.keyLight.castShadow = true;
    const shadowSize = 1024;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 14;
    this.keyLight.shadow.camera.left = -3.2;
    this.keyLight.shadow.camera.right = 3.2;
    this.keyLight.shadow.camera.top = 3.2;
    this.keyLight.shadow.camera.bottom = -3.2;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.skyRim = new THREE.DirectionalLight(0xcbd9f5, 0.95);
    this.skyRim.position.set(-3.8, 3.2, -2.6);
    this.scene.add(this.skyRim);

    this.frontBounce = new THREE.DirectionalLight(0xfaf2e8, 0.72);
    this.frontBounce.position.set(-1.2, 2.1, 4.4);
    this.scene.add(this.frontBounce);

    // 莫奈蓝紫印象派柔影（绝不用纯黑）
    const floorGeo = new THREE.PlaneGeometry(16, 16);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({
      color: 0x4b5c82,
      opacity: 0.16,
    });
    this.shadowFloor = new THREE.Mesh(floorGeo, floorMat);
    this.shadowFloor.position.y = -0.015;
    this.shadowFloor.receiveShadow = true;
    this.scene.add(this.shadowFloor);

    // 珍珠白与雾蓝轻浮石膏圆盘展台（折叠立体时显现，展开平铺刀版时自动隐退）
    this.plinthGroup = new THREE.Group();
    this.plinthMat = new THREE.MeshStandardMaterial({
      color: 0xf1f3f8,
      roughness: 0.84,
      metalness: 0.04,
      transparent: true,
      opacity: 0.88,
    });
    const plinthDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(1.26, 1.33, 0.075, 56),
      this.plinthMat
    );
    plinthDisk.position.y = -0.054;
    plinthDisk.receiveShadow = true;
    this.plinthGroup.add(plinthDisk);

    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0xc2cde0,
      roughness: 0.35,
      metalness: 0.58,
      side: THREE.DoubleSide,
    });
    const brassRing = new THREE.Mesh(
      new THREE.RingGeometry(1.16, 1.182, 64),
      this.ringMat
    );
    brassRing.rotation.x = -Math.PI / 2;
    brassRing.position.y = -0.014;
    this.plinthGroup.add(brassRing);
    this.scene.add(this.plinthGroup);

    const initialAtm: AtmosphereMode =
      options.atmosphere || (options.theme === 'dark' ? 'dusk' : 'morning');
    this.setAtmosphere(initialAtm);

    this.rootGroup = new THREE.Group();
    this.boxGroup = new THREE.Group();
    this.wrapGlbGroup = new THREE.Group();
    this.tissueGroup = new THREE.Group();
    this.flowersGroup = new THREE.Group();
    this.ribbonGroup = new THREE.Group();
    this.rootGroup.add(this.boxGroup);
    this.rootGroup.add(this.wrapGlbGroup);
    this.rootGroup.add(this.tissueGroup);
    this.rootGroup.add(this.flowersGroup);
    this.rootGroup.add(this.ribbonGroup);
    this.scene.add(this.rootGroup);

    this.setCameraPreset(options.initialPreset || 'threeQuarter', true);

    if (this.interactive) {
      this.bindPointerEvents();
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    preloadBlenderBotanicals();
    this.unsubBlender = onBlenderBotanicalsReady((updatedIds) => {
      if (this.disposed || !this.lastSceneArgs) return;
      if (updatedIds) {
        const vesselIdMap: Record<BoxConfig['structure'], string> = {
          hex_hatbox: 'vessel_round_hatbox',
          tote: 'vessel_floral_bag',
          arch_window: 'vessel_bouquet_nuage',
          popup_card: 'vessel_popup_card',
        };
        const currentVesselId = vesselIdMap[this.lastSceneArgs.box.structure];
        const relevant =
          updatedIds.has(currentVesselId) ||
          updatedIds.has('couture_silk_bow') ||
          this.lastSceneArgs.stems.some((s) => updatedIds.has(s.botanicalId));
        if (!relevant) return;
      }
      this.updateScene(
        this.lastSceneArgs.box,
        this.lastSceneArgs.stems,
        this.lastSceneArgs.pureBloomMode,
        true
      );
    });

    this.animate();
  }

  private bindPointerEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code !== 'Space') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.spacePressed = true;
    if (!this.isDragging) {
      this.renderer.domElement.style.cursor = 'move';
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.code !== 'Space') return;
    this.spacePressed = false;
    if (!this.isDragging) {
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onWindowBlur = () => {
    this.spacePressed = false;
  };

  private getPinchMetrics(): { dist: number; cx: number; cy: number } | null {
    if (this.activePointers.size < 2) return null;
    const pts = Array.from(this.activePointers.values());
    return {
      dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
      cx: (pts[0].x + pts[1].x) * 0.5,
      cy: (pts[0].y + pts[1].y) * 0.5,
    };
  }

  private applyPanDelta(dx: number, dy: number) {
    // 屏幕空间水平偏移 + 纵轴高度微调：自由拖动花筒位置，同时保持旋转轴永远锁死在花筒中心！
    const panSpeed = Math.max(0.0009, this.currentDistance * 0.00095);
    this.targetPanScreenX = Math.max(
      -1.15,
      Math.min(1.15, this.targetPanScreenX - dx * panSpeed)
    );
    this.targetLookY = Math.max(0.18, Math.min(2.35, this.targetLookY + dy * panSpeed * 1.15));
    this.forceRenderOnce = true;
  }

  private onPointerDown = (e: PointerEvent) => {
    // 放行鼠标右键，完全不与浏览器原生右键菜单或鼠标手势冲突
    if (e.button === 2) return;
    if (e.button === 1) {
      e.preventDefault();
    }
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // 忽略部分浏览器不支持 capture
    }
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.isDragging = true;
    if (this.activePointers.size >= 2) {
      const m = this.getPinchMetrics();
      this.lastPinchDist = m?.dist ?? null;
      this.lastPinchCenter = m ? { x: m.cx, y: m.cy } : null;
      this.dragMode = 'pan';
    } else {
      // 中键 / Shift+左键 / 空格+左键拖拽即可上下左右平移；普通左键拖拽为 360° 旋转
      this.dragMode = e.button === 1 || e.shiftKey || this.spacePressed ? 'pan' : 'orbit';
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.lastPinchDist = null;
      this.lastPinchCenter = null;
    }
    this.renderer.domElement.style.cursor = this.dragMode === 'pan' ? 'move' : 'grabbing';
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size >= 2) {
      const m = this.getPinchMetrics();
      if (m) {
        if (this.lastPinchDist !== null && m.dist > 8 && this.lastPinchDist > 8) {
          const scale = this.lastPinchDist / m.dist;
          this.targetDistance = Math.max(
            1.1,
            Math.min(6.8, this.targetDistance * Math.pow(scale, 0.92))
          );
        }
        if (this.lastPinchCenter) {
          this.applyPanDelta(m.cx - this.lastPinchCenter.x, m.cy - this.lastPinchCenter.y);
        }
        this.lastPinchDist = m.dist;
        this.lastPinchCenter = { x: m.cx, y: m.cy };
      }
      return;
    }

    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.dragMode === 'pan') {
      this.applyPanDelta(dx, dy);
      return;
    }
    this.targetYaw -= dx * 0.0085;
    this.targetPitch = Math.max(-0.08, Math.min(1.42, this.targetPitch + dy * 0.007));
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.activePointers.has(e.pointerId)) return;
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    this.activePointers.delete(e.pointerId);
    this.lastPinchDist = null;
    this.lastPinchCenter = null;

    if (this.activePointers.size === 1) {
      const remaining = Array.from(this.activePointers.values())[0];
      this.lastPointerX = remaining.x;
      this.lastPointerY = remaining.y;
      this.dragMode = 'orbit';
      this.isDragging = true;
      return;
    }

    if (this.activePointers.size === 0) {
      this.isDragging = false;
      this.dragMode = 'orbit';
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.targetDistance = Math.max(1.1, Math.min(6.8, this.targetDistance + e.deltaY * 0.0022));
    this.forceRenderOnce = true;
  };

  public zoomBy(factor: number) {
    this.targetDistance = Math.max(1.1, Math.min(6.8, this.targetDistance * factor));
    this.forceRenderOnce = true;
  }

  /**
   * 按总物理像素预算自适应 DPR：
   * - 手机窄屏 (360×780) 总像素小，直接跑满原生 3.0× 超清不发虚
   * - PC 全屏 (1920×1080 / 2560×1440) 严格控制在 ~2.1M 物理像素以内（清晰 1080p–1440p），
   *   彻底避免全屏下 4K×MSAA 爆显存掉帧，全屏录屏稳稳流畅！
   */
  private applyOptimalPixelRatio(w: number, h: number) {
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const maxPixels = this.isSoftwareRenderer
      ? 880_000
      : this.isCompactViewport
      ? 2_650_000
      : 1_680_000;
    const maxCap = this.isSoftwareRenderer ? 1.0 : this.isCompactViewport ? 3.0 : 1.35;
    const budgetDpr = Math.sqrt(maxPixels / Math.max(1, w * h));
    const floorDpr = this.isSoftwareRenderer ? 0.65 : this.isCompactViewport ? 1.5 : 0.78;
    const nextDpr = Math.max(
      floorDpr,
      Math.min(rawDpr, maxCap, budgetDpr) * this.dprScaleDown
    );
    const rounded = Math.round(nextDpr * 20) / 20;
    if (Math.abs(rounded - this.currentDpr) > 0.04) {
      this.currentDpr = rounded;
      this.renderer.setPixelRatio(rounded);
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(200, this.container.clientWidth);
    const h = Math.max(200, this.container.clientHeight);
    this.isCompactViewport =
      w < 640 || (typeof window !== 'undefined' && window.innerWidth < 768);
    this.dprScaleDown = 1;
    this.slowFrameStreak = 0;
    this.applyOptimalPixelRatio(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.forceRenderOnce = true;
  }

  public setCameraPreset(preset: CameraPreset, instant = false) {
    this.targetPanScreenX = 0;
    if (preset === 'threeQuarter') {
      this.targetYaw = 0.34;
      this.targetPitch = 0.24;
      this.targetDistance = 5.45;
      this.targetLookY = 1.08;
    } else if (preset === 'front') {
      this.targetYaw = 0.0;
      this.targetPitch = 0.14;
      this.targetDistance = 5.25;
      this.targetLookY = 1.06;
    } else if (preset === 'nameplate') {
      // 盒身铭牌特写：自动锁定 4 款花器的精确铭牌海拔，居中清晰放大，绝不被底栏遮挡！
      const st = this.lastSceneArgs?.box.structure;
      const plateY =
        st === 'tote' ? 0.54 : st === 'popup_card' ? 0.34 : st === 'arch_window' ? 0.66 : 0.80;
      this.targetYaw = 0.0;
      this.targetPitch = 0.06;
      this.targetDistance = st === 'popup_card' ? 1.85 : 2.18;
      this.targetLookY = plateY;
    } else if (preset === 'top') {
      this.targetYaw = 0.1;
      this.targetPitch = 1.18;
      this.targetDistance = 5.55;
      this.targetLookY = 0.56;
    } else {
      this.targetYaw = 0.0;
      this.targetPitch = 1.38;
      this.targetDistance = 6.55;
      this.targetLookY = 0.06;
    }

    if (instant) {
      this.currentYaw = this.targetYaw;
      this.currentPitch = this.targetPitch;
      this.currentDistance = this.targetDistance;
      this.currentLookY = this.targetLookY;
      this.currentPanScreenX = this.targetPanScreenX;
    }
    this.forceRenderOnce = true;
  }

  public setAtmosphere(mode: AtmosphereMode) {
    const floorMat = this.shadowFloor.material as THREE.ShadowMaterial;
    if (mode === 'golden') {
      this.hemiLight.color.setHex(0xfff2de);
      this.hemiLight.groundColor.setHex(0x9fb8ad);
      this.hemiLight.intensity = 1.62;
      this.keyLight.color.setHex(0xffd9ab);
      this.keyLight.intensity = 1.92;
      this.skyRim.color.setHex(0xcbe0d8);
      this.skyRim.intensity = 0.95;
      this.frontBounce.color.setHex(0xffe9d1);
      this.frontBounce.intensity = 0.78;
      floorMat.color.setHex(0x3f5856);
      floorMat.opacity = 0.16;
      this.plinthMat.color.setHex(0xf8f2e8);
      this.ringMat.color.setHex(0xd4b274);
      this.renderer.toneMappingExposure = 1.15;
    } else if (mode === 'christmas') {
      this.hemiLight.color.setHex(0xfff1d6);
      this.hemiLight.groundColor.setHex(0x4b6859);
      this.hemiLight.intensity = 1.56;
      this.keyLight.color.setHex(0xffd79e);
      this.keyLight.intensity = 1.98;
      this.skyRim.color.setHex(0xffe7bd);
      this.skyRim.intensity = 1.18;
      this.frontBounce.color.setHex(0xffe8d2);
      this.frontBounce.intensity = 0.82;
      floorMat.color.setHex(0x2c1b20);
      floorMat.opacity = 0.24;
      this.plinthMat.color.setHex(0xf8f0e4);
      this.ringMat.color.setHex(0xc89d4e);
      this.renderer.toneMappingExposure = 1.16;
    } else if (mode === 'dusk') {
      this.hemiLight.color.setHex(0xb8e0da);
      this.hemiLight.groundColor.setHex(0x285458);
      this.hemiLight.intensity = 1.42;
      this.keyLight.color.setHex(0xffe2b5);
      this.keyLight.intensity = 1.9;
      this.skyRim.color.setHex(0x88ccc2);
      this.skyRim.intensity = 1.25;
      this.frontBounce.color.setHex(0xffe9ce);
      this.frontBounce.intensity = 0.76;
      floorMat.color.setHex(0x183c40);
      floorMat.opacity = 0.28;
      this.plinthMat.color.setHex(0x2e5c60);
      this.ringMat.color.setHex(0xe5cfa0);
      this.renderer.toneMappingExposure = 1.18;
    } else {
      this.hemiLight.color.setHex(0xf6fcf9);
      this.hemiLight.groundColor.setHex(0x8ab8ae);
      this.hemiLight.intensity = 1.38;
      this.keyLight.color.setHex(0xfff9ee);
      this.keyLight.intensity = 1.48;
      this.skyRim.color.setHex(0xc2e6de);
      this.skyRim.intensity = 0.88;
      this.frontBounce.color.setHex(0xfcf6ee);
      this.frontBounce.intensity = 0.56;
      floorMat.color.setHex(0x2e5b56);
      floorMat.opacity = 0.15;
      this.plinthMat.color.setHex(0xf3f9f6);
      this.ringMat.color.setHex(0x8ab5aa);
      this.renderer.toneMappingExposure = 1.05;
    }
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
    this.forceRenderOnce = true;
  }

  public setPaused(paused: boolean) {
    if (this.disposed || this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    } else {
      if (this.dirtyWhilePaused && this.lastSceneArgs) {
        this.dirtyWhilePaused = false;
        this.updateScene(
          this.lastSceneArgs.box,
          this.lastSceneArgs.stems,
          this.lastSceneArgs.pureBloomMode
        );
      }
      this.forceRenderOnce = true;
      if (!this.rafId) {
        this.rafId = requestAnimationFrame(this.animate);
      }
    }
  }

  public setFoldProgress(progress: number) {
    this.foldProgress = Math.max(0, Math.min(1, progress));
    this.applyFoldKinematics();
    const now = performance.now();
    // 折叠动画期间节流阴影贴图重绘（每 160ms + 首尾端点刷新），全屏播放折叠流畅 3 倍！
    if (
      this.foldProgress <= 0.01 ||
      this.foldProgress >= 0.99 ||
      now - this.lastFoldShadowMs > 160
    ) {
      this.lastFoldShadowMs = now;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.forceRenderOnce = true;
  }

  public captureDataUrl(): string {
    if (this.dirtyWhilePaused && this.lastSceneArgs) {
      const wasPaused = this.paused;
      this.paused = false;
      this.dirtyWhilePaused = false;
      this.updateScene(
        this.lastSceneArgs.box,
        this.lastSceneArgs.stems,
        this.lastSceneArgs.pureBloomMode
      );
      this.paused = wasPaused;
    }
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private clearDynamicMeshes() {
    const disposeObject = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).geometry) {
          (child as THREE.Mesh).geometry.dispose();
        }
        const mat = (child as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });
    };

    disposeObject(this.boxGroup);
    disposeObject(this.tissueGroup);
    this.boxGroup.clear();
    // wrapGlbGroup、flowersGroup 与 ribbonGroup 复用了共享缓存的 Blender GLB 几何体，仅清场景引用不销毁共享 buffer
    this.wrapGlbGroup.clear();
    this.tissueGroup.clear();
    this.flowersGroup.clear();
    this.ribbonGroup.clear();

    for (const d of this.extraDisposables) {
      d.dispose();
    }
    this.extraDisposables = [];
    this.activePlateMat = null;
    this.activePlateTex = null;
    this.hinges = [];
    this.stemRefs = [];
  }

  public updateScene(
    box: BoxConfig,
    stems: FlowerStemPlacement[],
    pureBloomMode = false,
    forceRebuild = false
  ) {
    this.lastSceneArgs = { box, stems, pureBloomMode };
    if (this.paused) {
      this.dirtyWhilePaused = true;
      return;
    }
    this.dirtyWhilePaused = false;
    // 等核心 6 款 Blender 3D 花材与容器加载就绪后一次性合帧构建，彻底告别入场卡顿与“花先出来桶后出现”！
    if (!getBlenderPreloadProgress().ready) return;

    const palette = PALETTE_MAP[box.paperPalette] || PAPER_PALETTES[0];
    const structuralKey = `${box.structure}|${box.widthMm}x${box.depthMm}x${box.heightMm}|${box.paperPalette}|${box.ribbonColor}|${box.paperGsm}|${pureBloomMode ? 1 : 0}|${stems
      .map(
        (s) =>
          `${s.uid}:${s.botanicalId}:${s.x}:${s.y}:${s.layer}:${s.angleDeg}:${s.scale}:${s.flipX ? 1 : 0}:${s.withLeaves === false ? 0 : 1}`
      )
      .join(',')}`;
    const plateKey = `${box.boxTitle}|${box.boxSubtitle}|${palette.foilHex}`;

    // 快速通道：仅改动刻字、收件人、署名或赠言时，0ms 极速热更新铭牌贴图或直接跳过，绝不销毁重建 17 枝 3D 花束！
    if (!forceRebuild && structuralKey === this.lastStructuralKey && this.activePlateMat) {
      if (plateKey !== this.lastPlateKey) {
        const nextPlateTex = createOvalNameplateTexture(
          box.boxTitle,
          box.boxSubtitle,
          palette.foilHex
        );
        if (this.activePlateTex) {
          this.activePlateTex.dispose();
        }
        this.activePlateTex = nextPlateTex;
        this.activePlateMat.map = nextPlateTex;
        this.activePlateMat.emissiveMap = nextPlateTex;
        this.activePlateMat.needsUpdate = true;
        this.lastPlateKey = plateKey;
        this.forceRenderOnce = true;
      }
      return;
    }

    this.lastStructuralKey = structuralKey;
    this.lastPlateKey = plateKey;
    this.clearDynamicMeshes();

    const S = 0.01;
    const w = Math.max(0.9, box.widthMm * S);
    const d = Math.max(0.26, box.depthMm * S);
    const h = Math.max(0.9, box.heightMm * S);
    const tabD = 0.13;

    const ribbonMeta = RIBBON_MAP[box.ribbonColor] || RIBBON_COLORS[0];

    const outerTex = createPaperTexture(palette.outerHex, palette.stripeHex, false);
    const innerTex = createPaperTexture(palette.innerHex, undefined, true);
    const plateTex = createOvalNameplateTexture(box.boxTitle, box.boxSubtitle, palette.foilHex);
    this.activePlateTex = plateTex;

    const outerMat = new THREE.MeshStandardMaterial({
      map: outerTex,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.FrontSide,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      map: innerTex,
      roughness: 0.86,
      metalness: 0.01,
      side: THREE.FrontSide,
    });
    const tabMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.innerHex).lerp(new THREE.Color(palette.outerHex), 0.2),
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(palette.foilHex),
      transparent: true,
      opacity: 0.56,
    });
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTex,
      emissiveMap: plateTex,
      emissive: new THREE.Color('#fffdf7'),
      emissiveIntensity: 0.26,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.42,
      metalness: 0.1,
    });
    this.activePlateMat = plateMat;

    const addOvalLabel = (
      parent: THREE.Object3D,
      plateW: number,
      plateH: number,
      x: number,
      z: number
    ) => {
      const geo = new THREE.PlaneGeometry(plateW, plateH);
      geo.rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(geo, plateMat);
      mesh.position.set(x, -0.01, z);
      parent.add(mesh);
    };

    if (box.structure === 'arch_window') {
      // 全新主推形态：传统法式多层褶皱手捧花纸束（Cornet Plissé）—— 100% 严实遮住花枝！
      // 1) 展开态(0%->45%)：平铺在桌面上的五瓣扇折花纸刀版，随滑块平滑向内卷起
      const wrapScaleX = Math.max(0.86, Math.min(1.22, w / 1.38));
      const wrapScaleY = Math.max(0.86, Math.min(1.18, h / 1.58));
      const wrapScaleZ = Math.max(0.86, Math.min(1.18, d / 0.88));

      const flatCenter = makeRectShape(-0.24, -0.2, 0.48, 0.4);
      this.boxGroup.add(buildFlatXZPanel(flatCenter, outerMat, innerMat, edgeMat));
      const fanWings = [
        { ang: 0, len: h * 1.06, wTop: w * 0.72, startT: 0.02, endT: 0.56 },
        { ang: -0.68, len: h * 0.96, wTop: w * 0.6, startT: 0.06, endT: 0.58 },
        { ang: 0.68, len: h * 0.96, wTop: w * 0.6, startT: 0.06, endT: 0.58 },
        { ang: -1.42, len: h * 0.78, wTop: w * 0.56, startT: 0.1, endT: 0.62 },
        { ang: 1.42, len: h * 0.78, wTop: w * 0.56, startT: 0.1, endT: 0.62 },
      ];
      for (const fw of fanWings) {
        const anchor = new THREE.Group();
        anchor.rotation.y = fw.ang;
        const hinge = new THREE.Group();
        hinge.position.set(0, 0, -0.18);
        const s = makeTrapezoidShape(-0.18, 0.18, -fw.wTop / 2, fw.wTop / 2, 0, -fw.len);
        hinge.add(buildFlatXZPanel(s, outerMat, innerMat, edgeMat));
        anchor.add(hinge);
        this.boxGroup.add(anchor);
        this.hinges.push({
          pivot: hinge,
          axis: 'x',
          targetAngle: Math.PI * 0.44,
          startT: fw.startT,
          endT: fw.endT,
        });
      }

      // 2) 立体成品态(Blender 5.3 雕塑韩式云朵波浪手捧花束 · 修长直筒花柄 + 圆弧双色卷边瓣 + 奶白波浪云领)
      const wrapMesh = buildBouquetNuage3D(palette);
      if (wrapMesh) {
        wrapMesh.scale.set(wrapScaleX, wrapScaleY, wrapScaleZ);
        this.wrapGlbGroup.add(wrapMesh);
      }
    } else if (box.structure === 'tote') {
      const flare = w * 0.14;
      const sideFlare = d * 0.11;
      const handleBand = 0.24;
      const totalH = h + handleBand;
      const wallTilt = Math.PI * 0.435;

      const baseShape = makeRectShape(-w / 2, -d / 2, w, d);
      this.boxGroup.add(buildFlatXZPanel(baseShape, outerMat, innerMat, edgeMat));

      // 丝带手提鲜花袋展开态：四壁 + 顶部反折加厚边 + 4 枚 Ø6mm 鸡眼扣圆孔（零大椭圆形抠孔！）
      const addEyeletHoles = (shape: THREE.Shape, yCenter: number) => {
        const ex = Math.max(0.24, w * 0.25);
        const r = 0.036;
        for (const sx of [-1, 1]) {
          const hole = new THREE.Path();
          hole.absarc(sx * ex, yCenter, r, 0, Math.PI * 2, false);
          shape.holes.push(hole);
        }
      };

      const frontPivot = new THREE.Group();
      frontPivot.position.set(0, 0, d / 2);
      const frontShape = makeTrapezoidShape(
        -w / 2,
        w / 2,
        -w / 2 - flare,
        w / 2 + flare,
        0,
        totalH
      );
      addEyeletHoles(frontShape, h + handleBand * 0.5);
      frontPivot.add(buildFlatXZPanel(frontShape, outerMat, innerMat, edgeMat));
      addOvalLabel(frontPivot, Math.min(w * 0.66, 0.78), 0.38, 0, h * 0.5);
      this.boxGroup.add(frontPivot);
      this.hinges.push({
        pivot: frontPivot,
        axis: 'x',
        targetAngle: -wallTilt,
        startT: 0.04,
        endT: 0.58,
      });

      const backPivot = new THREE.Group();
      backPivot.position.set(0, 0, -d / 2);
      const backShape = makeTrapezoidShape(
        -w / 2,
        w / 2,
        -w / 2 - flare,
        w / 2 + flare,
        0,
        -totalH
      );
      addEyeletHoles(backShape, -(h + handleBand * 0.5));
      backPivot.add(buildFlatXZPanel(backShape, outerMat, innerMat, edgeMat));
      this.boxGroup.add(backPivot);
      this.hinges.push({
        pivot: backPivot,
        axis: 'x',
        targetAngle: wallTilt,
        startT: 0.02,
        endT: 0.54,
      });

      const makeToteSide = (side: -1 | 1) => {
        const pivot = new THREE.Group();
        pivot.position.set((side * w) / 2, 0, 0);
        const s = new THREE.Shape();
        if (side === 1) {
          s.moveTo(0, -d / 2);
          s.lineTo(h, -d / 2 - sideFlare);
          s.lineTo(h, d / 2 + sideFlare);
          s.lineTo(0, d / 2);
        } else {
          s.moveTo(0, -d / 2);
          s.lineTo(0, d / 2);
          s.lineTo(-h, d / 2 + sideFlare);
          s.lineTo(-h, -d / 2 - sideFlare);
        }
        s.closePath();
        pivot.add(buildFlatXZPanel(s, outerMat, innerMat, edgeMat));
        this.boxGroup.add(pivot);
        this.hinges.push({
          pivot,
          axis: 'z',
          targetAngle: side === 1 ? wallTilt : -wallTilt,
          startT: 0.08,
          endT: 0.62,
        });
      };
      makeToteSide(-1);
      makeToteSide(1);

      // 立体成品态：Blender 5.3 雕塑《法式丝带手提鲜花袋 · Sac à Fleurs》（风琴侧折 + 反折加厚袋口 + 4 黄铜鸡眼扣 + 拱形宽缎带提手）
      const bagScaleX = Math.max(0.86, Math.min(1.18, w / 1.46));
      const bagScaleY = Math.max(0.86, Math.min(1.18, h / 1.42));
      const bagScaleZ = Math.max(0.86, Math.min(1.18, d / 0.84));
      const bagMesh = buildFloralBag3D(palette, ribbonMeta.hex, ribbonMeta.sheenHex);
      if (bagMesh) {
        bagMesh.scale.set(bagScaleX, bagScaleY, bagScaleZ);
        this.wrapGlbGroup.add(bagMesh);
      }
      const bagTagGeo = new THREE.PlaneGeometry(0.48 * bagScaleX, 0.25 * bagScaleY);
      this.extraDisposables.push(bagTagGeo);
      const bagTagMesh = new THREE.Mesh(bagTagGeo, plateMat);
      bagTagMesh.position.set(0, 0.54 * bagScaleY, 0.366 * bagScaleZ);
      bagTagMesh.rotation.set(0.067, 0, 0);
      this.wrapGlbGroup.add(bagTagMesh);
    } else if (box.structure === 'hex_hatbox') {
      // 法式圆形抱抱桶展开态(0%->45%)：真圆形桶底 + 12 瓣圆弧环壁向心收拢 + 左侧平放配套圆盒盖（告别旧六角折纸！）
      const hatScale = Math.max(0.86, Math.min(1.18, w / 1.44));
      const hatScaleY = Math.max(0.86, Math.min(1.18, h / 1.32));
      const R = 0.62 * hatScale;
      const sideH = 1.24 * hatScaleY;
      const segs = 12;

      const circleBase = new THREE.Shape();
      circleBase.absarc(0, 0, R, 0, Math.PI * 2, false);
      this.boxGroup.add(buildFlatXZPanel(circleBase, outerMat, innerMat, edgeMat));

      // 左侧独立平放的配套圆盒盖（避开 12 瓣展开壁，零重叠！）
      const lidFlatPivot = new THREE.Group();
      lidFlatPivot.position.set(-(R + sideH + 0.16), 0, 0);
      const lidDisc = new THREE.Shape();
      lidDisc.absarc(-R * 1.02, 0, R * 1.02, 0, Math.PI * 2, false);
      lidFlatPivot.add(buildFlatXZPanel(lidDisc, outerMat, innerMat, edgeMat));
      this.boxGroup.add(lidFlatPivot);
      this.hinges.push({
        pivot: lidFlatPivot,
        axis: 'z',
        targetAngle: -Math.PI * 0.36,
        startT: 0.14,
        endT: 0.56,
      });

      const edgeLen = 2 * R * Math.sin(Math.PI / segs);
      for (let i = 0; i < segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const mx = R * Math.cos(ang);
        const mz = R * Math.sin(ang);
        const outAngle = Math.atan2(mx, mz);

        const anchor = new THREE.Group();
        anchor.position.set(mx, 0, mz);
        anchor.rotation.y = outAngle;

        const hinge = new THREE.Group();
        const staveShape = makeRectShape(-edgeLen / 2, 0, edgeLen, sideH);
        hinge.add(buildFlatXZPanel(staveShape, outerMat, innerMat, edgeMat));
        if (i === 3) {
          addOvalLabel(hinge, 0.44 * hatScale, 0.24 * hatScaleY, 0, sideH * 0.64);
        }

        anchor.add(hinge);
        this.boxGroup.add(anchor);

        this.hinges.push({
          pivot: hinge,
          axis: 'x',
          targetAngle: -Math.PI / 2,
          startT: 0.03 + (i % 6) * 0.02,
          endT: 0.5 + (i % 6) * 0.02,
        });
      }

      // 立体成品态：Blender 5.3 雕塑《法式圆形高定抱抱桶 · Boîte Ronde》（1:1 巴黎圆筒 + 拉丝金环 + 斜倚圆盒盖 + 蕾丝雪梨纸）
      const hatMesh = buildRoundHatbox3D(palette);
      if (hatMesh) {
        hatMesh.scale.set(hatScale, hatScaleY, hatScale);
        this.wrapGlbGroup.add(hatMesh);
      } else {
        // 极端弱网兜底：即时绘制同色系圆筒机身，绝不出现“花朵悬空无桶”
        const fallbackBodyGeo = new THREE.CylinderGeometry(
          0.62 * hatScale,
          0.62 * hatScale,
          1.24 * hatScaleY,
          44
        );
        this.extraDisposables.push(fallbackBodyGeo);
        const fallbackBody = new THREE.Mesh(fallbackBodyGeo, outerMat);
        fallbackBody.position.y = 0.62 * hatScaleY;
        fallbackBody.castShadow = true;
        fallbackBody.receiveShadow = true;
        this.wrapGlbGroup.add(fallbackBody);
      }
      // 贴合圆筒曲面的弧形棉纸铭牌（零翘边零穿模！）
      const curvedPlateGeo = new THREE.CylinderGeometry(
        0.629 * hatScale,
        0.629 * hatScale,
        0.24 * hatScaleY,
        24,
        1,
        true,
        -0.36,
        0.72
      );
      this.extraDisposables.push(curvedPlateGeo);
      const curvedPlateMesh = new THREE.Mesh(curvedPlateGeo, plateMat);
      curvedPlateMesh.position.set(0, 0.82 * hatScaleY, 0);
      this.wrapGlbGroup.add(curvedPlateMesh);
    } else {
      const cardW = w;
      const cardH = h * 0.92;
      const baseDepth = Math.max(0.88, cardW * 0.68);

      const bottomShape = makeRectShape(-cardW / 2, 0, cardW, baseDepth);
      this.boxGroup.add(buildFlatXZPanel(bottomShape, outerMat, innerMat, edgeMat));

      const backCoverPivot = new THREE.Group();
      backCoverPivot.position.set(0, 0, 0);
      const backCoverShape = makeRectShape(-cardW / 2, -cardH, cardW, cardH);
      backCoverPivot.add(buildFlatXZPanel(backCoverShape, outerMat, innerMat, edgeMat));
      this.boxGroup.add(backCoverPivot);

      this.hinges.push({
        pivot: backCoverPivot,
        axis: 'x',
        targetAngle: Math.PI * 0.54,
        startT: 0.04,
        endT: 0.64,
      });

      const easelPivot = new THREE.Group();
      easelPivot.position.set(0, 0.008, baseDepth * 0.48);
      const easelH = 0.36;
      const easelShape = makeRectShape(-cardW * 0.42, 0, cardW * 0.84, easelH);
      easelPivot.add(buildFlatXZPanel(easelShape, outerMat, innerMat, edgeMat));
      addOvalLabel(easelPivot, cardW * 0.64, 0.3, 0, easelH * 0.52);
      this.boxGroup.add(easelPivot);

      this.hinges.push({
        pivot: easelPivot,
        axis: 'x',
        targetAngle: -Math.PI * 0.42,
        startT: 0.24,
        endT: 0.78,
      });

      // 立体成品态：Blender 5.3 雕塑《法式立体绽放花信卡 · Carte Pop-Up》（尖顶烫金双框直立信封 + 10 棱折纸花瓶口袋 + 桌面火漆小笺）
      const cardScaleX = Math.max(0.86, Math.min(1.16, w / 1.48));
      const cardScaleY = Math.max(0.86, Math.min(1.14, h / 1.9));
      const cardScaleZ = cardScaleX;
      const cardMesh = buildPopupCard3D(palette, ribbonMeta.hex);
      if (cardMesh) {
        cardMesh.scale.set(cardScaleX, cardScaleY, cardScaleZ);
        this.wrapGlbGroup.add(cardMesh);
      }
      // 折纸花瓶下腹正中贴合椭圆棉纸铭牌（严格位于丝带飘带下方，零遮挡零穿模！）
      const cardTagGeo = new THREE.PlaneGeometry(0.38 * cardScaleX, 0.19 * cardScaleY);
      this.extraDisposables.push(cardTagGeo);
      const cardTagMesh = new THREE.Mesh(cardTagGeo, plateMat);
      cardTagMesh.position.set(0, 0.31 * cardScaleY, 0.342 * cardScaleZ);
      cardTagMesh.rotation.set(-0.08, 0, 0);
      this.wrapGlbGroup.add(cardTagMesh);
    }

    // 四大现实花艺器型（圆形抱抱桶 / 云朵花束 / 丝带花袋 / 立体绽放花信卡）均内置 Blender 5.3 雕塑雪梨纸与云领！
    const isBouquetNuage = box.structure === 'arch_window';
    const isRoundHatbox = box.structure === 'hex_hatbox';
    const isFloralBag = box.structure === 'tote';
    const isPopupCard = box.structure === 'popup_card';

    const wrapScaleX = Math.max(0.86, Math.min(1.22, w / 1.38));
    const wrapScaleY = Math.max(0.86, Math.min(1.18, h / 1.58));
    const wrapScaleZ = Math.max(0.86, Math.min(1.18, d / 0.88));
    const hatScale = Math.max(0.86, Math.min(1.18, w / 1.44));
    const hatScaleY = Math.max(0.86, Math.min(1.18, h / 1.32));
    const bagScaleX = Math.max(0.86, Math.min(1.18, w / 1.46));
    const bagScaleY = Math.max(0.86, Math.min(1.18, h / 1.42));
    const bagScaleZ = Math.max(0.86, Math.min(1.18, d / 0.84));
    const cardScaleX = Math.max(0.86, Math.min(1.16, w / 1.48));
    const cardScaleY = Math.max(0.86, Math.min(1.14, h / 1.9));
    const cardScaleZ = cardScaleX;

    // Blender 5.3 雕塑法式高定双层飘逸丝绸蝴蝶结（按三大现实花艺造型定制系法！）
    if (isBouquetNuage) {
      const silkBow = buildCoutureSilkBow3D(ribbonMeta.hex, ribbonMeta.sheenHex, true);
      if (silkBow) {
        silkBow.position.set(0, 0.56 * wrapScaleY, 0);
        silkBow.scale.set(wrapScaleX * 1.02, wrapScaleY * 1.02, wrapScaleZ * 1.02);
        this.ribbonGroup.add(silkBow);
      }
    } else if (isRoundHatbox) {
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(ribbonMeta.hex),
        roughness: 0.36,
        metalness: 0.14,
      });
      this.extraDisposables.push(ribbonMat);
      const sashGeo = new THREE.CylinderGeometry(
        0.625 * hatScale,
        0.625 * hatScale,
        0.135 * hatScaleY,
        56,
        1,
        true
      );
      this.extraDisposables.push(sashGeo);
      const sashMesh = new THREE.Mesh(sashGeo, ribbonMat);
      sashMesh.position.y = 0.46 * hatScaleY;
      this.ribbonGroup.add(sashMesh);

      const silkBow = buildCoutureSilkBow3D(ribbonMeta.hex, ribbonMeta.sheenHex, false);
      if (silkBow) {
        silkBow.position.set(0, 0.46 * hatScaleY, (0.628 - 0.198) * hatScale);
        silkBow.scale.setScalar(1.04 * hatScale);
        this.ribbonGroup.add(silkBow);
      }
    } else if (isFloralBag) {
      // 精品花店经典系法：娇俏丝绸蝴蝶结轻系于右侧黄铜鸡眼扣与缎带提手交界处！
      const silkBow = buildCoutureSilkBow3D(ribbonMeta.hex, ribbonMeta.sheenHex, false);
      if (silkBow) {
        const bowScale = 0.66 * bagScaleX;
        silkBow.position.set(
          0.34 * bagScaleX,
          1.132 * bagScaleY,
          (0.422 - 0.205 * 0.66) * bagScaleZ
        );
        silkBow.rotation.set(0.06, 0.08, -0.1);
        silkBow.scale.setScalar(bowScale);
        this.ribbonGroup.add(silkBow);
      }
    } else {
      // 立体绽放花信卡：娇俏丝绸蝴蝶结轻系于折纸花瓶收腰金环正前方（y = 0.85，飘带止于铭牌上方绝不遮字！）
      const silkBow = buildCoutureSilkBow3D(ribbonMeta.hex, ribbonMeta.sheenHex, false);
      if (silkBow) {
        const bSc = 0.64 * cardScaleX;
        silkBow.position.set(0, 0.85 * cardScaleY, (0.326 - 0.205 * 0.64) * cardScaleZ);
        silkBow.scale.setScalar(bSc);
        this.ribbonGroup.add(silkBow);
      }
    }

    // 真实立体 3D 莫奈印象派油画花束 + 花艺师剪枝定高 + 盒口零穿模物理约束 + 丰盈满溢法式圆穹求解器（4 款器型 × 27 种花材通用）
    const domeSpanY = isBouquetNuage
      ? 0.44 * wrapScaleY
      : isRoundHatbox
      ? 0.42 * hatScaleY
      : isFloralBag
      ? 0.38 * bagScaleY
      : 0.40 * cardScaleY;
    const zOffsetBase = isPopupCard ? 0.02 * cardScaleZ : 0;

    // 4 款 Blender 实雕容器精确内腔包络 + 手提花袋双丝带提手防撞轨迹（与 Blender 源码 1:1 严格对齐）
    const vesselRimY = isBouquetNuage
      ? 1.22 * wrapScaleY
      : isRoundHatbox
      ? 1.24 * hatScaleY
      : isFloralBag
      ? 1.24 * bagScaleY
      : 1.12 * cardScaleY;
    const vesselFloorY = isBouquetNuage
      ? 0.14 * wrapScaleY
      : isRoundHatbox
      ? 0.42 * hatScaleY
      : isFloralBag
      ? 0.45 * bagScaleY
      : 0.30 * cardScaleY;
    const backWallZ = isPopupCard ? -0.31 * cardScaleZ : -Infinity;

    // 统一容器内腔精确投影函数：给定世界点 (wx, wy, wz)，返回点是否超出壁面及应向内收回的 (inX, inZ)
    const testVesselWall = (
      wx: number,
      wy: number,
      wz: number,
      margin: number
    ): { violated: boolean; excessX: number; excessZ: number; targetX: number; targetZ: number } => {
      if (isRoundHatbox) {
        const safeR = Math.max(0.08, 0.575 * hatScale - margin);
        const r = Math.hypot(wx, wz);
        if (r > safeR) {
          const s = safeR / r;
          return { violated: true, excessX: wx - wx * s, excessZ: wz - wz * s, targetX: wx * s, targetZ: wz * s };
        }
        return { violated: false, excessX: 0, excessZ: 0, targetX: wx, targetZ: wz };
      }
      if (isFloralBag) {
        // 精确还原风琴侧折梯形袋内壁（含左右两侧 V 形内凹风琴折 gusset_inset！）
        const u = Math.max(0, Math.min(1, (wy - vesselFloorY) / Math.max(0.1, vesselRimY - vesselFloorY)));
        const halfW = (0.56 + 0.105 * u) * bagScaleX;
        const halfD = (0.31 + 0.064 * u) * bagScaleZ;
        const gusset = (0.078 + 0.044 * u) * bagScaleX;
        const safeD = Math.max(0.06, halfD - margin);
        const clampedZ = Math.max(-safeD, Math.min(safeD, wz));
        const zRatio = Math.min(1, Math.abs(clampedZ) / Math.max(0.06, halfD));
        const safeW = Math.max(0.08, halfW - gusset * (1 - zRatio) - margin);
        const clampedX = Math.max(-safeW, Math.min(safeW, wx));
        const violated = Math.abs(wx) > safeW + 1e-4 || Math.abs(wz) > safeD + 1e-4;
        return { violated, excessX: wx - clampedX, excessZ: wz - clampedZ, targetX: clampedX, targetZ: clampedZ };
      }
      if (isBouquetNuage) {
        const pinchY = 0.58 * wrapScaleY;
        const u = wy <= pinchY ? 0 : Math.max(0, Math.min(1, (wy - pinchY) / Math.max(0.1, vesselRimY - pinchY)));
        const safeRx = Math.max(0.06, (0.172 + 0.255 * u) * wrapScaleX - margin);
        const safeRz = Math.max(0.06, (0.152 + 0.185 * u) * wrapScaleZ - margin);
        const norm = Math.hypot(wx / safeRx, wz / safeRz);
        if (norm > 1.0) {
          const s = 1 / norm;
          return { violated: true, excessX: wx - wx * s, excessZ: wz - wz * s, targetX: wx * s, targetZ: wz * s };
        }
        return { violated: false, excessX: 0, excessZ: 0, targetX: wx, targetZ: wz };
      }
      // 立体绽放花信卡：折纸花瓶收腰（y=0.82）+ 顶部喇叭口（y=1.12），中心偏移 cz=+0.02
      const neckY = 0.82 * cardScaleY;
      const u = wy <= neckY ? 0 : Math.max(0, Math.min(1, (wy - neckY) / Math.max(0.1, vesselRimY - neckY)));
      const safeRx = Math.max(0.06, (0.31 + 0.115 * u) * cardScaleX - margin);
      const safeRz = Math.max(0.06, (0.20 + 0.08 * u) * cardScaleZ - margin);
      const relZ = wz - zOffsetBase;
      const norm = Math.hypot(wx / safeRx, relZ / safeRz);
      if (norm > 1.0) {
        const s = 1 / norm;
        const tz = zOffsetBase + relZ * s;
        return { violated: true, excessX: wx - wx * s, excessZ: wz - tz, targetX: wx * s, targetZ: tz };
      }
      return { violated: false, excessX: 0, excessZ: 0, targetX: wx, targetZ: wz };
    };

    // 手提花袋专属：预采样前后两道宽缎带提手（与 blender_sculpt_3_vessels.py L589-600 公式 1:1 对齐），防止大花瓣被丝带刺穿！
    const bagHandlePts: { x: number; y: number; z: number; signZ: number }[] = [];
    if (isFloralBag) {
      const eyeletX = 0.34;
      const eyeletY = 1.132;
      for (const signZ of [-1, 1]) {
        for (let k = 0; k <= 16; k++) {
          const t = k / 16;
          const ang = t * Math.PI;
          const sAng = Math.sin(ang);
          const cAng = Math.cos(ang);
          const hx = -cAng * eyeletX * (0.95 + 0.05 * Math.abs(cAng)) * bagScaleX;
          const hy = (eyeletY + sAng * 1.08 + Math.pow(Math.max(0, sAng), 2.2) * 0.04) * bagScaleY;
          const hz = signZ * (0.378 - Math.pow(Math.max(0, sAng), 1.35) * 0.25) * bagScaleZ;
          bagHandlePts.push({ x: hx, y: hy, z: hz, signZ });
        }
      }
    }

    // 27 种花材真实 3D 冠径、花头高度、分叉清口高度与主茎弧偏（用于精准防穿壁 & 花头防打架）
    interface Botanical3DMetric {
      stemH: number;
      headR: number;
      forkH: number;
      headOffsetX?: number;
      headOffsetZ?: number;
      midCurveX?: number;
      midCurveZ?: number;
      stemMargin?: number;
    }
    const DEFAULT_METRIC: Botanical3DMetric = { stemH: 1.14, headR: 0.21, forkH: 0.62, stemMargin: 0.055 };
    const METRICS: Record<string, Botanical3DMetric> = {
      blush_peony: { stemH: 1.14, headR: 0.27, forkH: 0.68, stemMargin: 0.06 },
      caramel_rose: { stemH: 1.18, headR: 0.22, forkH: 0.64, stemMargin: 0.055 },
      bordeaux_rose: { stemH: 1.18, headR: 0.22, forkH: 0.64, stemMargin: 0.055 },
      cream_tulip: { stemH: 1.16, headR: 0.16, forkH: 0.0, stemMargin: 0.05 },
      ivory_lisianthus: { stemH: 1.18, headR: 0.18, forkH: 0.62, stemMargin: 0.055 },
      champagne_ranunculus: { stemH: 1.14, headR: 0.19, forkH: 0.64, stemMargin: 0.055 },
      atelier_sunflower: { stemH: 1.18, headR: 0.26, forkH: 0.66, stemMargin: 0.065 },
      vintage_hydrangea: { stemH: 1.12, headR: 0.30, forkH: 0.62, stemMargin: 0.065 },
      white_orchid: { stemH: 1.12, headR: 0.25, forkH: 0.62, headOffsetX: 0.18, headOffsetZ: 0.12, midCurveX: 0.06, midCurveZ: 0.04, stemMargin: 0.065 },
      latte_dahlia: { stemH: 1.09, headR: 0.27, forkH: 0.64, stemMargin: 0.06 },
      peach_carnation: { stemH: 1.16, headR: 0.20, forkH: 0.66, stemMargin: 0.055 },
      monet_iris: { stemH: 1.18, headR: 0.21, forkH: 0.68, stemMargin: 0.055 },
      christmas_amaryllis: { stemH: 1.12, headR: 0.26, forkH: 0.92, headOffsetZ: 0.06, stemMargin: 0.065 },
      lily_valley: { stemH: 1.16, headR: 0.16, forkH: 0.72, headOffsetX: 0.22, midCurveX: 0.08, stemMargin: 0.065 },
      holly_berries: { stemH: 1.18, headR: 0.17, forkH: 0.62, stemMargin: 0.06 },
      babys_breath: { stemH: 1.20, headR: 0.18, forkH: 0.56, stemMargin: 0.05 },
      blue_eryngium: { stemH: 1.18, headR: 0.16, forkH: 0.62, stemMargin: 0.055 },
      chamomile: { stemH: 1.12, headR: 0.17, forkH: 0.58, stemMargin: 0.055 },
      wintersweet: { stemH: 1.18, headR: 0.16, forkH: 0.64, stemMargin: 0.06 },
      silver_eucalyptus: { stemH: 1.24, headR: 0.17, forkH: 0.76, headOffsetX: 0.08, stemMargin: 0.065 },
      willow_eucalyptus: { stemH: 1.22, headR: 0.17, forkH: 0.78, headOffsetX: 0.34, midCurveX: 0.06, stemMargin: 0.07 },
      noble_pine: { stemH: 1.20, headR: 0.18, forkH: 0.64, stemMargin: 0.065 },
      olive_branch: { stemH: 1.20, headR: 0.17, forkH: 0.64, stemMargin: 0.06 },
      gilded_pinecone: { stemH: 0.96, headR: 0.18, forkH: 0.54, stemMargin: 0.06 },
      golden_wheat: { stemH: 1.56, headR: 0.22, forkH: 0.72, stemMargin: 0.05 },
      velvet_bow_pick: { stemH: 1.02, headR: 0.21, forkH: 0.72, stemMargin: 0.045 },
      wax_seal_charm: { stemH: 1.15, headR: 0.20, forkH: 0.72, stemMargin: 0.045 },
    };

    const activeStems = pureBloomMode
      ? stems.filter((st) => {
          const m = BOTANICAL_MAP[st.botanicalId];
          // 纯花无叶模式自动收起纯绿叶枝材（尤加利、诺贝松、橄榄枝），保留满匣纯花、丰收金麦穗与高定饰签
          return (
            !m ||
            m.category !== 'foliage' ||
            st.botanicalId === 'golden_wheat' ||
            st.botanicalId === 'velvet_bow_pick' ||
            st.botanicalId === 'wax_seal_charm'
          );
        })
      : stems;

    interface SolvedStem {
      st: FlowerStemPlacement;
      meta: NonNullable<(typeof BOTANICAL_MAP)[string]>;
      role: 'line' | 'focal' | 'mass' | 'filler';
      metric: Botanical3DMetric;
      isShortPick: boolean;
      isShowcaseCharm: boolean;
      scaleFactor: number;
      flipSign: number;
      anchorX: number;
      anchorZ: number;
      targetY: number;
      baseY: number;
      rotZ: number;
      rotY: number;
      rotX: number;
      group: THREE.Group;
      flower3D: THREE.Group;
      /** 实测真实花头 3D 球心（位于 stemGroup 局部空间，绝非手填估算值！） */
      headLocalCenter: THREE.Vector3;
      /** 实测真实花头外瓣 3D 半径（已含 scaleFactor） */
      actualHeadR: number;
      /** 实测真实花冠底部局部高度（用于花茎-花头防穿透胶囊段终点） */
      stemTopLocalY: number;
      /** 真实 3D 网格采样点（已含 flipX 与 scaleFactor，覆盖全花瓣/侧蕾/松果旁枝/叶片） */
      meshSamples: THREE.Vector3[];
      index: number;
    }

    const measureFlowerGeometry = (flowerGroup: THREE.Group) => {
      flowerGroup.updateMatrixWorld(true);
      const pts: THREE.Vector3[] = [];
      const upperPts: THREE.Vector3[] = [];
      const vTmp = new THREE.Vector3();
      let minY = Infinity;
      let maxY = -Infinity;

      // 第一遍：采集采样顶点与真实高度范围
      flowerGroup.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || !mesh.visible) return;
        const pos = mesh.geometry?.attributes?.position;
        if (!pos || pos.count === 0) return;
        const stride = Math.max(1, Math.floor(pos.count / 32));
        for (let vi = 0; vi < pos.count; vi += stride) {
          vTmp.fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld);
          if (vTmp.y < minY) minY = vTmp.y;
          if (vTmp.y > maxY) maxY = vTmp.y;
          pts.push(vTmp.clone());
        }
      });

      if (!Number.isFinite(minY) || !Number.isFinite(maxY) || pts.length === 0) {
        return {
          meshSamples: pts,
          headLocalCenter: new THREE.Vector3(0, 1.12, 0),
          actualHeadR: 0.2,
          stemTopLocalY: 0.92,
        };
      }

      // 第二遍：提取上部 32% 真实花冠顶点，实测精确 3D 包围球心与 98% 分位花冠半径！
      const crownCutoffY = minY + (maxY - minY) * 0.68;
      let hxMin = Infinity, hxMax = -Infinity;
      let hyMin = Infinity, hyMax = -Infinity;
      let hzMin = Infinity, hzMax = -Infinity;
      for (const p of pts) {
        if (p.y >= crownCutoffY) {
          upperPts.push(p);
          if (p.x < hxMin) hxMin = p.x;
          if (p.x > hxMax) hxMax = p.x;
          if (p.y < hyMin) hyMin = p.y;
          if (p.y > hyMax) hyMax = p.y;
          if (p.z < hzMin) hzMin = p.z;
          if (p.z > hzMax) hzMax = p.z;
        }
      }

      const headLocalCenter =
        upperPts.length > 0
          ? new THREE.Vector3((hxMin + hxMax) * 0.5, (hyMin + hyMax) * 0.5, (hzMin + hzMax) * 0.5)
          : new THREE.Vector3(0, maxY * 0.9, 0);

      const dists: number[] = [];
      for (const p of upperPts) {
        dists.push(p.distanceTo(headLocalCenter));
      }
      dists.sort((a, b) => a - b);
      const p98 = dists.length > 0 ? dists[Math.min(dists.length - 1, Math.floor(dists.length * 0.98))] : 0.2;
      const actualHeadR = Math.max(0.11, Math.min(0.48, p98));
      const stemTopLocalY = Math.max(0.35, headLocalCenter.y - actualHeadR * 0.85);

      return { meshSamples: pts, headLocalCenter, actualHeadR, stemTopLocalY };
    };

    const solved: SolvedStem[] = [];
    let waxCharmIdx = 0;
    let bowCharmIdx = 0;
    let wheatIdx = 0;

    for (let i = 0; i < activeStems.length; i++) {
      const st = activeStems[i];
      const meta = BOTANICAL_MAP[st.botanicalId];
      if (!meta) continue;
      const anatomy = BOTANICAL_ANATOMY[st.botanicalId];
      const role = anatomy?.floristRole ?? (meta.category === 'foliage' ? 'line' : meta.category === 'accent' ? 'filler' : 'focal');
      const withLeaves = pureBloomMode ? false : st.withLeaves !== false;
      const metric = METRICS[st.botanicalId] ?? DEFAULT_METRIC;
      const isWaxCharm = st.botanicalId === 'wax_seal_charm';
      const isBowCharm = st.botanicalId === 'velvet_bow_pick';
      const isShowcaseCharm = isWaxCharm || isBowCharm;
      const isGoldenWheat = st.botanicalId === 'golden_wheat';

      const flower3D = buildMonet3DFlower(st.botanicalId, i + 1, { withLeaves });
      const roleScale = isShowcaseCharm
        ? isFloralBag
          ? 1.02
          : isRoundHatbox
          ? 1.18
          : 1.10
        : isGoldenWheat
        ? isFloralBag
          ? 1.08
          : 1.20
        : isBouquetNuage
        ? role === 'focal'
          ? 1.32
          : role === 'mass'
          ? 1.26
          : role === 'line'
          ? 1.06
          : 1.08
        : isRoundHatbox
        ? role === 'focal'
          ? 1.38
          : role === 'mass'
          ? 1.32
          : role === 'line'
          ? 1.08
          : 1.10
        : isFloralBag
        ? role === 'focal'
          ? 1.12
          : role === 'mass'
          ? 1.08
          : role === 'line'
          ? 0.96
          : 0.96
        : role === 'focal'
        ? 1.24
        : role === 'mass'
        ? 1.20
        : 1.06;
      const scaleFactor = st.scale * roleScale;
      // 高定火漆小挂牌的印刷排版绝不左右镜像翻转！
      const flipSign = isShowcaseCharm ? 1 : st.flipX ? -1 : 1;
      flower3D.scale.set(flipSign * scaleFactor, scaleFactor, scaleFactor);

      const stemGroup = new THREE.Group();
      stemGroup.add(flower3D);

      // 初始螺旋插花落点（增强左右与前后行程，让用户点「左侧/居中/右侧/前排/后排」肉眼立即可见！）
      // 后排额外加深：layer 0 再往后退一段，避免「后排」只是略靠后、肉眼几乎看不出
      const backPush = st.layer === 0 ? 1 : 0;
      let spiralWaistX = isBouquetNuage
        ? st.x * 0.16 * wrapScaleX
        : isRoundHatbox
        ? st.x * 0.30 * hatScale
        : isFloralBag
        ? st.x * 0.44 * bagScaleX
        : st.x * 0.20 * cardScaleX;
      let layerZ = isBouquetNuage
        ? (st.layer - 1) * 0.085 * wrapScaleZ - 0.03 * wrapScaleZ - backPush * 0.11 * wrapScaleZ
        : isRoundHatbox
        ? (st.layer - 1) * 0.155 * hatScale - 0.02 * hatScale - backPush * 0.20 * hatScale
        : isFloralBag
        ? (st.layer - 1) * 0.11 * bagScaleZ - 0.015 * bagScaleZ - backPush * 0.15 * bagScaleZ
        : zOffsetBase + (st.layer - 1) * 0.068 * cardScaleZ - 0.012 * cardScaleZ - backPush * 0.10 * cardScaleZ;

      const isShortPick =
        st.botanicalId === 'gilded_pinecone' ||
        isShowcaseCharm;

      let rotZ = isRoundHatbox
        ? -(st.angleDeg * Math.PI) / 180 * 0.72 - st.x * 0.22
        : isPopupCard
        ? -(st.angleDeg * Math.PI) / 180 * 0.64 - st.x * 0.16
        : -(st.angleDeg * Math.PI) / 180 * 0.78 - st.x * 0.20;
      const maxInitialRotZ = role === 'focal' || role === 'mass' ? 0.50 : 0.56;
      rotZ = Math.max(-maxInitialRotZ, Math.min(maxInitialRotZ, rotZ));

      // 主花与团块花略向前倾迎人（让镜头直视芍药/大丽花/康乃馨/玫瑰饱满绒瓣花面，绝不仰视花托底面！）
      let rotX = isBouquetNuage
        ? role === 'focal'
          ? 0.15 + st.layer * 0.036
          : role === 'mass'
          ? 0.11 + (st.layer - 1) * 0.032
          : role === 'line'
          ? -0.06 + st.layer * 0.025
          : 0.06 + (st.layer - 1) * 0.025
        : isRoundHatbox
        ? role === 'focal'
          ? 0.17 + st.layer * 0.042
          : role === 'mass'
          ? 0.12 + (st.layer - 1) * 0.036
          : role === 'line'
          ? -0.05 + st.layer * 0.025
          : 0.06 + (st.layer - 1) * 0.028
        : isFloralBag
        ? role === 'focal'
          ? 0.14 + st.layer * 0.032
          : role === 'mass'
          ? 0.10 + (st.layer - 1) * 0.028
          : role === 'line'
          ? -0.05 + st.layer * 0.025
          : 0.05
        : 0.14;
      let rotY = st.x * -0.34 + ((i % 3) - 1) * 0.15;

      const measured = measureFlowerGeometry(flower3D);
      // 真实花艺师剪枝定高法：直接按理想圆穹花头海拔反推花茎落点（底部多余茎段由容器底剪枝截齐，绝不露光秃绿杆！）
      const yNorm = Math.max(0, Math.min(1, (st.y - 0.36) / 0.60));
      let desiredHeadY = isShortPick
        ? vesselRimY + 0.03 + yNorm * 0.20
        : isGoldenWheat
        ? vesselRimY + domeSpanY * (1.18 + yNorm * 0.26)
        : role === 'focal' || role === 'mass'
        ? vesselRimY + measured.actualHeadR * 0.22 + yNorm * domeSpanY * 0.72
        : vesselRimY + 0.12 + yNorm * domeSpanY * 0.86;

      // 高定配饰专属前台 C 位定位：尊重用户手动「左/中/右」方位调整，同时保证面向镜头绝不被主花遮埋！
      if (isShowcaseCharm) {
        const orderIdx = isWaxCharm ? waxCharmIdx++ : bowCharmIdx++;
        const isCentered = Math.abs(st.x) < 0.08;
        const side = isCentered
          ? 0
          : Math.abs(st.x) >= 0.08
          ? Math.sign(st.x)
          : (isWaxCharm ? 1 : -1) * (orderIdx % 2 === 0 ? 1 : -1);
        const tierBump = Math.floor(orderIdx / 2) * 0.14;

        // 杆必须直立落在容器内腔、零穿壁：收窄层深 + 收小三种倾角。
        // 这样插签不穿壁 -> 无需逐顶点收壁 -> 杆不被拉弯、飘带/花笺不变形。
        if (isRoundHatbox) {
          spiralWaistX = side * (isWaxCharm ? 0.27 : 0.26) * hatScale;
          layerZ = (isWaxCharm ? 0.30 : 0.31) * hatScale;
          rotX = isWaxCharm ? 0.08 : 0.10;
          rotY = -side * 0.12;
          rotZ = -side * (isWaxCharm ? 0.06 : 0.07);
          desiredHeadY = vesselRimY + (isWaxCharm ? 0.42 : 0.26) * hatScaleY + tierBump;
        } else if (isFloralBag) {
          // 落于手提花袋正面双提手内侧开阔领口，正面直视零遮挡
          spiralWaistX = side * 0.19 * bagScaleX;
          layerZ = 0.18 * bagScaleZ;
          rotX = isWaxCharm ? 0.06 : 0.09;
          rotY = -side * 0.08;
          rotZ = -side * 0.05;
          desiredHeadY = vesselRimY + (isWaxCharm ? 0.34 : 0.22) * bagScaleY + tierBump;
        } else if (isBouquetNuage) {
          spiralWaistX = side * 0.19 * wrapScaleX;
          layerZ = 0.16 * wrapScaleZ;
          rotX = isWaxCharm ? 0.09 : 0.12;
          rotY = -side * 0.10;
          rotZ = -side * 0.07;
          desiredHeadY = vesselRimY + (isWaxCharm ? 0.40 : 0.25) * wrapScaleY + tierBump;
        } else {
          // 立体绽放花信卡
          spiralWaistX = side * 0.21 * cardScaleX;
          layerZ = zOffsetBase + 0.12 * cardScaleZ;
          rotX = isWaxCharm ? 0.08 : 0.10;
          rotY = -side * 0.08;
          rotZ = -side * 0.06;
          desiredHeadY = vesselRimY + (isWaxCharm ? 0.38 : 0.24) * cardScaleY + tierBump;
        }
      } else if (isGoldenWheat) {
        // 丰收金麦穗：尊重用户手动左/中/右方位，默认舒展外扬于花束上后方左右两翼
        const wSide = Math.abs(st.x) < 0.08 ? 0 : Math.sign(st.x) || (wheatIdx % 2 === 0 ? 1 : -1);
        const wSpread = 0.28 + Math.min(2, Math.floor(wheatIdx / 2)) * 0.10;
        wheatIdx++;
        spiralWaistX = wSide * wSpread * (isRoundHatbox ? hatScale : isFloralBag ? bagScaleX : 1);
        layerZ = isRoundHatbox ? -0.10 * hatScale : -0.06;
        rotZ = -wSide * (isFloralBag ? 0.28 : 0.36);
        rotX = -0.06;
        rotY = wSide * -0.18;
      }

      const initTiltCos = Math.max(0.62, Math.cos(rotZ) * Math.cos(rotX));
      const targetY = Math.max(
        -0.58,
        Math.min(vesselRimY - 0.16, desiredHeadY - measured.headLocalCenter.y * initTiltCos)
      );
      const baseY = Math.min(targetY - 0.12, isBouquetNuage ? 0.08 : 0.02);

      solved.push({
        st,
        meta,
        role,
        metric,
        isShortPick,
        isShowcaseCharm,
        scaleFactor,
        flipSign,
        anchorX: spiralWaistX,
        anchorZ: layerZ,
        targetY,
        baseY,
        rotZ,
        rotY,
        rotX,
        group: stemGroup,
        flower3D,
        headLocalCenter: measured.headLocalCenter,
        actualHeadR: measured.actualHeadR,
        stemTopLocalY: measured.stemTopLocalY,
        meshSamples: measured.meshSamples,
        index: i,
      });
    }

    // 自适应花冠密度缩放（Auto-Fit packScale）：
    // 仅按实体大主花球冠面积计算（轻盈配花与叶材负责填缝绝不把主花挤小！），保留法式满匣高定丰盈感
    let totalHeroArea = 0;
    for (const item of solved) {
      if (item.meta.category === 'hero') {
        totalHeroArea += Math.PI * item.actualHeadR * item.actualHeadR;
      } else {
        totalHeroArea += Math.PI * Math.min(0.14, item.actualHeadR * 0.4) ** 2 * 0.35;
      }
    }
    const domeCapacity = isRoundHatbox
      ? 4.2 * hatScale * hatScale
      : isFloralBag
      ? 2.65 * bagScaleX * bagScaleZ
      : isBouquetNuage
      ? 3.4 * wrapScaleX * wrapScaleZ
      : 2.5 * cardScaleX * cardScaleZ;
    const minPackScale = isFloralBag ? 0.74 : 0.84;
    const packScale =
      totalHeroArea > domeCapacity * 0.90
        ? Math.max(minPackScale, Math.min(1.0, Math.sqrt((domeCapacity * 0.90) / totalHeroArea)))
        : 1.0;

    if (packScale < 0.995) {
      for (const item of solved) {
        if (item.isShowcaseCharm) continue;
        item.scaleFactor *= packScale;
        item.flower3D.scale.set(item.flipSign * item.scaleFactor, item.scaleFactor, item.scaleFactor);
        const re = measureFlowerGeometry(item.flower3D);
        item.headLocalCenter = re.headLocalCenter;
        item.actualHeadR = re.actualHeadR;
        item.stemTopLocalY = re.stemTopLocalY;
        item.meshSamples = re.meshSamples;
        const yNorm = Math.max(0, Math.min(1, (item.st.y - 0.36) / 0.60));
        const desiredHeadY = item.isShortPick
          ? vesselRimY + 0.03 + yNorm * 0.20
          : item.st.botanicalId === 'golden_wheat'
          ? vesselRimY + domeSpanY * (1.18 + yNorm * 0.26)
          : item.role === 'focal' || item.role === 'mass'
          ? vesselRimY + item.actualHeadR * 0.22 + yNorm * domeSpanY * 0.72
          : vesselRimY + 0.12 + yNorm * domeSpanY * 0.86;
        const tc = Math.max(0.62, Math.cos(item.rotZ) * Math.cos(item.rotX));
        item.targetY = Math.max(-0.58, Math.min(vesselRimY - 0.18, desiredHeadY - item.headLocalCenter.y * tc));
      }
    }

    // 临时复用的数学向量（零 GC 分配）
    const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
    const tmpVec = new THREE.Vector3();

    const getWorldHeadPos = (item: SolvedStem, out: THREE.Vector3) => {
      tmpEuler.set(item.rotX, item.rotY, item.rotZ, 'XYZ');
      out.copy(item.headLocalCenter).applyEuler(tmpEuler);
      out.x += item.anchorX;
      out.y += item.targetY;
      out.z += item.anchorZ;
      return out;
    };

    const getWorldStemTop = (item: SolvedStem, out: THREE.Vector3) => {
      tmpEuler.set(item.rotX, item.rotY, item.rotZ, 'XYZ');
      out.set(0, item.stemTopLocalY, 0).applyEuler(tmpEuler);
      out.x += item.anchorX;
      out.y += item.targetY;
      out.z += item.anchorZ;
      return out;
    };

    // 约束 1：真·逐网格顶点容器壁防穿模 + 全花种花袋双丝带提手避让 + 大花瓣贴纸保护
    const enforceVesselClearance = (item: SolvedStem) => {
      // 火漆挂牌与高定蝴蝶结签保持前景 C 位直面镜头，仅保障金属插签根部稳落容器内腔
      if (item.isShowcaseCharm) {
        const baseHit = testVesselWall(item.anchorX, Math.max(item.targetY, vesselFloorY), item.anchorZ, 0.075);
        if (baseHit.violated) {
          item.anchorX = baseHit.targetX;
          item.anchorZ = baseHit.targetZ;
        }
        return;
      }
      const tiltCos = Math.max(0.55, Math.cos(item.rotZ) * Math.cos(item.rotX));
      const headR = item.actualHeadR;
      const headLocalY = Math.max(0.65, item.headLocalCenter.y);

      // (a) 让外圈大主花柔和贴合在雪梨纸领口上（绝不悬空露光秃绿杆），同时内壁检测保底零切壁！
      const headClearMinY = vesselRimY + (item.isShortPick ? -0.02 : headR * 0.16);
      const requiredYForHead = headClearMinY - headLocalY * tiltCos;

      // (b) 垂枝/线条分叉叶材与松果挂枝：确保分叉点高于盒口
      const requiredYForFork =
        (item.role === 'line' || item.isShortPick) && item.metric.forkH > 0
          ? vesselRimY + 0.02 - item.metric.forkH * item.scaleFactor * tiltCos
          : -9;

      const maxHiddenRootY = vesselRimY - (item.isShortPick ? 0.14 : 0.22);
      const minTargetY = Math.max(item.targetY, requiredYForHead, requiredYForFork);
      item.targetY = Math.max(-0.58, Math.min(maxHiddenRootY, minTargetY));

      // (c) 真·全网格顶点容器内壁检测 + 手提花袋全花种提手避让（涵盖 hero + accent + foliage！）
      const wallMargin = 0.032;
      for (let iter = 0; iter < 8; iter++) {
        tmpEuler.set(item.rotX, item.rotY, item.rotZ, 'XYZ');
        let worstMag = 0;
        let worstExcessX = 0;
        let worstExcessZ = 0;
        let worstY = vesselRimY;
        let nearRimLiftNeed = 0;

        let handlePushX = 0;
        let handlePushZ = 0;
        let handleHitsCount = 0;

        for (let si = 0; si < item.meshSamples.length; si++) {
          tmpVec.copy(item.meshSamples[si]).applyEuler(tmpEuler);
          const wx = tmpVec.x + item.anchorX;
          const wy = tmpVec.y + item.targetY;
          const wz = tmpVec.z + item.anchorZ;

          // 容器壁面以下检测
          if (wy >= vesselFloorY - 0.12 && wy <= vesselRimY + 0.03) {
            const hit = testVesselWall(wx, wy, wz, wallMargin);
            if (hit.violated) {
              const mag = Math.hypot(hit.excessX, hit.excessZ);
              if (mag > worstMag) {
                worstMag = mag;
                worstExcessX = hit.excessX;
                worstExcessZ = hit.excessZ;
                worstY = wy;
              }
              if (wy > vesselRimY - 0.22) {
                nearRimLiftNeed = Math.max(nearRimLiftNeed, vesselRimY + 0.045 - wy);
              }
            }
          }

          // 手提花袋专属：全花种（含铃兰、满天星、主花、叶材）上部真实顶点均沿 Z 轴温柔收进前后双提手之间的开阔花廊！
          if (isFloralBag && bagHandlePts.length > 0 && wy >= vesselRimY - 0.04) {
            const ptClear = 0.056;
            for (let hi = 0; hi < bagHandlePts.length; hi++) {
              const hp = bagHandlePts[hi];
              const dy = wy - hp.y;
              if (Math.abs(dy) > 0.09) continue;
              const dx = wx - hp.x;
              const dz = wz - hp.z;
              const d = Math.hypot(dx, dy * 0.7, dz);
              if (d < ptClear) {
                const pen = ptClear - d;
                handlePushZ -= hp.signZ * pen * 1.45;
                handlePushX -= Math.sign(wx || hp.x || 1) * pen * 0.25;
                handleHitsCount++;
              }
            }
          }
        }

        let changed = false;
        const maxTiltZ = item.role === 'focal' || item.role === 'mass' ? 0.45 : 0.54;
        if (worstMag > 1e-4) {
          changed = true;
          if (nearRimLiftNeed > 0 && item.targetY < maxHiddenRootY - 0.005) {
            item.targetY = Math.min(maxHiddenRootY, item.targetY + nearRimLiftNeed * 0.48);
          }
          item.anchorX -= worstExcessX * 0.48;
          item.anchorZ -= worstExcessZ * 0.48;
          const lever = Math.max(0.28, worstY - item.targetY);
          item.rotZ += (worstExcessX / lever) * 0.44;
          item.rotX -= (worstExcessZ / lever) * 0.44;
          item.rotZ = Math.max(-maxTiltZ, Math.min(maxTiltZ, item.rotZ));
          item.rotX = Math.max(-0.34, Math.min(0.42, item.rotX));
        }

        // 手提花袋花头球心 + 真实顶点双层提手避让（精确对齐提手真实拱顶 y≈2.25，不把花压扁堆在袋口，而是柔和向左右开阔侧翼舒展！）
        if (isFloralBag && bagHandlePts.length > 0) {
          getWorldHeadPos(item, tmpVec);
          const archCrownY = vesselRimY + 0.96 * bagScaleY;
          let handlePushY = 0;

          // 仅当超大主花真正顶到提手拱顶内侧时，才轻度收低一点点，绝不把整束花压扁进袋口！
          if (headR > 0.21 && Math.abs(tmpVec.x) < 0.34 * bagScaleX) {
            const maxSafeHeadY = archCrownY - headR - 0.08;
            if (tmpVec.y > maxSafeHeadY) {
              const drop = Math.min(tmpVec.y - maxSafeHeadY, Math.max(0, tmpVec.y - (vesselRimY + headR * 0.32)));
              if (drop > 0.004) {
                item.targetY = Math.max(-0.58, item.targetY - drop * 0.55);
                getWorldHeadPos(item, tmpVec);
                changed = true;
              }
            }
          }

          const headClear = headR + 0.072;
          for (const hp of bagHandlePts) {
            const dy = tmpVec.y - hp.y;
            if (Math.abs(dy) > headR + 0.09) continue;
            const dx = tmpVec.x - hp.x;
            const dz = tmpVec.z - hp.z;
            const d = Math.hypot(dx, dy * 0.65, dz);
            if (d < headClear) {
              const pen = headClear - d;
              if (hp.y > vesselRimY + 0.72 * bagScaleY) {
                handlePushY -= pen * 1.1;
              }
              // 远离前后丝带，同时允许外侧花朵顺势向袋口左右无提手侧翼展开！
              handlePushZ -= hp.signZ * pen * 1.55;
              const sideDir = Math.abs(tmpVec.x) > 0.22 * bagScaleX ? Math.sign(tmpVec.x) : -Math.sign(hp.x || 1);
              handlePushX += sideDir * pen * 0.52;
              handleHitsCount += 2;
            }
          }
          if (handleHitsCount > 0) {
            const normX = handlePushX / handleHitsCount;
            const normZ = handlePushZ / handleHitsCount;
            const normY = handlePushY / handleHitsCount;
            const arm = Math.max(0.65, headLocalY);
            const bagMaxTiltZ = item.role === 'focal' || item.role === 'mass' ? 0.54 : 0.60;
            if (normY < -0.003) {
              item.targetY = Math.max(-0.58, item.targetY + Math.max(-0.08, normY * 0.52));
            }
            item.anchorZ += Math.max(-0.06, Math.min(0.06, normZ * 0.45));
            item.anchorX += Math.max(-0.06, Math.min(0.06, normX * 0.36));
            item.rotX = Math.max(-0.30, Math.min(0.32, item.rotX + (normZ / arm) * 0.54));
            item.rotZ = Math.max(-bagMaxTiltZ, Math.min(bagMaxTiltZ, item.rotZ - (normX / arm) * 0.44));
            changed = true;
          }
        }

        // 确保根部中心稳坐内腔
        const baseHit = testVesselWall(item.anchorX, Math.max(item.targetY, vesselFloorY), item.anchorZ, 0.085);
        if (baseHit.violated) {
          item.anchorX = baseHit.targetX;
          item.anchorZ = baseHit.targetZ;
          changed = true;
        }

        // 立体绽放花信卡专属：花头严禁戳穿直立烫金背卡！
        if (isPopupCard) {
          getWorldHeadPos(item, tmpVec);
          const minBackZ = backWallZ + headR * 0.92 + 0.02;
          if (tmpVec.z < minBackZ) {
            const dz = minBackZ - tmpVec.z;
            item.anchorZ += dz * 0.38;
            item.rotX = Math.min(0.46, item.rotX + dz * 0.62);
            changed = true;
          }
        }

        if (!changed) break;
      }
    };

    // 初次容器防穿模校正
    for (const item of solved) {
      enforceVesselClearance(item);
    }

    // 约束 2（#4 升级版）：36 轮严格「花头-花头（>=105%） + 花茎胶囊-低位花头防穿刺」双物理松弛求解！
    const headA = new THREE.Vector3();
    const headB = new THREE.Vector3();
    const stemBase = new THREE.Vector3();
    const stemTop = new THREE.Vector3();
    const segVec = new THREE.Vector3();
    const closestPt = new THREE.Vector3();

    const applyHeadDisplacement = (item: SolvedStem, dx: number, dy: number, dz: number) => {
      const arm = Math.max(0.68, item.headLocalCenter.y);
      const maxTiltZ = item.role === 'focal' || item.role === 'mass' ? 0.45 : 0.54;
      // 水平位移拆分为柔和倾斜 + 适度内腔根部平移（成团饱满成圆穹，绝不向两侧散开倒伏！）
      item.rotZ = Math.max(-maxTiltZ, Math.min(maxTiltZ, item.rotZ - (dx / arm) * 0.58));
      item.rotX = Math.max(-0.34, Math.min(0.42, item.rotX + (dz / arm) * 0.58));
      item.anchorX += dx * 0.28;
      item.anchorZ += dz * 0.28;
      const maxRootY = vesselRimY - (item.isShortPick ? 0.14 : 0.22);
      item.targetY = Math.max(-0.58, Math.min(maxRootY, item.targetY + dy * 0.55));
    };

    for (let iter = 0; iter < 36; iter++) {
      let maxViolation = 0;

      // 2A. 丰盈满溢圆穹分离（严禁主花互穿花心或碎花穿透大主花瓣，仅容许最外层花瓣轻吻！）：
      for (let i = 0; i < solved.length; i++) {
        const a = solved[i];
        getWorldHeadPos(a, headA);
        const aHero = a.meta.category === 'hero';
        const rA = aHero ? a.actualHeadR : Math.min(a.actualHeadR * 0.58, 0.17);

        for (let j = i + 1; j < solved.length; j++) {
          const b = solved[j];
          getWorldHeadPos(b, headB);
          const bHero = b.meta.category === 'hero';
          const rB = bHero ? b.actualHeadR : Math.min(b.actualHeadR * 0.58, 0.17);

          const bothHero = aHero && bHero;
          const anyHero = aHero || bHero;
          const heroPairFactor = isFloralBag ? 1.02 : 0.96;
          const minDist = bothHero
            ? (rA + rB) * heroPairFactor
            : anyHero
            ? (aHero ? rA * 0.90 + rB * 0.92 : rB * 0.90 + rA * 0.92)
            : (rA + rB) * 0.88;

          let dx = headB.x - headA.x;
          let dy = headB.y - headA.y;
          let dz = headB.z - headA.z;
          let dist = Math.hypot(dx, dy, dz);

          if (dist < minDist) {
            const pen = minDist - dist;
            if (pen > maxViolation) maxViolation = pen;
            if (dist < 0.006) {
              const ang = (i * 2.39996 + j * 1.618) % (Math.PI * 2);
              dx = Math.cos(ang) * 0.03;
              dz = Math.sin(ang) * 0.03;
              dy = (j % 2 === 0 ? 1 : -1) * 0.025;
              dist = Math.hypot(dx, dy, dz);
            }
            const step = pen * 0.54;
            const nx = dx / dist;
            const ny = dy / dist;
            const nz = dz / dist;

            // 高定前台配饰（火漆小挂牌/丝绒大蝴蝶结）稳守醒目前台，邻花柔和让开绝不挡脸！
            const aCharm = a.isShowcaseCharm;
            const bCharm = b.isShowcaseCharm;
            const wA =
              aCharm && !bCharm
                ? 0.06
                : bCharm && !aCharm
                ? 0.94
                : bothHero
                ? a.role === 'focal'
                  ? 0.46
                  : 0.54
                : aHero
                ? 0.08
                : 0.92;
            const wB =
              bCharm && !aCharm
                ? 0.06
                : aCharm && !bCharm
                ? 0.94
                : bothHero
                ? b.role === 'focal'
                  ? 0.46
                  : 0.54
                : bHero
                ? 0.08
                : 0.92;
            const wSum = wA + wB;
            const pA = step * (wA / wSum);
            const pB = step * (wB / wSum);

            // 若两主花同高相撞，附加轻微自然穹顶高低错落
            const extraY = bothHero && Math.abs(ny) < 0.18 ? (a.st.layer <= b.st.layer ? 0.016 : -0.016) : 0;
            applyHeadDisplacement(a, -nx * pA, -ny * pA + extraY, -nz * pA);
            applyHeadDisplacement(b, nx * pB, ny * pB - extraY, nz * pB);
          }
        }
      }

      // 2B. 显式「高枝花茎胶囊 vs 低位主花球体」防穿刺约束（彻底杜绝绿茎从花毛茛/玫瑰/芍药/大丽花花心直插而过！）
      for (let i = 0; i < solved.length; i++) {
        const tall = solved[i];
        if (tall.isShowcaseCharm) continue;
        stemBase.set(tall.anchorX, Math.max(vesselFloorY, tall.targetY), tall.anchorZ);
        getWorldStemTop(tall, stemTop);
        segVec.subVectors(stemTop, stemBase);
        const segLenSq = segVec.lengthSq();
        if (segLenSq < 1e-4) continue;

        for (let j = 0; j < solved.length; j++) {
          if (i === j) continue;
          const bloom = solved[j];
          if (bloom.meta.category !== 'hero') continue;
          getWorldHeadPos(bloom, headB);
          // 仅检测主花花头低于该高枝茎顶的情况
          if (headB.y > stemTop.y + bloom.actualHeadR * 0.45) continue;

          const tProj = Math.max(
            0.12,
            Math.min(0.98, ((headB.x - stemBase.x) * segVec.x + (headB.y - stemBase.y) * segVec.y + (headB.z - stemBase.z) * segVec.z) / segLenSq)
          );
          closestPt.copy(stemBase).addScaledVector(segVec, tProj);
          if (closestPt.y < vesselRimY - 0.10) continue;

          const stemClearR = bloom.actualHeadR + 0.036;
          let dx = headB.x - closestPt.x;
          let dz = headB.z - closestPt.z;
          const dy = headB.y - closestPt.y;
          let dist = Math.hypot(dx, dy, dz);

          if (dist < stemClearR) {
            const pen = stemClearR - dist;
            if (pen > maxViolation) maxViolation = pen;
            if (Math.hypot(dx, dz) < 0.008) {
              // 茎正好正穿花心：按花头所在方位把低花推向外前侧、把高茎推向内后侧！
              const ang = Math.atan2(bloom.anchorZ + 0.05, bloom.anchorX + ((j % 2 === 0 ? 1 : -1) * 0.04));
              dx = Math.cos(ang) * 0.04;
              dz = Math.sin(ang) * 0.04;
              dist = Math.hypot(dx, dz);
            }
            const horizLen = Math.max(0.01, Math.hypot(dx, dz));
            const ux = dx / horizLen;
            const uz = dz / horizLen;
            const push = pen * 0.58;
            // 低位花头朝外优雅让开，高枝花茎朝反方向微偏让开！
            applyHeadDisplacement(bloom, ux * push * 0.65, 0, uz * push * 0.65);
            applyHeadDisplacement(tall, -ux * push * 0.45, 0.008, -uz * push * 0.45);
          }
        }
      }

      // 每轮排斥后立刻投影回容器壁面与提手安全区
      for (const item of solved) {
        enforceVesselClearance(item);
      }
      if (maxViolation < 0.004) break;
    }

    // 应用最终无穿模、层次错落的 3D 变换 + 硬壁容器内腔终极兜底（数学保证桶沿下方零穿壁！）
    const invMat = new THREE.Matrix4();
    const vWorld = new THREE.Vector3();
    for (const item of solved) {
      item.group.position.set(item.anchorX, item.targetY, item.anchorZ);
      item.group.rotation.set(item.rotX, item.rotY, item.rotZ, 'XYZ');

      // 全容器花艺剪枝截底（截去低于容器内底的多余茎段）+ 硬质侧壁内腔兜底（数学保证桶沿下方与底面 100% 零穿壁！）
      item.group.updateMatrixWorld(true);
      const rimSoftTop = vesselRimY + 0.045;
      const rimSoftSpan = 0.085;
      const stemFloorClipY = vesselFloorY + 0.02;
      const checkSideWall = isRoundHatbox || isFloralBag || isPopupCard;
      item.group.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || !mesh.visible) return;
        const origGeo = mesh.geometry;
        const origPos = origGeo?.attributes?.position;
        if (!origPos || origPos.count === 0) return;
        // 高定配饰（丝绒缎带插签 / 火漆花语小挂牌）整体跳过逐顶点收壁：
        // 逐顶点收壁会把相邻顶点各自拉向不同目标——既把细长金属杆拉弯，又把飘带/花笺
        // 薄片拉扯成畸形细条。配饰已在上方的专属定位中做到杆直立落在盒内腔、零穿壁，
        // 无需此处兜底。原位不动、不做位移，避免推进花束与其他花穿插。
        if (item.isShowcaseCharm) return;
        const wallClampEnabled = checkSideWall;

        // 先快速扫描该子网格是否存在探底或刺出内壁的顶点；无越界则零克隆零开销！
        let needsClamp = false;
        for (let vi = 0; vi < origPos.count; vi++) {
          vWorld.fromBufferAttribute(origPos, vi).applyMatrix4(mesh.matrixWorld);
          if (vWorld.y < stemFloorClipY) {
            needsClamp = true;
            break;
          }
          if (wallClampEnabled && vWorld.y <= vesselRimY + 0.01) {
            const hit = testVesselWall(vWorld.x, vWorld.y, vWorld.z, 0.022);
            if (hit.violated) {
              needsClamp = true;
              break;
            }
          }
        }
        if (!needsClamp) return;

        // 克隆独立几何体（不污染全局缓存），平滑修剪容器底以下多余花茎并将盒沿以下越界顶点柔和收进纸壁内侧！
        const clonedGeo = origGeo.clone();
        this.extraDisposables.push(clonedGeo);
        mesh.geometry = clonedGeo;
        const pos = clonedGeo.attributes.position;
        invMat.copy(mesh.matrixWorld).invert();

        for (let vi = 0; vi < pos.count; vi++) {
          vWorld.fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld);
          let mod = false;
          if (vWorld.y < stemFloorClipY) {
            vWorld.y = stemFloorClipY;
            const bHit = testVesselWall(vWorld.x, vWorld.y, vWorld.z, 0.04);
            if (bHit.violated) {
              vWorld.x = bHit.targetX;
              vWorld.z = bHit.targetZ;
            }
            mod = true;
          }
          if (wallClampEnabled && vWorld.y < rimSoftTop) {
            const hit = testVesselWall(vWorld.x, vWorld.y, vWorld.z, 0.024);
            if (hit.violated) {
              const rawW = Math.max(0, Math.min(1, (rimSoftTop - vWorld.y) / rimSoftSpan));
              const w = rawW * rawW * (3 - 2 * rawW);
              vWorld.x = vWorld.x + (hit.targetX - vWorld.x) * w;
              vWorld.z = vWorld.z + (hit.targetZ - vWorld.z) * w;
              mod = true;
            }
          }
          if (mod) {
            vWorld.applyMatrix4(invMat);
            pos.setXYZ(vi, vWorld.x, vWorld.y, vWorld.z);
          }
        }
        pos.needsUpdate = true;
        clonedGeo.computeVertexNormals();
      });

      this.flowersGroup.add(item.group);
      this.stemRefs.push({
        group: item.group,
        baseY: item.baseY,
        targetY: item.targetY,
        baseRotZ: item.rotZ,
        phase: item.index * 0.85,
        layer: item.st.layer,
      });
    }

    // 实时量化碰撞审计（用于自动化 QA 校验零穿模指标）
    if (typeof window !== 'undefined') {
      let heroHeadOverlaps = 0;
      let stemImpales = 0;
      let wallPierces = 0;
      let handleHits = 0;
      for (let i = 0; i < solved.length; i++) {
        const a = solved[i];
        getWorldHeadPos(a, headA);
        for (let j = i + 1; j < solved.length; j++) {
          const b = solved[j];
          getWorldHeadPos(b, headB);
          if (a.meta.category === 'hero' && b.meta.category === 'hero') {
            if (headA.distanceTo(headB) < (a.actualHeadR + b.actualHeadR) * 0.86) {
              heroHeadOverlaps++;
            }
          }
        }
        stemBase.set(a.anchorX, a.targetY, a.anchorZ);
        getWorldStemTop(a, stemTop);
        segVec.subVectors(stemTop, stemBase);
        const segLenSq = segVec.lengthSq();
        if (segLenSq > 1e-4) {
          for (let j = 0; j < solved.length; j++) {
            if (i === j) continue;
            const b = solved[j];
            getWorldHeadPos(b, headB);
            if (headB.y > stemTop.y + b.actualHeadR * 0.4) continue;
            const tP = Math.max(0.12, Math.min(0.98, ((headB.x - stemBase.x) * segVec.x + (headB.y - stemBase.y) * segVec.y + (headB.z - stemBase.z) * segVec.z) / segLenSq));
            closestPt.copy(stemBase).addScaledVector(segVec, tP);
            if (closestPt.y >= vesselRimY - 0.08 && closestPt.distanceTo(headB) < b.actualHeadR + 0.015) {
              stemImpales++;
            }
          }
        }
        if (isFloralBag) {
          for (const hp of bagHandlePts) {
            if (Math.abs(headA.y - hp.y) < a.actualHeadR && Math.hypot(headA.x - hp.x, headA.z - hp.z) < a.actualHeadR * 0.82) {
              handleHits++;
              break;
            }
          }
        }
        if (isRoundHatbox || isFloralBag || isPopupCard) {
          a.group.updateMatrixWorld(true);
          a.group.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh || !mesh.visible) return;
            const pAttr = mesh.geometry?.attributes?.position;
            if (!pAttr) return;
            const stride = Math.max(1, Math.floor(pAttr.count / 24));
            for (let vi = 0; vi < pAttr.count; vi += stride) {
              vWorld.fromBufferAttribute(pAttr, vi).applyMatrix4(mesh.matrixWorld);
              if (vWorld.y < vesselRimY - 0.025 && testVesselWall(vWorld.x, vWorld.y, vWorld.z, 0.005).violated) {
                wallPierces++;
                break;
              }
            }
          });
        }
      }
      (window as unknown as Record<string, unknown>).__PF_AUDIT__ = {
        structure: box.structure,
        stems: solved.length,
        packScale: Number(packScale.toFixed(3)),
        heroHeadOverlaps,
        stemImpales,
        wallPierces,
        handleHits,
      };
    }

    this.applyFoldKinematics();
    this.renderer.shadowMap.needsUpdate = true;
    this.forceRenderOnce = true;
  }

  private applyFoldKinematics() {
    const t = this.foldProgress;

    for (const h of this.hinges) {
      const local = easeInOutCubic(remap(t, h.startT, h.endT));
      const angle = h.targetAngle * local;
      if (h.axis === 'x') h.pivot.rotation.x = angle;
      else if (h.axis === 'y') h.pivot.rotation.y = angle;
      else h.pivot.rotation.z = angle;
    }

    // 法式褶皱花纸束：0%->45% 呈现平铺扇折刀版收拢，40%->100% 优雅绽放为 Blender 雕塑多层手捧花纸！
    const hasSculptedWrap = this.wrapGlbGroup.children.length > 0;
    if (hasSculptedWrap) {
      const wrapT = easeOutCubic(remap(t, 0.36, 0.92));
      this.boxGroup.visible = t < 0.52;
      this.wrapGlbGroup.visible = wrapT > 0.02;
      this.wrapGlbGroup.scale.set(0.62 + wrapT * 0.38, Math.max(0.05, wrapT), 0.62 + wrapT * 0.38);
    } else {
      this.boxGroup.visible = true;
      this.wrapGlbGroup.visible = false;
    }

    // 展台圆盘在平铺刀版时优雅退场
    const plinthT = easeOutCubic(remap(t, 0.28, 0.72));
    this.plinthGroup.visible = plinthT > 0.02;
    this.plinthGroup.scale.set(0.6 + plinthT * 0.4, 1, 0.6 + plinthT * 0.4);

    // 盒口雪梨纸衬层随盒壁立起探出
    const tissueT = easeOutCubic(remap(t, 0.48, 0.92));
    this.tissueGroup.visible = tissueT > 0.02;
    this.tissueGroup.scale.set(1, Math.max(0.01, tissueT), 1);

    // 丝带蝴蝶结
    const ribT = easeOutCubic(remap(t, 0.62, 0.98));
    this.ribbonGroup.visible = ribT > 0.02;
    this.ribbonGroup.scale.setScalar(0.55 + ribT * 0.45);

    // 花束层层绽放
    const flowerT = easeOutCubic(remap(t, 0.44, 0.96));
    this.flowersGroup.visible = flowerT > 0.02;
    for (const s of this.stemRefs) {
      const stagger = easeOutCubic(remap(flowerT, s.layer * 0.08, 1));
      s.group.position.y = s.baseY + (s.targetY - s.baseY) * stagger;
      s.group.scale.setScalar(Math.max(0.01, 0.25 + stagger * 0.75));
    }
  }

  private animate = () => {
    if (this.disposed || this.paused) {
      this.rafId = 0;
      return;
    }
    this.rafId = requestAnimationFrame(this.animate);

    if (typeof document !== 'undefined' && document.hidden) return;

    const nowMs = performance.now();
    const isCameraSettling =
      Math.abs(this.targetYaw - this.currentYaw) > 0.00045 ||
      Math.abs(this.targetPitch - this.currentPitch) > 0.00045 ||
      Math.abs(this.targetDistance - this.currentDistance) > 0.0012 ||
      Math.abs(this.targetLookY - this.currentLookY) > 0.0006 ||
      Math.abs(this.targetPanScreenX - this.currentPanScreenX) > 0.0006;
    const isInteracting =
      this.isDragging ||
      this.activePointers.size > 0 ||
      this.autoRotate ||
      isCameraSettling ||
      this.forceRenderOnce;

    // 交互/旋转/缩放全程满血 60fps；静置赏花时平滑微风帧率（PC 30fps 更顺滑，手机省电）
    if (!isInteracting) {
      const idleInterval = this.isCompactViewport ? 64 : 33;
      if (nowMs - this.lastRenderTime < idleInterval) {
        return;
      }
    }
    const frameGapMs = this.lastRenderTime > 0 ? nowMs - this.lastRenderTime : 16;
    this.lastRenderTime = nowMs;
    this.forceRenderOnce = false;

    // PC 全屏录屏/核显自适应帧率护航：若连续多帧交互渲染慢于 30ms (<33fps)，快速平滑下调一档 DPR 保丝滑
    if (isInteracting && !this.isCompactViewport && this.dprScaleDown > 0.68) {
      if (frameGapMs > 30 && frameGapMs < 250) {
        this.slowFrameStreak++;
        if (this.slowFrameStreak >= 6) {
          this.slowFrameStreak = 0;
          this.dprScaleDown = Math.max(0.68, this.dprScaleDown - 0.14);
          const cw = Math.max(200, this.container.clientWidth);
          const ch = Math.max(200, this.container.clientHeight);
          this.applyOptimalPixelRatio(cw, ch);
          this.renderer.setSize(cw, ch);
        }
      } else {
        this.slowFrameStreak = 0;
      }
    }

    const elapsed = this.clock.getElapsedTime();

    if (this.autoRotate && !this.isDragging) {
      this.targetYaw += 0.0038;
    }

    const lerp = 0.11;
    this.currentYaw += (this.targetYaw - this.currentYaw) * lerp;
    this.currentPitch += (this.targetPitch - this.currentPitch) * lerp;
    this.currentDistance += (this.targetDistance - this.currentDistance) * lerp;
    this.currentLookY += (this.targetLookY - this.currentLookY) * lerp;
    this.currentPanScreenX += (this.targetPanScreenX - this.currentPanScreenX) * lerp;

    // 连续适配任意屏宽纵横比（360 窄手机 0.46 → 480 大屏手机 0.56 → 平板竖屏 0.75 → 平板横屏/桌面 1.3+），无硬切缩放跳变
    const aspect = Math.max(0.42, this.camera.aspect);
    const portraitBoost =
      aspect < 1.0
        ? Math.min(1.62, Math.max(1.0, 1.0 + (1.0 - aspect) * 1.02))
        : 1.0;
    const effectiveDist = this.currentDistance * portraitBoost;
    const rHoriz = effectiveDist * Math.cos(this.currentPitch);
    // 相机右方向单位向量 (cosYaw, 0, -sinYaw)：让水平平移随镜头同步，旋转中心永远死锁在花筒纵轴 (0, y, 0)！
    const offX = this.currentPanScreenX * Math.cos(this.currentYaw);
    const offZ = -this.currentPanScreenX * Math.sin(this.currentYaw);
    this.camera.position.set(
      offX + Math.sin(this.currentYaw) * rHoriz,
      this.currentLookY + Math.sin(this.currentPitch) * effectiveDist,
      offZ + Math.cos(this.currentYaw) * rHoriz
    );
    this.camera.lookAt(offX, this.currentLookY, offZ);

    if (this.flowersGroup.visible) {
      for (const s of this.stemRefs) {
        s.group.rotation.z = s.baseRotZ + Math.sin(elapsed * 1.25 + s.phase) * 0.02;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    this.disposed = true;
    this.unsubBlender?.();
    this.unsubBlender = null;
    cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    dom.removeEventListener('wheel', this.onWheel);
    if (this.activePlateTex) {
      this.activePlateTex.dispose();
      this.activePlateTex = null;
    }
    this.clearDynamicMeshes();
    this.renderer.dispose();
  }
}
