import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import * as THREE from 'three';
import { Leaf, Plus, RotateCw, Scissors, X } from 'lucide-react';
import type { AtmosphereMode } from '../types';
import { BOTANICALS, BOTANICAL_MAP } from '../engine/botanicals';
import {
  BOTANICAL_ANATOMY,
  buildMonet3DFlower,
  onBlenderBotanicalsReady,
  preloadBlenderBotanicals,
} from '../engine/monetFlowers3D';
import { BotanicalLineWatermark, RococoProp } from './RococoOrnaments';

interface SoloFlowerCanvasProps {
  botanicalId: string;
  withLeaves: boolean;
  atmosphere: AtmosphereMode;
  autoRotate?: boolean;
}

/** 单株 3D 莫奈立体花特写转台画布（可拖拽 360° 端详花序、分枝、复叶与莫奈笔触） */
export function SoloFlowerCanvas({
  botanicalId,
  withLeaves,
  atmosphere,
  autoRotate = true,
}: SoloFlowerCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const autoRotRef = useRef(autoRotate);
  autoRotRef.current = autoRotate;
  const [glbRev, setGlbRev] = useState(0);

  useEffect(() => {
    preloadBlenderBotanicals();
    return onBlenderBotanicalsReady(() => setGlbRev((n) => n + 1));
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(260, container.clientWidth || 560);
    const height = Math.max(260, container.clientHeight || 480);
    const isCompact = width < 560 || window.innerWidth < 768;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 30);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    const maxPixels = isCompact ? 2_200_000 : 1_800_000;
    const budgetDpr = Math.sqrt(maxPixels / Math.max(1, width * height));
    renderer.setPixelRatio(
      Math.max(1, Math.min(window.devicePixelRatio || 1, isCompact ? 3.0 : 1.5, budgetDpr))
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 莫奈单花特写沙龙布光（通透天光 + 柔和侧光，避免花瓣过曝发白）
    const isDusk = atmosphere === 'dusk';
    const isGolden = atmosphere === 'golden' || atmosphere === 'christmas';
    const hemi = new THREE.HemisphereLight(
      isGolden ? 0xfff0d8 : isDusk ? 0xb4ded8 : 0xf4fbf8,
      isDusk ? 0x265256 : 0x7aa89e,
      isDusk ? 1.18 : 1.28
    );
    scene.add(hemi);

    const key = new THREE.DirectionalLight(isGolden ? 0xffd5a0 : 0xfff5e4, 1.48);
    key.position.set(2.4, 3.6, 3.0);
    key.castShadow = true;
    scene.add(key);

    const rim = new THREE.DirectionalLight(isDusk ? 0x8ad2c8 : 0xc6eae0, 0.96);
    rim.position.set(-2.8, 2.2, -2.4);
    scene.add(rim);

    const fill = new THREE.DirectionalLight(0xfce2e8, 0.48);
    fill.position.set(-1.6, 1.0, 2.8);
    scene.add(fill);

    // 构造单株 3D 莫奈花（支持带叶原枝 / 净茎去叶双态实时切换）
    const holder = new THREE.Group();
    const flower = buildMonet3DFlower(botanicalId, 1, { withLeaves });
    holder.add(flower);

    const box3 = new THREE.Box3().setFromObject(flower);
    const size = box3.getSize(new THREE.Vector3());
    const center = box3.getCenter(new THREE.Vector3());
    flower.position.set(-center.x, -center.y, -center.z);
    scene.add(holder);

    const focusY = size.y * 0.02;
    const maxDim = Math.max(size.x * 1.15, size.y * 1.02, size.z * 1.15, 0.85);
    let yaw = 0.24;
    let pitch = 0.28; // 兼顾观赏多头花序、木本分枝与复叶层次的宽裕视野！
    let dist = Math.max(1.88, maxDim * 2.02);
    let dragging = false;
    let lx = 0;
    let ly = 0;
    const pointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist: number | null = null;
    const getPinch = () => {
      if (pointers.size < 2) return null;
      const pts = Array.from(pointers.values());
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragging = true;
      if (pointers.size >= 2) {
        lastPinchDist = getPinch();
      } else {
        lx = e.clientX;
        ly = e.clientY;
        lastPinchDist = null;
      }
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size >= 2) {
        const d = getPinch();
        if (d !== null && lastPinchDist !== null && d > 8 && lastPinchDist > 8) {
          dist = Math.max(1.05, Math.min(4.4, dist * Math.pow(lastPinchDist / d, 0.92)));
        }
        lastPinchDist = d;
        return;
      }
      if (!dragging) return;
      yaw -= (e.clientX - lx) * 0.01;
      pitch = Math.max(-0.4, Math.min(1.25, pitch + (e.clientY - ly) * 0.008));
      lx = e.clientX;
      ly = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      lastPinchDist = null;
      if (pointers.size === 1) {
        const rem = Array.from(pointers.values())[0];
        lx = rem.x;
        ly = rem.y;
        dragging = true;
        return;
      }
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = Math.max(1.05, Math.min(4.4, dist + e.deltaY * 0.0018));
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = Math.max(220, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const clock = new THREE.Clock();
    let raf = 0;
    let lastDraw = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const nowMs = performance.now();
      if (!dragging && !autoRotRef.current && nowMs - lastDraw < 55) return;
      lastDraw = nowMs;
      const t = clock.getElapsedTime();
      if (autoRotRef.current && !dragging) {
        yaw += 0.0045;
      }
      holder.position.y = Math.sin(t * 1.4) * 0.02;
      const rH = dist * Math.cos(pitch);
      camera.position.set(
        Math.sin(yaw) * rH,
        Math.sin(pitch) * dist + focusY,
        Math.cos(yaw) * rH
      );
      camera.lookAt(0, focusY, 0);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.dispose();
    };
  }, [botanicalId, withLeaves, atmosphere, glbRev]);

  return <div ref={containerRef} className="w-full h-full select-none touch-none" />;
}

