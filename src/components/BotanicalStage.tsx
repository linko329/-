import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Flower2,
  Leaf,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AtmosphereMode, BoxConfig, FlowerStemPlacement } from '../types';
import {
  BOTANICALS,
  BOTANICAL_MAP,
  STRUCTURE_MAP,
  analyzeBouquet,
  getBotanicalSvgInner,
} from '../engine/botanicals';
import { BOTANICAL_ANATOMY } from '../engine/monetFlowers3D';
import { FoldStage3D, type FoldStage3DHandle } from './FoldStage3D';

interface BotanicalStageProps {
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  atmosphere?: AtmosphereMode;
  pureBloomMode?: boolean;
  onChangeStems: (next: FlowerStemPlacement[]) => void;
  onTogglePureBloom?: () => void;
  onDisablePureBloom?: (reason: string) => void;
  onAdjustBoxWidth: (nextWidthMm: number, label?: string) => void;
  onInspectSoloFlower?: (botanicalId: string) => void;
}

export function BotanicalStage({
  box,
  stems,
  atmosphere = 'morning',
  pureBloomMode = false,
  onChangeStems,
  onTogglePureBloom,
  onDisablePureBloom,
  onAdjustBoxWidth,
  onInspectSoloFlower,
}: BotanicalStageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'hero' | 'accent' | 'foliage'>('all');
  const [pickWithLeaves, setPickWithLeaves] = useState<boolean>(() => !pureBloomMode);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [previewStems, setPreviewStems] = useState<FlowerStemPlacement[]>(stems);
  const preview3DRef = useRef<FoldStage3DHandle | null>(null);
  const stemsRef = useRef<FlowerStemPlacement[]>(stems);
  stemsRef.current = stems;

  useEffect(() => {
    if (pureBloomMode) {
      setPickWithLeaves(false);
    }
  }, [pureBloomMode]);

  // 连点 + / - 增减花枝时合并 85ms 内的连续变更，计数器 0ms 响应而 3D 花束仅平滑重建一次！
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewStems(stems);
    }, 85);
    return () => window.clearTimeout(timer);
  }, [stems]);

  const analysis = useMemo(() => analyzeBouquet(box, stems), [box, stems]);

  const stemCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stems) {
      map.set(s.botanicalId, (map.get(s.botanicalId) || 0) + 1);
    }
    return map;
  }, [stems]);

  // 预缓存 27 种花材水彩 SVG，增减花枝绝不重复拼装 27 份 DOM 字符串
  const svgInnerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of BOTANICALS) {
      map.set(b.id, getBotanicalSvgInner(b.id, pickWithLeaves));
    }
    return map;
  }, [pickWithLeaves]);

  const filteredBotanicals = useMemo(
    () =>
      categoryFilter === 'all'
        ? BOTANICALS
        : BOTANICALS.filter((b) => b.category === categoryFilter),
    [categoryFilter]
  );

  // 按花材种类分组汇总当前花束，清晰展示每种花材枝数，告别卡顿的 2D 拖拽微调
  const groupedStems = useMemo(() => {
    const map = new Map<
      string,
      { botanicalId: string; count: number; leafCount: number }
    >();
    for (const s of stems) {
      const existing = map.get(s.botanicalId);
      const hasLeaf = s.withLeaves !== false;
      if (existing) {
        existing.count += 1;
        if (hasLeaf) existing.leafCount += 1;
      } else {
        map.set(s.botanicalId, {
          botanicalId: s.botanicalId,
          count: 1,
          leafCount: hasLeaf ? 1 : 0,
        });
      }
    }
    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        meta: BOTANICAL_MAP[entry.botanicalId],
      }))
      .filter((entry) => Boolean(entry.meta));
  }, [stems]);

  // 按真实法式花艺师分层角色智能落位（新插花枝自动错落铺开，支持快速连点不丢枝）
  const addBotanical = (botanicalId: string) => {
    const meta = BOTANICAL_MAP[botanicalId];
    if (!meta) return;
    const current = stemsRef.current;
    const role = BOTANICAL_ANATOMY[botanicalId]?.floristRole ?? 'focal';
    const sameCount = current.filter((s) => s.botanicalId === botanicalId).length;
    const totalCount = current.length;
    // 用黄金角相位打散水平落位，天然错落不扎堆
    const goldenWave = Math.sin((totalCount + 1) * 2.39996 + sameCount * 1.1);
    const span = role === 'line' ? 0.72 : role === 'filler' ? 0.58 : role === 'mass' ? 0.44 : 0.38;
    const baseY = role === 'line' ? 0.92 : role === 'filler' ? 0.78 : role === 'mass' ? 0.56 : 0.44;
    const layer: 0 | 1 | 2 =
      botanicalId === 'wax_seal_charm' || botanicalId === 'velvet_bow_pick'
        ? 2
        : role === 'line'
        ? 0
        : role === 'focal'
        ? 2
        : 1;

    const x = Number(Math.max(-0.85, Math.min(0.85, goldenWave * span)).toFixed(2));
    const y = Number(
      Math.max(0.26, Math.min(0.98, baseY + (sameCount % 2 === 0 ? 0.04 : -0.05))).toFixed(2)
    );

    const isPureFoliage = meta.category === 'foliage' && botanicalId !== 'golden_wheat';
    if (pureBloomMode && isPureFoliage) {
      onDisablePureBloom?.(`你添加了叶材《${meta.name}》，已自动切回「带叶原枝」模式以完整显示枝叶`);
    }

    const newStem: FlowerStemPlacement = {
      uid: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      botanicalId,
      x,
      y,
      layer,
      angleDeg: Math.round(x * (role === 'line' ? 38 : 26)),
      scale: 1,
      flipX: x > 0.15,
      withLeaves: isPureFoliage ? true : pickWithLeaves,
    };
    const next = [...current, newStem];
    stemsRef.current = next;
    onChangeStems(next);
  };

  const removeOneBotanical = (botanicalId: string) => {
    const current = stemsRef.current;
    for (let i = current.length - 1; i >= 0; i--) {
      if (current[i].botanicalId === botanicalId) {
        const next = [...current.slice(0, i), ...current.slice(i + 1)];
        stemsRef.current = next;
        onChangeStems(next);
        return;
      }
    }
  };

  const toggleSpeciesLeaves = (botanicalId: string, currentlyVisibleLeaves: boolean) => {
    const nextLeaf = !currentlyVisibleLeaves;
    if (nextLeaf && pureBloomMode) {
      const name = BOTANICAL_MAP[botanicalId]?.name || '该花材';
      onDisablePureBloom?.(`已为《${name}》开启枝叶，自动切回「带叶原枝」模式`);
    }
    onChangeStems(
      stems.map((s) => (s.botanicalId === botanicalId ? { ...s, withLeaves: nextLeaf } : s))
    );
  };

  // 真实法式花艺师一键分层匀花（线条枝条 / 多头点缀 / 团块打底 / 焦点主花不对称错落分布）
  const autoFanBalance = () => {
    if (stems.length === 0) return;
    const roleGroups: Record<'line' | 'filler' | 'mass' | 'focal', FlowerStemPlacement[]> = {
      line: [],
      filler: [],
      mass: [],
      focal: [],
    };
    for (const st of stems) {
      const role = BOTANICAL_ANATOMY[st.botanicalId]?.floristRole ?? 'focal';
      roleGroups[role].push(st);
    }

    const arranged: FlowerStemPlacement[] = [];
    const distribute = (
      list: FlowerStemPlacement[],
      layer: 0 | 1 | 2,
      span: number,
      baseY: number,
      asymShift: number,
      maxAngle: number
    ) => {
      const n = list.length;
      list.forEach((st, idx) => {
        const ratio = n === 1 ? asymShift : (idx / (n - 1)) * 2 - 1;
        const x = Math.max(-0.82, Math.min(0.82, ratio * span + asymShift * 0.18));
        const yStagger = (idx % 2 === 0 ? 0.05 : -0.05) - Math.abs(ratio) * 0.08;
        arranged.push({
          ...st,
          layer,
          x: Number(x.toFixed(2)),
          y: Number(Math.max(0.24, Math.min(0.98, baseY + yStagger)).toFixed(2)),
          angleDeg: Math.round(x * maxAngle),
        });
      });
    };

    distribute(roleGroups.line, 0, 0.72, 0.94, -0.15, 42);
    distribute(roleGroups.filler, 1, 0.56, 0.8, 0.12, 34);
    distribute(roleGroups.mass, 1, 0.42, 0.56, -0.18, 22);
    distribute(roleGroups.focal, 2, 0.36, 0.42, 0.14, 24);
    onChangeStems(arranged);
  };

  const previewBackdropStyle = useMemo(() => {
    if (atmosphere === 'christmas') {
      return {
        background:
          'radial-gradient(circle at 52% 40%, rgba(246,208,144,0.34) 0%, rgba(132,38,58,0.68) 48%, rgba(28,52,44,0.94) 100%)',
      };
    }
    if (atmosphere === 'dusk') {
      return {
        background:
          'radial-gradient(circle at 52% 38%, rgba(126,184,186,0.38) 0%, rgba(36,78,86,0.78) 54%, rgba(20,44,52,0.92) 100%)',
      };
    }
    if (atmosphere === 'golden') {
      return {
        background:
          'radial-gradient(circle at 50% 35%, rgba(255,244,218,0.92) 0%, rgba(236,214,188,0.88) 62%, rgba(206,188,166,0.9) 100%)',
      };
    }
    return {
      background:
        'radial-gradient(circle at 50% 34%, rgba(248,253,251,0.95) 0%, rgba(215,237,232,0.9) 62%, rgba(186,217,210,0.92) 100%)',
    };
  }, [atmosphere]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
      {/* 左侧 7 栏：实时 3D 插花预览舞台 + 当前花束按种增减清单 */}
      <div className="lg:col-span-7 space-y-3.5 sm:space-y-4">
        <div className="monet-cotton-slip rounded-xl p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#5C8A82]/18">
            <div>
              <h3 className="font-serif text-sm sm:text-base font-bold text-[#1D3A37]">
                3D 实时插花展台
              </h3>
              <p className="text-[11px] text-[#5F8881]">
                拖动旋转 / 滚轮或双指缩放 · 右侧轻点花材即刻立体入匣
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={autoFanBalance}
                disabled={stems.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#356D65] hover:bg-[#27554E] disabled:opacity-40 text-white text-[11px] font-serif cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                法式匀花
              </button>
              {onTogglePureBloom && (
                <button
                  type="button"
                  onClick={onTogglePureBloom}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-serif transition-colors cursor-pointer ${
                    pureBloomMode
                      ? 'bg-[#C9788D] text-white border-[#B56077]'
                      : 'bg-[#EBF5F2] hover:bg-[#D9ECE7] text-[#2B5A53] border-[#5C8A82]/25'
                  }`}
                >
                  {pureBloomMode ? (
                    <>
                      <Scissors className="w-3 h-3" />
                      纯花无叶
                    </>
                  ) : (
                    <>
                      <Leaf className="w-3 h-3 text-[#447C73]" />
                      带叶原枝
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => onChangeStems([])}
                disabled={stems.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#F5E6EA] disabled:opacity-40 text-[#8F4D5E] border border-[#C99BA7]/40 text-[11px] font-serif cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                清空
              </button>
            </div>
          </div>

          {/* 真 3D 实时花匣视口（背景主 3D 舞台已自动暂停，零卡顿 60fps！） */}
          <div
            className="relative w-full h-[235px] min-[440px]:h-[275px] sm:h-[340px] rounded-xl overflow-hidden border border-[#5C8A82]/22"
            style={previewBackdropStyle}
          >
            <FoldStage3D
              ref={preview3DRef}
              box={box}
              stems={previewStems}
              foldProgress={1}
              pureBloomMode={pureBloomMode}
              atmosphere={atmosphere}
              autoRotate={autoRotate}
              interactive
              initialPreset="threeQuarter"
            />

            {/* 右下轻量视角小胶囊（位于展台底座留白处，绝不遮挡花束） */}
            <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1 px-1.5 py-1 rounded-full bg-white/94 border border-[#5C8A82]/25 shadow-xs">
              <button
                type="button"
                onClick={() => preview3DRef.current?.zoomBy(0.84)}
                aria-label="放大花匣"
                title="放大"
                className="w-6 h-6 rounded-full hover:bg-[#E7F3F0] text-[#285751] flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => preview3DRef.current?.zoomBy(1.18)}
                aria-label="缩小花匣"
                title="缩小"
                className="w-6 h-6 rounded-full hover:bg-[#E7F3F0] text-[#285751] flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                aria-label="切换 360° 旋转"
                title="360° 自动旋转"
                className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  autoRotate
                    ? 'bg-[#356D65] text-white'
                    : 'hover:bg-[#E7F3F0] text-[#285751]'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => preview3DRef.current?.setCameraPreset('threeQuarter')}
                aria-label="重置视角"
                title="复位视角"
                className="w-6 h-6 rounded-full hover:bg-[#E7F3F0] text-[#285751] flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {stems.length === 0 && (
              <div className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/88 text-[#285751] border border-[#5C8A82]/25 text-[11px] font-serif shadow-xs">
                  <Flower2 className="w-3.5 h-3.5 text-[#447C73]" />
                  <span>花匣空着呢，点右侧花材即可立体插入</span>
                </div>
              </div>
            )}
          </div>

          {/* 当前花束按品种清点与快速微调条（零拖拽卡顿！） */}
          <div className="mt-3 pt-2.5 border-t border-[#5C8A82]/16">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-serif font-semibold text-[#1D3A37]">
                当前已插花材（{groupedStems.length} 种 · 共 {stems.length} 枝）
              </span>
              <span className="text-[10px] text-[#5F8881]">
                可按花种直接增减枝数或切带叶状态
              </span>
            </div>

            {groupedStems.length === 0 ? (
              <p className="text-[11px] text-[#6B918B] py-2">
                尚未插入花材，在右侧花材图鉴中轻点任意花枝即可开始配花。
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-[126px] overflow-y-auto pr-0.5">
                {groupedStems.map((g) => {
                  const visibleHasLeaves = g.leafCount > 0 && !pureBloomMode;
                  return (
                    <div
                      key={g.botanicalId}
                      className="inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full bg-white/92 border border-[#5C8A82]/24 text-[11px] text-[#1D3A37]"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: g.meta.primaryHex }}
                      />
                      <span className="font-serif font-medium whitespace-nowrap">
                        {g.meta.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSpeciesLeaves(g.botanicalId, visibleHasLeaves)}
                        title={
                          visibleHasLeaves
                            ? '当前带叶，点击切换为去叶净茎'
                            : '当前无叶，点击恢复带叶显示'
                        }
                        className={`px-1 py-0.5 rounded-full text-[9.5px] cursor-pointer transition-colors ${
                          visibleHasLeaves
                            ? 'bg-[#E7F4F0] text-[#2F635B]'
                            : 'bg-[#F6EBF0] text-[#945368]'
                        }`}
                      >
                        {visibleHasLeaves ? '叶' : '纯'}
                      </button>
                      {onInspectSoloFlower && (
                        <button
                          type="button"
                          onClick={() => onInspectSoloFlower(g.botanicalId)}
                          title={`360° 单独鉴赏「${g.meta.name}」`}
                          aria-label={`单独鉴赏${g.meta.name}`}
                          className="w-5 h-5 rounded-full hover:bg-[#EBF5F2] text-[#4C7A72] flex items-center justify-center cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                      )}
                      <div className="inline-flex items-center rounded-full bg-[#EFF7F4] border border-[#5C8A82]/20">
                        <button
                          type="button"
                          onClick={() => removeOneBotanical(g.botanicalId)}
                          aria-label={`减少一枝${g.meta.name}`}
                          className="w-5 h-5 flex items-center justify-center text-[#356D65] hover:bg-[#DCEEE8] rounded-l-full cursor-pointer"
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <span className="px-1.5 text-[10.5px] font-medium tabular-nums text-[#1D3A37]">
                          {g.count}
                        </span>
                        <button
                          type="button"
                          onClick={() => addBotanical(g.botanicalId)}
                          aria-label={`增加一枝${g.meta.name}`}
                          className="w-5 h-5 flex items-center justify-center text-[#356D65] hover:bg-[#DCEEE8] rounded-r-full cursor-pointer"
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 轻量雾蓝成本与饱满度条 */}
        <div className="monet-cotton-slip rounded-xl px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <div className="text-[10px] text-[#618A83]">花市参考 / 花店估价</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-serif text-lg font-bold text-[#2D5F58] tabular-nums">
                ¥{analysis.marketCostYuan}
              </span>
              <span className="text-[11px] text-[#779D96] line-through tabular-nums">
                ¥{analysis.floristLowYuan}–{analysis.floristHighYuan}
              </span>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between gap-1 text-[10px] text-[#618A83]">
              <span>盒口饱满度</span>
              <span className="tabular-nums text-[#4E7A6B]">盒宽 {box.widthMm}mm</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="font-serif text-lg font-bold text-[#1D3A37] tabular-nums">
                {analysis.fullnessPercent}%
              </span>
              <span className="text-[11px] text-[#4E7A6B]">
                {analysis.fullnessStatus === 'ideal'
                  ? '黄金蓬松'
                  : analysis.fullnessStatus === 'sparse'
                  ? '略稀疏'
                  : '偏满'}
              </span>
              {(() => {
                const defaultW = STRUCTURE_MAP[box.structure]?.defaultDims.widthMm ?? 144;
                const isModifiedW = box.widthMm !== defaultW;
                return (
                  <div className="inline-flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      disabled={box.widthMm <= 100}
                      onClick={() =>
                        onAdjustBoxWidth(Math.max(100, box.widthMm - 12), '已收窄盒口 12mm')
                      }
                      title="收窄盒口 12mm"
                      className="px-1.5 py-0.5 rounded-full bg-[#EDF6F3] hover:bg-[#DCEEE8] disabled:opacity-35 text-[#2D5F58] text-[10px] font-serif border border-[#5C8A82]/25 cursor-pointer"
                    >
                      收窄
                    </button>
                    <button
                      type="button"
                      disabled={box.widthMm >= 190}
                      onClick={() =>
                        onAdjustBoxWidth(Math.min(190, box.widthMm + 12), '已加宽盒口 12mm，花束更舒展')
                      }
                      title="加宽盒口 12mm"
                      className={`px-1.5 py-0.5 rounded-full disabled:opacity-35 text-[10px] font-serif border cursor-pointer ${
                        analysis.fullnessStatus === 'crowded'
                          ? 'bg-[#356D65] text-white border-[#356D65] shadow-2xs'
                          : 'bg-[#EDF6F3] hover:bg-[#DCEEE8] text-[#2D5F58] border-[#5C8A82]/25'
                      }`}
                    >
                      加宽
                    </button>
                    {isModifiedW && (
                      <button
                        type="button"
                        onClick={() =>
                          onAdjustBoxWidth(defaultW, `已恢复默认盒宽 ${defaultW}mm`)
                        }
                        title={`一键恢复默认盒宽（${defaultW}mm）`}
                        className="px-1.5 py-0.5 rounded-full bg-[#FAF2E4] hover:bg-[#F2E3C6] text-[#835E24] text-[10px] font-serif border border-[#C9A45A]/35 cursor-pointer"
                      >
                        复原
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#618A83]">莫奈色彩和谐 · {analysis.harmonyScore} 分</div>
            <div className="mt-1 flex items-center gap-1.5">
              {analysis.swatches.map((sw, i) => (
                <span
                  key={`${sw.hex}-${i}`}
                  title={sw.name}
                  className="w-4 h-4 rounded-full border border-[#1D3A37]/15"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 右侧 5 栏：27 种植物水彩图鉴（卡片内置加减枝按钮） */}
      <div className="lg:col-span-5 monet-cotton-slip rounded-xl p-3.5 sm:p-5">
        <div className="flex items-baseline justify-between gap-2 pb-2.5 mb-3 border-b border-[#5C8A82]/18">
          <div>
            <h3 className="font-serif text-sm sm:text-base font-bold text-[#1D3A37]">
              3D 花材图鉴（27 种）
            </h3>
            <p className="text-[11px] text-[#5F8881]">轻点标本或用 + / − 自由增减花枝</p>
          </div>
          <span className="font-editorial italic text-xs text-[#366E66] tabular-nums">
            已采 {stems.length} 枝
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', '全部'],
                ['hero', '主花'],
                ['accent', '配花'],
                ['foliage', '叶材'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === key
                    ? 'bg-[#356D65] text-white font-medium'
                    : 'bg-[#EBF5F2] text-[#3B6660] hover:bg-[#D9ECE7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="inline-flex items-center rounded-full bg-[#EDF6F3] p-0.5 border border-[#5C8A82]/24">
            <button
              type="button"
              onClick={() => {
                setPickWithLeaves(true);
                if (pureBloomMode) {
                  onDisablePureBloom?.('已切换为「新枝带叶」，自动退出「纯花无叶」模式');
                }
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] cursor-pointer transition-colors ${
                pickWithLeaves ? 'bg-[#356D65] text-white' : 'text-[#3B6660]'
              }`}
            >
              <Leaf className="w-3 h-3" />
              新枝带叶
            </button>
            <button
              type="button"
              onClick={() => setPickWithLeaves(false)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] cursor-pointer transition-colors ${
                !pickWithLeaves ? 'bg-[#356D65] text-white' : 'text-[#3B6660]'
              }`}
            >
              <Scissors className="w-3 h-3" />
              新枝无叶
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2 max-h-[380px] sm:max-h-[470px] overflow-y-auto overscroll-contain pr-1">
          {filteredBotanicals.map((item) => {
            const countInBox = stemCountMap.get(item.id) || 0;
            return (
              <div
                key={item.id}
                onClick={() => addBotanical(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    addBotanical(item.id);
                  }
                }}
                className={`group relative flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer select-none ${
                  countInBox > 0
                    ? 'bg-white border-[#447C73]/55 shadow-2xs'
                    : 'bg-white/80 hover:bg-white border-[#5C8A82]/18 hover:border-[#447C73]'
                }`}
              >
                <div className="w-10 h-13 sm:w-11 sm:h-14 shrink-0 rounded-lg bg-[#F3FAF8] border border-[#5C8A82]/16 flex items-center justify-center overflow-hidden">
                  <svg
                    width="36"
                    height="52"
                    viewBox="0 0 120 180"
                    dangerouslySetInnerHTML={{
                      __html: svgInnerMap.get(item.id) || '',
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] sm:text-xs font-serif font-semibold text-[#1D3A37] truncate group-hover:text-[#356D65] transition-colors">
                    {item.name}
                  </div>
                  <div className="text-[9.5px] sm:text-[10px] italic font-editorial text-[#678F88] truncate mt-0.5">
                    {item.latinName}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <span className="text-[10px] text-[#4E7A6B] tabular-nums">
                      ¥{item.marketPriceYuan}/枝
                    </span>
                    {countInBox > 0 ? (
                      <div
                        className="inline-flex items-center rounded-full bg-[#E6F4F0] border border-[#5C8A82]/25"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => removeOneBotanical(item.id)}
                          aria-label={`减少${item.name}`}
                          className="w-4 h-4 flex items-center justify-center text-[#2D5F58] hover:bg-[#D2E9E3] rounded-l-full cursor-pointer"
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <span className="px-1 text-[10px] font-semibold text-[#1D3A37] tabular-nums">
                          {countInBox}
                        </span>
                        <button
                          type="button"
                          onClick={() => addBotanical(item.id)}
                          aria-label={`增加${item.name}`}
                          className="w-4 h-4 flex items-center justify-center text-[#2D5F58] hover:bg-[#D2E9E3] rounded-r-full cursor-pointer"
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-[#64948B] group-hover:text-[#2D5F58]" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
