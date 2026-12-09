import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Flower2,
  Leaf,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Trash2,
  Undo2,
  X,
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

type PlacementZone = 'auto' | 'left' | 'center' | 'right' | 'front' | 'back';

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
  onNotify?: (msg: string) => void;
}

/** 按品种轮询交错打散：彻底杜绝相同花材在排花时挤到一起 */
function interleaveBySpecies(list: FlowerStemPlacement[]): FlowerStemPlacement[] {
  const bySpecies = new Map<string, FlowerStemPlacement[]>();
  for (const st of list) {
    const arr = bySpecies.get(st.botanicalId);
    if (arr) arr.push(st);
    else bySpecies.set(st.botanicalId, [st]);
  }
  const queues = Array.from(bySpecies.values()).sort((a, b) => b.length - a.length);
  const out: FlowerStemPlacement[] = [];
  let hasMore = true;
  while (hasMore) {
    hasMore = false;
    for (const q of queues) {
      const next = q.shift();
      if (next) {
        out.push(next);
        if (q.length > 0) hasMore = true;
      }
    }
  }
  return out;
}

function describeStemPosition(st: FlowerStemPlacement): string {
  const hLabel =
    st.x <= -0.45 ? '极左' : st.x <= -0.14 ? '偏左' : st.x >= 0.45 ? '极右' : st.x >= 0.14 ? '偏右' : '居中';
  const lLabel = st.layer === 0 ? '后排' : st.layer === 1 ? '中排' : '前排';
  return `${hLabel}·${lLabel}`;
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
  onNotify,
}: BotanicalStageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'hero' | 'accent' | 'foliage'>('all');
  const [pickWithLeaves, setPickWithLeaves] = useState<boolean>(() => !pureBloomMode);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [previewStems, setPreviewStems] = useState<FlowerStemPlacement[]>(stems);
  const [undoStack, setUndoStack] = useState<FlowerStemPlacement[][]>([]);
  const [arrangeStyleIdx, setArrangeStyleIdx] = useState<number>(0);
  const [editingBotanicalId, setEditingBotanicalId] = useState<string | null>(null);
  const [editingStemUid, setEditingStemUid] = useState<string | null>(null);
  const [lastTouchedStemUid, setLastTouchedStemUid] = useState<string | null>(null);
  /** 刚点过的方位按钮：短暂点亮一下作为「已执行」反馈，随后自动熄灭 */
  const [flashZone, setFlashZone] = useState<PlacementZone | null>(null);
  /** 交替 a/b 两个动画类名，让连点同一按钮时浏览器也重播动画 */
  const [flashAlt, setFlashAlt] = useState<0 | 1>(0);
  const flashTimerRef = useRef<number | null>(null);
  const flashTokenRef = useRef<number>(0);
  const preview3DRef = useRef<FoldStage3DHandle | null>(null);
  const stemsRef = useRef<FlowerStemPlacement[]>(stems);
  const sliderUndoArmedRef = useRef<boolean>(false);
  stemsRef.current = stems;

  const pushUndoSnapshot = (snapshot: FlowerStemPlacement[]) => {
    setUndoStack((prev) => [...prev.slice(-19), snapshot.map((s) => ({ ...s }))]);
  };

  const commitStems = (next: FlowerStemPlacement[], recordUndo = true) => {
    if (recordUndo) {
      pushUndoSnapshot(stemsRef.current);
    }
    stemsRef.current = next;
    onChangeStems(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    stemsRef.current = prevSnapshot;
    onChangeStems(prevSnapshot);
    onNotify?.('已撤回上一步插花操作');
  };

  /**
   * 点方位按钮后闪一下。
   * 不用 requestAnimationFrame：页面切到后台/不可见时 rAF 不触发，会导致「旧定时器已清、新点亮永不执行」而永久卡在高亮。
   * 改为直接点亮 + token 保护定时器；连点同一按钮时交替 a/b 两个动画类名，强制浏览器重播动画。
   */
  const triggerZoneFlash = (zone: PlacementZone) => {
    const token = ++flashTokenRef.current;
    setFlashZone(zone);
    setFlashAlt((n) => (n === 0 ? 1 : 0));
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      if (flashTokenRef.current === token) {
        setFlashZone(null);
      }
      flashTimerRef.current = null;
    }, 620);
  };

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (pureBloomMode) {
      setPickWithLeaves(false);
    }
  }, [pureBloomMode]);

  // 连点 + / - 增减花枝时合并 35ms 内的连续变更，既跟手秒动又避免卡顿！
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewStems(stems);
    }, 35);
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

  /** 为新插花材挑选与同类花材距离最远、错落不打架的黄金落位（支持自选方位区） */
  const pickSmartPlacement = (
    botanicalId: string,
    current: FlowerStemPlacement[],
    zone: PlacementZone
  ): { x: number; y: number; layer: 0 | 1 | 2; angleDeg: number } => {
    const role = BOTANICAL_ANATOMY[botanicalId]?.floristRole ?? 'focal';
    const isCharm = botanicalId === 'wax_seal_charm' || botanicalId === 'velvet_bow_pick';
    const defaultLayer: 0 | 1 | 2 = isCharm
      ? 2
      : role === 'line'
      ? 0
      : role === 'focal'
      ? 2
      : 1;

    const span = role === 'line' ? 0.7 : role === 'filler' ? 0.58 : role === 'mass' ? 0.48 : 0.46;
    const baseY = role === 'line' ? 0.88 : role === 'filler' ? 0.74 : role === 'mass' ? 0.58 : 0.45;

    const xCandidates =
      zone === 'left'
        ? [-0.66, -0.48, -0.32, -0.22]
        : zone === 'right'
        ? [0.66, 0.48, 0.32, 0.22]
        : zone === 'center'
        ? [-0.14, 0, 0.14]
        : [-span, -span * 0.68, -span * 0.36, -0.1, 0.12, span * 0.38, span * 0.68, span];

    const layerCandidates: (0 | 1 | 2)[] =
      zone === 'front'
        ? [2]
        : zone === 'back'
        ? [0]
        : role === 'focal'
        ? [2, 1]
        : role === 'mass' || role === 'filler'
        ? [1, 0, 2]
        : [0, 1];

    const yOffsets =
      zone === 'front'
        ? [-0.06, 0.02, 0.08]
        : zone === 'back'
        ? [0.06, 0.14, 0.2]
        : [-0.07, 0.01, 0.09];

    const sameSpecies = current.filter((s) => s.botanicalId === botanicalId);

    let best = {
      x: 0,
      y: baseY,
      layer: defaultLayer,
      score: -Infinity,
    };

    for (const cx of xCandidates) {
      const domeArc = (1 - Math.min(1, (cx / 0.78) ** 2)) * 0.08;
      for (const clayer of layerCandidates) {
        const layerYShift = clayer === 0 ? 0.1 : clayer === 2 ? -0.04 : 0.02;
        for (const dy of yOffsets) {
          const cy = Math.max(0.34, Math.min(0.96, baseY + domeArc + layerYShift + dy));
          // 与同品种花材保持最大错位（水平差权重高，强制一左一右、一高一低）
          let sameMin = 2.4;
          for (const s of sameSpecies) {
            const d = Math.hypot((cx - s.x) * 1.45, (cy - s.y) * 1.15, (clayer - s.layer) * 0.32);
            if (d < sameMin) sameMin = d;
          }
          // 同时避开所有花材的拥挤点，自动填补花束空隙
          let allMin = 1.6;
          for (const s of current) {
            const d = Math.hypot((cx - s.x) * 1.1, (cy - s.y) * 1.0, (clayer - s.layer) * 0.4);
            if (d < allMin) allMin = d;
          }
          const layerBonus = clayer === defaultLayer ? 0.08 : 0;
          const score = sameMin * 3.4 + allMin * 1.2 + layerBonus - Math.abs(cx) * 0.04;
          if (score > best.score) {
            best = { x: cx, y: cy, layer: clayer, score };
          }
        }
      }
    }

    const x = Number(Math.max(-0.85, Math.min(0.85, best.x)).toFixed(2));
    const y = Number(Math.max(0.32, Math.min(0.98, best.y)).toFixed(2));
    return {
      x,
      y,
      layer: best.layer,
      angleDeg: Math.round(x * (role === 'line' ? 34 : 24)),
    };
  };

  // 按真实法式花艺师分层角色智能落位（新插花枝自动错开同类，支持自选方位与快速连点）
  const addBotanical = (botanicalId: string) => {
    const meta = BOTANICAL_MAP[botanicalId];
    if (!meta) return;
    const current = stemsRef.current;
    const placed = pickSmartPlacement(botanicalId, current, 'auto');

    const isPureFoliage = meta.category === 'foliage' && botanicalId !== 'golden_wheat';
    if (pureBloomMode && isPureFoliage) {
      onDisablePureBloom?.(`你添加了叶材《${meta.name}》，已自动切回「带叶原枝」模式以完整显示枝叶`);
    }

    const newStem: FlowerStemPlacement = {
      uid: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      botanicalId,
      x: placed.x,
      y: placed.y,
      layer: placed.layer,
      angleDeg: placed.angleDeg,
      scale: 1,
      flipX: placed.x > 0.1,
      withLeaves: isPureFoliage ? true : pickWithLeaves,
    };
    const next = [...current, newStem];
    commitStems(next, true);
    setLastTouchedStemUid(newStem.uid);
    if (editingBotanicalId === botanicalId) {
      setEditingStemUid(newStem.uid);
    }
  };

  /** 当前正在调位的那枝花：始终以「最近一次插花 / 最近一次点选」的那枝为准 */
  const resolveActiveStem = (): FlowerStemPlacement | null => {
    const uid = lastTouchedStemUid;
    return uid ? stemsRef.current.find((s) => s.uid === uid) || null : null;
  };

  /** 点击「自动错开 / 左侧 / 居中 / 右侧 / 前排 / 后排」：先有花，再挪花——把这枝花立刻移到所选方位 */
  const handleSelectPlacementZone = (zone: PlacementZone, zLabel: string) => {
    const targetStem = resolveActiveStem();

    if (!targetStem) {
      onNotify?.('先插一枝花（或在下方花名里点选一枝），再点方位按钮就能把它挪过去');
      return;
    }

    const name = BOTANICAL_MAP[targetStem.botanicalId]?.name || '这枝花';

    if (zone === 'auto') {
      // 自动错开：把这枝花的同类花全部重新打散排布（同类不足 2 枝时没有可错开的对象）
      const sameCount = stemsRef.current.filter(
        (s) => s.botanicalId === targetStem.botanicalId
      ).length;
      if (sameCount < 2) {
        onNotify?.(`《${name}》只有 1 枝，没有同类花可错开（再插一枝同款试试）`);
        return;
      }
      staggerSameSpecies(targetStem.botanicalId);
      triggerZoneFlash(zone);
      return;
    }

    const patch: Partial<Pick<FlowerStemPlacement, 'x' | 'y' | 'layer'>> =
      zone === 'left'
        ? { x: -0.68 }
        : zone === 'right'
        ? { x: 0.68 }
        : zone === 'center'
        ? { x: 0 }
        : zone === 'front'
        ? { layer: 2, y: Math.min(targetStem.y, 0.46) }
        : { layer: 0, y: Math.max(targetStem.y, 0.92) };
    updateStemPosition(targetStem.uid, patch, true);
    triggerZoneFlash(zone);
    onNotify?.(`已把《${name}》移到「${zLabel}」（不满意可点「撤回」）`);
  };

  const removeOneBotanical = (botanicalId: string) => {
    const current = stemsRef.current;
    for (let i = current.length - 1; i >= 0; i--) {
      if (current[i].botanicalId === botanicalId) {
        const removedUid = current[i].uid;
        const next = [...current.slice(0, i), ...current.slice(i + 1)];
        commitStems(next, true);
        if (editingStemUid === removedUid) {
          setEditingStemUid(null);
        }
        if (lastTouchedStemUid === removedUid) {
          setLastTouchedStemUid(next.length > 0 ? next[next.length - 1].uid : null);
        }
        return;
      }
    }
  };

  const removeStemByUid = (uid: string) => {
    const next = stemsRef.current.filter((s) => s.uid !== uid);
    commitStems(next, true);
    if (editingStemUid === uid) {
      setEditingStemUid(null);
    }
    if (lastTouchedStemUid === uid) {
      setLastTouchedStemUid(next.length > 0 ? next[next.length - 1].uid : null);
    }
  };

  const updateStemPosition = (
    uid: string,
    patch: Partial<Pick<FlowerStemPlacement, 'x' | 'y' | 'layer'>>,
    recordUndo = true
  ) => {
    const next = stemsRef.current.map((s) => {
      if (s.uid !== uid) return s;
      const role = BOTANICAL_ANATOMY[s.botanicalId]?.floristRole ?? 'focal';
      const nx = patch.x !== undefined ? Number(Math.max(-0.85, Math.min(0.85, patch.x)).toFixed(2)) : s.x;
      const ny = patch.y !== undefined ? Number(Math.max(0.32, Math.min(0.98, patch.y)).toFixed(2)) : s.y;
      const nlayer = patch.layer !== undefined ? patch.layer : s.layer;
      return {
        ...s,
        x: nx,
        y: ny,
        layer: nlayer,
        angleDeg: Math.round(nx * (role === 'line' ? 34 : 24)),
        flipX: nx > 0.1,
      };
    });
    commitStems(next, recordUndo);
  };

  /** 一键把同一品种的多枝花拉成左右高低对角错开 */
  const staggerSameSpecies = (botanicalId: string) => {
    const targets = stemsRef.current.filter((s) => s.botanicalId === botanicalId);
    if (targets.length < 2) return;
    const role = BOTANICAL_ANATOMY[botanicalId]?.floristRole ?? 'focal';
    const span = role === 'line' ? 0.66 : role === 'filler' ? 0.56 : 0.46;
    const baseY = role === 'line' ? 0.88 : role === 'filler' ? 0.74 : role === 'mass' ? 0.58 : 0.46;
    const patterns: Record<number, { x: number; y: number; layer: 0 | 1 | 2 }[]> = {
      2: [
        { x: -span * 0.78, y: baseY - 0.02, layer: role === 'focal' ? 2 : 1 },
        { x: span * 0.82, y: baseY + 0.1, layer: role === 'line' ? 0 : 1 },
      ],
      3: [
        { x: -span * 0.85, y: baseY + 0.04, layer: role === 'focal' ? 2 : 1 },
        { x: 0.06, y: baseY + 0.14, layer: role === 'line' ? 0 : 1 },
        { x: span * 0.85, y: baseY - 0.04, layer: role === 'line' ? 0 : 2 },
      ],
    };

    const assigned = new Map<string, { x: number; y: number; layer: 0 | 1 | 2 }>();
    targets.forEach((st, idx) => {
      const preset = patterns[targets.length]?.[idx];
      if (preset) {
        assigned.set(st.uid, preset);
      } else {
        const ratio = (idx / (targets.length - 1)) * 2 - 1;
        const x = ratio * span;
        const y = baseY + (idx % 2 === 0 ? 0.08 : -0.04) - Math.abs(ratio) * 0.06;
        const layer: 0 | 1 | 2 = role === 'line' ? 0 : idx % 2 === 0 ? 2 : 1;
        assigned.set(st.uid, { x, y, layer });
      }
    });

    const next = stemsRef.current.map((s) => {
      const p = assigned.get(s.uid);
      if (!p) return s;
      const nx = Number(Math.max(-0.82, Math.min(0.82, p.x)).toFixed(2));
      const ny = Number(Math.max(0.34, Math.min(0.96, p.y)).toFixed(2));
      return {
        ...s,
        x: nx,
        y: ny,
        layer: p.layer,
        angleDeg: Math.round(nx * (role === 'line' ? 34 : 24)),
        flipX: nx > 0.1,
      };
    });
    commitStems(next, true);
    const name = BOTANICAL_MAP[botanicalId]?.name || '该花材';
    onNotify?.(`已将 ${targets.length} 枝《${name}》错落拉开（不满意可点上方「撤回」）`);
  };

  const toggleSpeciesLeaves = (botanicalId: string, currentlyVisibleLeaves: boolean) => {
    const nextLeaf = !currentlyVisibleLeaves;
    if (nextLeaf && pureBloomMode) {
      const name = BOTANICAL_MAP[botanicalId]?.name || '该花材';
      onDisablePureBloom?.(`已为《${name}》开启枝叶，自动切回「带叶原枝」模式`);
    }
    commitStems(
      stemsRef.current.map((s) => (s.botanicalId === botanicalId ? { ...s, withLeaves: nextLeaf } : s)),
      true
    );
  };

  // 全新三套巴黎花艺构图（莫奈圆穹 / 左高右低花园 / 浪漫扇面）+ 同品种强制交错错位 + 随时一键撤回！
  const autoFanBalance = () => {
    if (stemsRef.current.length === 0) return;
    const styleDefs = [
      { name: '莫奈圆穹满束', tiltBias: 0.0, archLift: 0.14, focalSpan: 0.52, midSpan: 0.62, lineSpan: 0.7 },
      { name: '法式不对称花园', tiltBias: -0.14, archLift: 0.12, focalSpan: 0.56, midSpan: 0.66, lineSpan: 0.74 },
      { name: '巴黎舒展扇面', tiltBias: 0.12, archLift: 0.09, focalSpan: 0.62, midSpan: 0.7, lineSpan: 0.76 },
    ];
    const style = styleDefs[arrangeStyleIdx % styleDefs.length];
    setArrangeStyleIdx((n) => (n + 1) % styleDefs.length);

    const roleGroups: Record<'line' | 'filler' | 'mass' | 'focal', FlowerStemPlacement[]> = {
      line: [],
      filler: [],
      mass: [],
      focal: [],
    };
    for (const st of stemsRef.current) {
      const role = BOTANICAL_ANATOMY[st.botanicalId]?.floristRole ?? 'focal';
      roleGroups[role].push(st);
    }

    const arranged: FlowerStemPlacement[] = [];
    const placeArcRing = (
      rawList: FlowerStemPlacement[],
      opts: {
        layers: (0 | 1 | 2)[];
        span: number;
        baseY: number;
        maxAngle: number;
        phaseShift: number;
      }
    ) => {
      const list = interleaveBySpecies(rawList);
      const n = list.length;
      if (n === 0) return;
      list.forEach((st, idx) => {
        const ratio =
          n === 1
            ? opts.phaseShift
            : ((idx + 0.5) / n) * 2 - 1;
        // 柔和微倾的非对称呼吸偏移，打破死板的对称兵阵
        const rawX = ratio * opts.span + opts.phaseShift * 0.14 + (idx % 2 === 0 ? -0.03 : 0.03);
        const x = Math.max(-0.82, Math.min(0.82, rawX));
        // 真实穹顶弧线：中央隆起、两侧优雅垂落，再叠加高低错落波浪
        const domeLift = (1 - Math.min(1, ratio * ratio)) * style.archLift;
        const asymSlope = style.tiltBias * -ratio * 0.18;
        const staggerY = (idx % 2 === 0 ? 0.045 : -0.045);
        const y = Math.max(0.36, Math.min(0.96, opts.baseY + domeLift + asymSlope + staggerY));
        const layer = opts.layers[idx % opts.layers.length];
        const scale = Number((1.0 + (1 - Math.abs(ratio)) * 0.08 + (idx % 2 === 0 ? 0.02 : -0.02)).toFixed(2));
        arranged.push({
          ...st,
          layer,
          x: Number(x.toFixed(2)),
          y: Number(y.toFixed(2)),
          angleDeg: Math.round(x * opts.maxAngle),
          flipX: x > 0.08,
          scale,
        });
      });
    };

    placeArcRing(roleGroups.line, {
      layers: [0],
      span: style.lineSpan,
      baseY: 0.82,
      maxAngle: 34,
      phaseShift: -0.1 + style.tiltBias,
    });
    placeArcRing([...roleGroups.mass, ...roleGroups.filler], {
      layers: [1, 0, 1],
      span: style.midSpan,
      baseY: 0.62,
      maxAngle: 26,
      phaseShift: 0.08 - style.tiltBias * 0.6,
    });
    placeArcRing(roleGroups.focal, {
      layers: [2, 1, 2],
      span: style.focalSpan,
      baseY: 0.42,
      maxAngle: 22,
      phaseShift: -0.06 + style.tiltBias * 0.5,
    });

    commitStems(arranged, true);
    onNotify?.(`已按「${style.name}」交错重排（再点可换构图，不满意点「撤回」）`);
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
                title="智能交错排花（每次点击轮换 3 种法式花束构图，不满意可随时点右侧撤回）"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#356D65] hover:bg-[#27554E] disabled:opacity-40 text-white text-[11px] font-serif cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                法式匀花
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title={
                  undoStack.length > 0
                    ? `撤回上一步插花/匀花操作（可连续撤回 ${undoStack.length} 步）`
                    : '暂无可撤回的操作'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF2E4] hover:bg-[#F2E3C6] disabled:opacity-35 text-[#835E24] border border-[#C9A45A]/40 text-[11px] font-serif cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                <span>撤回{undoStack.length > 1 ? `(${undoStack.length})` : ''}</span>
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
                onClick={() => {
                  commitStems([], true);
                  setEditingBotanicalId(null);
                  setEditingStemUid(null);
                  setLastTouchedStemUid(null);
                }}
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

          {/* 当前花束按品种清点与单枝精准调位条（零拖拽卡顿！） */}
          <div className="mt-3 pt-2.5 border-t border-[#5C8A82]/16">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-serif font-semibold text-[#1D3A37]">
                当前已插花材（{groupedStems.length} 种 · 共 {stems.length} 枝）
              </span>
              <span className="text-[10px] text-[#5F8881]">
                轻点花名可单独调整每枝左右/高低/前后位置
              </span>
            </div>

            {groupedStems.length === 0 ? (
              <p className="text-[11px] text-[#6B918B] py-2">
                尚未插入花材，在右侧花材图鉴中轻点任意花枝即可开始配花。
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5 max-h-[126px] overflow-y-auto pr-0.5">
                  {groupedStems.map((g) => {
                    const visibleHasLeaves = g.leafCount > 0 && !pureBloomMode;
                    const isEditingThis = editingBotanicalId === g.botanicalId;
                    return (
                      <div
                        key={g.botanicalId}
                        className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full border text-[11px] text-[#1D3A37] transition-colors ${
                          isEditingThis
                            ? 'bg-[#E3F3EE] border-[#356D65] shadow-2xs'
                            : 'bg-white/92 border-[#5C8A82]/24'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingThis) {
                              setEditingBotanicalId(null);
                              setEditingStemUid(null);
                            } else {
                              setEditingBotanicalId(g.botanicalId);
                              const first = stems.find((s) => s.botanicalId === g.botanicalId);
                              setEditingStemUid(first?.uid || null);
                              if (first) setLastTouchedStemUid(first.uid);
                            }
                          }}
                          title={`调整《${g.meta.name}》在花盒中的位置`}
                          className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#285B54]"
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: g.meta.primaryHex }}
                          />
                          <span className="font-serif font-medium whitespace-nowrap">
                            {g.meta.name}
                          </span>
                          <MapPin
                            className={`w-3 h-3 shrink-0 ${
                              isEditingThis ? 'text-[#285B54]' : 'text-[#6A948D]'
                            }`}
                          />
                        </button>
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

                {/* 单枝花位精准微调面板（轻点任意花名展开，支持逐枝调左右/高低/前后层与一键错开同类） */}
                {(() => {
                  if (!editingBotanicalId) return null;
                  const sameStems = stems.filter((s) => s.botanicalId === editingBotanicalId);
                  if (sameStems.length === 0) return null;
                  const activeStem =
                    sameStems.find((s) => s.uid === editingStemUid) || sameStems[0];
                  const meta = BOTANICAL_MAP[editingBotanicalId];
                  return (
                    <div className="mt-2.5 rounded-xl bg-[#F4FAF8] border border-[#4E847B]/30 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-serif font-semibold text-[#1D3A37]">
                          <MapPin className="w-3.5 h-3.5 text-[#356D65]" />
                          <span>调整《{meta?.name}》花位</span>
                          <span className="text-[10.5px] font-normal text-[#567E77]">
                            （{describeStemPosition(activeStem)}）
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {sameStems.length >= 2 && (
                            <button
                              type="button"
                              onClick={() => staggerSameSpecies(editingBotanicalId)}
                              className="px-2 py-0.5 rounded-full bg-[#356D65] hover:bg-[#27554E] text-white text-[10px] font-serif cursor-pointer"
                            >
                              一键错开这 {sameStems.length} 枝
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeStemByUid(activeStem.uid)}
                            className="px-2 py-0.5 rounded-full bg-white hover:bg-[#F5E6EA] text-[#8F4D5E] border border-[#C99BA7]/40 text-[10px] font-serif cursor-pointer"
                          >
                            删此枝
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBotanicalId(null);
                              setEditingStemUid(null);
                            }}
                            aria-label="收起调位面板"
                            className="w-5 h-5 rounded-full hover:bg-[#E2F1EC] text-[#48756E] flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {sameStems.length > 1 && (
                        <div className="flex flex-wrap gap-1">
                          {sameStems.map((st, idx) => (
                            <button
                              key={st.uid}
                              type="button"
                              onClick={() => {
                                setEditingStemUid(st.uid);
                                setLastTouchedStemUid(st.uid);
                              }}
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-serif border cursor-pointer transition-colors ${
                                activeStem.uid === st.uid
                                  ? 'bg-[#356D65] text-white border-[#356D65]'
                                  : 'bg-white text-[#35635C] border-[#5C8A82]/25 hover:bg-[#E7F4F0]'
                              }`}
                            >
                              第 {idx + 1} 枝 · {describeStemPosition(st)}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[#466E68]">
                            <span>左右方位</span>
                            <div className="flex gap-1">
                              {(
                                [
                                  [-0.64, '左'],
                                  [-0.32, '偏左'],
                                  [0, '中'],
                                  [0.32, '偏右'],
                                  [0.64, '右'],
                                ] as const
                              ).map(([val, lbl]) => (
                                <button
                                  key={lbl}
                                  type="button"
                                  onClick={() => updateStemPosition(activeStem.uid, { x: val }, true)}
                                  className={`px-1.5 py-0.5 rounded-full text-[10px] cursor-pointer ${
                                    Math.abs(activeStem.x - val) < 0.14
                                      ? 'bg-[#356D65] text-white'
                                      : 'bg-white text-[#3B6660] border border-[#5C8A82]/20'
                                  }`}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="range"
                            min={-82}
                            max={82}
                            value={Math.round(activeStem.x * 100)}
                            onPointerDown={() => {
                              sliderUndoArmedRef.current = true;
                            }}
                            onChange={(e) => {
                              const shouldRecord = sliderUndoArmedRef.current;
                              sliderUndoArmedRef.current = false;
                              updateStemPosition(
                                activeStem.uid,
                                { x: Number(e.target.value) / 100 },
                                shouldRecord
                              );
                            }}
                            className="w-full monet-slider"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[#466E68]">
                            <span>高低与前后排</span>
                            <div className="flex gap-1">
                              {(
                                [
                                  [0, '后排'],
                                  [1, '中排'],
                                  [2, '前排'],
                                ] as const
                              ).map(([lv, lbl]) => (
                                <button
                                  key={lv}
                                  type="button"
                                  onClick={() => updateStemPosition(activeStem.uid, { layer: lv }, true)}
                                  className={`px-1.5 py-0.5 rounded-full text-[10px] cursor-pointer ${
                                    activeStem.layer === lv
                                      ? 'bg-[#356D65] text-white'
                                      : 'bg-white text-[#3B6660] border border-[#5C8A82]/20'
                                  }`}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="range"
                            min={34}
                            max={96}
                            value={Math.round(activeStem.y * 100)}
                            onPointerDown={() => {
                              sliderUndoArmedRef.current = true;
                            }}
                            onChange={(e) => {
                              const shouldRecord = sliderUndoArmedRef.current;
                              sliderUndoArmedRef.current = false;
                              updateStemPosition(
                                activeStem.uid,
                                { y: Number(e.target.value) / 100 },
                                shouldRecord
                              );
                            }}
                            className="w-full monet-slider"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </>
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

        {/* 方位调整条：先插花（或点选花名），再点按钮把这枝花挪过去——不再预设新花落位 */}
        {(() => {
          const activeTargetStem = lastTouchedStemUid
            ? stems.find((s) => s.uid === lastTouchedStemUid) || null
            : null;
          const activeTargetName = activeTargetStem
            ? BOTANICAL_MAP[activeTargetStem.botanicalId]?.name
            : null;
          return (
            <div className="mb-3 px-2.5 py-2 rounded-xl bg-[#F2F9F6] border border-[#5C8A82]/22 space-y-1.5 text-[10.5px]">
              <style>{`
@keyframes pfZoneFlash {
  0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(53, 109, 101, 0.55); }
  30% { transform: scale(1.09); box-shadow: 0 0 0 6px rgba(53, 109, 101, 0); }
  100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(53, 109, 101, 0); }
}
.pf-zone-flash-a { animation: pfZoneFlash 620ms cubic-bezier(0.22, 1, 0.36, 1); }
.pf-zone-flash-b { animation: pfZoneFlash 620ms cubic-bezier(0.22, 1, 0.36, 1); }
/* 闪烁期间接管 transform，避免与全局 button:active 的 scale(0.97) 抢同一属性造成抖动 */
.pf-zone-flash-a:active, .pf-zone-flash-b:active { transform: none; }
@media (prefers-reduced-motion: reduce) {
  .pf-zone-flash-a, .pf-zone-flash-b { animation: none; }
}
`}</style>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 font-serif font-semibold text-[#2A5851]">
                  <MapPin className="w-3 h-3 text-[#356D65] shrink-0" />
                  {activeTargetName
                    ? `挪动《${activeTargetName}》这一枝`
                    : '先插一枝花，再点按钮挪动它'}
                </span>
              </div>
              {/* 手机上把按钮加高、间距拉开到手指按得准（≥34px 高），桌面保持原有紧凑尺寸 */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-1">
                {(
                  [
                    ['auto', '自动错开'],
                    ['left', '左侧'],
                    ['center', '居中'],
                    ['right', '右侧'],
                    ['front', '前排'],
                    ['back', '后排'],
                  ] as const
                ).map(([zKey, zLabel]) => {
                  // 这排按钮是「动作」而非「状态」：不做常驻高亮，只在点下的瞬间闪一下作为已执行反馈
                  const isFlashing = flashZone === zKey;
                  return (
                    <button
                      key={zKey}
                      type="button"
                      onClick={() => handleSelectPlacementZone(zKey, zLabel)}
                      className={`px-2 sm:px-2.5 py-2 sm:py-0.5 rounded-full font-serif transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        isFlashing
                          ? `bg-[#356D65] text-white font-medium border border-[#356D65] ${
                              flashAlt === 0 ? 'pf-zone-flash-a' : 'pf-zone-flash-b'
                            }`
                          : 'bg-white text-[#3B6660] border border-[#5C8A82]/22 hover:bg-[#E4F3EE]'
                      }`}
                    >
                      {zLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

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