interface SoloFlowerStudioModalProps {
  open: boolean;
  activeBotanicalId: string;
  withLeaves: boolean;
  atmosphere: AtmosphereMode;
  onSelectBotanical: (id: string) => void;
  onChangeWithLeaves: (withLeaves: boolean) => void;
  onAddToBox: (id: string, withLeaves: boolean) => void;
  onClose: () => void;
}

/** 莫奈 3D 立体单花标本鉴赏室（支持带叶原枝 / 净茎去叶双版本切换与真实植物结构解读） */
export function SoloFlowerStudioModal({
  open,
  activeBotanicalId,
  withLeaves,
  atmosphere,
  onSelectBotanical,
  onChangeWithLeaves,
  onAddToBox,
  onClose,
}: SoloFlowerStudioModalProps) {
  const meta = BOTANICAL_MAP[activeBotanicalId] || BOTANICALS[0];
  const anatomy = BOTANICAL_ANATOMY[meta.id];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[78] flex items-center justify-center p-3 sm:p-6 bg-[#1A3938]/62 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl scrapbook-canvas-board rounded-2xl p-2.5 sm:p-3 overflow-visible my-auto"
          >
            <RococoProp name="butterfly" className="hidden sm:block absolute -top-5 right-16 w-14 z-30 rotate-12" />
            <RococoProp name="waxseal" soft className="hidden sm:block absolute -bottom-4 -left-4 w-12 z-30" />

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭单花鉴赏室"
              className="absolute top-5 right-5 z-40 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#5E8E85]/35 text-[#1D3A37] flex items-center justify-center cursor-pointer shadow-xs"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="monet-cotton-slip rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
              {/* 左 7 栏：单株 3D 莫奈花特写舞台 */}
              <div
                className="md:col-span-7 relative min-h-[380px] md:min-h-[560px] flex flex-col"
                style={
                  atmosphere === 'christmas'
                    ? {
                        backgroundImage:
                          'radial-gradient(circle at 50% 42%, rgba(255,246,226,0.94) 0%, rgba(242,221,196,0.88) 54%, rgba(164,66,86,0.52) 100%)',
                      }
                    : {
                        backgroundImage: `radial-gradient(circle at 50% 44%, rgba(255,254,248,0.52) 0%, rgba(190,224,214,0.28) 55%, rgba(132,174,165,0.45) 100%), url('/art/bg-${atmosphere}.jpg')`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }
                }
              >
                <div className="absolute top-4 left-5 z-20 pointer-events-none">
                  <div className="font-script text-3xl text-[#1D3A37] leading-none">
                    Herbier 3D
                  </div>
                  <div className="text-[11px] text-[#3B6660] font-serif mt-0.5">
                    莫奈立体花材单枝鉴赏 · 拖动 360° 端详枝叶与花序结构
                  </div>
                </div>

                {/* 右上角花艺师双形态切换：带叶自然原枝 / 净茎去叶 */}
                <div className="absolute top-4 right-4 z-20 inline-flex items-center rounded-full bg-white/88 backdrop-blur-xs p-0.5 border border-[#5E8E85]/30 shadow-xs">
                  <button
                    type="button"
                    onClick={() => onChangeWithLeaves(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-serif transition-all cursor-pointer ${
                      withLeaves
                        ? 'bg-[#356D65] text-white shadow-xs'
                        : 'text-[#3B6660] hover:text-[#1D3A37]'
                    }`}
                  >
                    <Leaf className="w-3 h-3" />
                    带叶原枝
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeWithLeaves(false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-serif transition-all cursor-pointer ${
                      !withLeaves
                        ? 'bg-[#356D65] text-white shadow-xs'
                        : 'text-[#3B6660] hover:text-[#1D3A37]'
                    }`}
                  >
                    <Scissors className="w-3 h-3" />
                    纯花无叶
                  </button>
                </div>

                <div className="flex-1 w-full h-full">
                  <SoloFlowerCanvas
                    botanicalId={meta.id}
                    withLeaves={withLeaves}
                    atmosphere={atmosphere}
                    autoRotate
                  />
                </div>

                <div className="absolute bottom-3.5 left-5 right-5 flex items-center justify-between text-[11px] text-[#1D3A37] bg-white/82 backdrop-blur-xs px-3.5 py-1.5 rounded-full pointer-events-none">
                  <span className="font-serif font-semibold">
                    {meta.name} · <i className="font-editorial font-normal text-[#447C73]">{meta.latinName}</i>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#447C73]">
                    <RotateCw className="w-3 h-3" />
                    滚轮可缩放特写
                  </span>
                </div>
              </div>

              {/* 右 5 栏：标本档案与 27 种花材切换 */}
              <div className="md:col-span-5 p-5 sm:p-6 flex flex-col justify-between bg-[#FAFAF6] border-l border-[#5C8A82]/18 relative overflow-hidden">
                <BotanicalLineWatermark className="absolute -right-8 -bottom-10 w-56 h-56 text-[#76A49A]/18" />

                <div className="relative z-10 space-y-4">
                  <div className="pb-3 border-b border-[#5C8A82]/18">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-[#1D3A37]/15"
                        style={{ backgroundColor: meta.primaryHex }}
                      />
                      <h3 className="font-serif text-xl font-bold text-[#1D3A37]">{meta.name}</h3>
                    </div>
                    <p className="font-editorial italic text-xs text-[#547C76] mt-0.5">
                      {meta.latinName} · {meta.seasonTag}
                    </p>
                    <p className="text-xs text-[#3B6660] mt-2 leading-relaxed">
                      花语：{meta.floriography} · 花市参考约 ¥{meta.marketPriceYuan}/枝
                    </p>
                    {anatomy && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-[#EEF6F3] border border-[#5C8A82]/20 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="px-2 py-0.5 rounded-full bg-[#356D65] text-white font-medium">
                            {anatomy.roleLabel}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white text-[#2D5F58] border border-[#5C8A82]/25 font-serif">
                            {anatomy.habitLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#284E48] leading-snug pt-0.5">
                          <span className="font-semibold">花序结构：</span>
                          {anatomy.inflorescence}
                        </div>
                        <div className="text-[11px] text-[#456F68] leading-snug">
                          <span className="font-semibold">
                            {withLeaves ? '当前·带叶原枝：' : '当前·纯花无叶：'}
                          </span>
                          {withLeaves ? anatomy.leafSummary : anatomy.strippedSummary}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[11px] font-serif font-semibold text-[#3B6660] mb-2">
                      切换单枝 3D 莫奈标本（全 27 种）
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 max-h-[225px] overflow-y-auto pr-1">
                      {BOTANICALS.map((b) => {
                        const active = b.id === meta.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => onSelectBotanical(b.id)}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#356D65] text-white border-[#356D65] shadow-xs'
                                : 'bg-white/90 hover:bg-[#E9F4F1] text-[#1D3A37] border-[#5C8A82]/20'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
                              style={{ backgroundColor: b.primaryHex }}
                            />
                            <span className="truncate font-serif">{b.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="relative z-10 pt-4 border-t border-[#5C8A82]/18 mt-4">
                  <button
                    type="button"
                    onClick={() => onAddToBox(meta.id, withLeaves)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#356D65] hover:bg-[#285650] text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    采摘一枝《{meta.name}》（{withLeaves ? '带叶原枝' : '纯花无叶'}）插进花匣
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
