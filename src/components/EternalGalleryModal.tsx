import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Leaf,
  Lock,
  MessageCircle,
  Pause,
  Play,
  RotateCw,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  AtmosphereMode,
  BoxConfig,
  FlowerStemPlacement,
  GalleryExhibit,
  GalleryStats,
  SavedDesignSummary,
} from '../types';
import {
  fetchGallery,
  postGalleryComment,
  publishToGallery,
  toggleGalleryLike,
} from '../lib/api';
import { ATELIER_PRESETS, PALETTE_MAP, RIBBON_MAP, STRUCTURE_MAP } from '../engine/botanicals';
import { FoldStage3D, type FoldStage3DHandle } from './FoldStage3D';
import { RococoProp } from './RococoOrnaments';

interface EternalGalleryModalProps {
  open: boolean;
  initialTab?: 'public' | 'cabinet';
  userId: string;
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  atmosphere: AtmosphereMode;
  pureBloomMode: boolean;
  isCurrentUnlocked: boolean;
  quotaBalance: number;
  savedDesigns: SavedDesignSummary[];
  capture3D: () => string | null;
  onLoadExhibitToStage: (exhibit: GalleryExhibit) => void;
  onLoadSavedDesign: (design: SavedDesignSummary) => void;
  onArchiveCurrent: () => Promise<void> | void;
  onRequestSeal: () => void;
  onOpenOrdersDrawer: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

/** 将 WebGL 截图压缩成轻盈清晰的 JPEG 展品封面（约 25-45 KB） */
async function compressSnapshotToJpeg(dataUrl: string | null): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return '';
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const targetW = 460;
        const targetH = Math.round((img.height / Math.max(1, img.width)) * targetW);
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = Math.max(260, Math.min(540, targetH));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.fillStyle = '#E8F3EF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

function GlassClochePreview({
  exhibit,
}: {
  exhibit: GalleryExhibit;
}) {
  const isXmas = exhibit.atmosphere === 'christmas';
  const isDusk = exhibit.atmosphere === 'dusk';
  const bgStyle = isXmas
    ? 'radial-gradient(circle at 50% 38%, rgba(255,244,224,0.92) 0%, rgba(164,54,76,0.22) 64%, rgba(92,24,42,0.34) 100%)'
    : isDusk
    ? 'radial-gradient(circle at 50% 38%, rgba(226,238,252,0.88) 0%, rgba(72,102,146,0.26) 65%, rgba(28,46,72,0.38) 100%)'
    : 'radial-gradient(circle at 50% 38%, rgba(255,253,246,0.94) 0%, rgba(176,214,204,0.32) 64%, rgba(114,162,152,0.28) 100%)';

  return (
    <div
      className="relative h-44 sm:h-48 rounded-t-xl overflow-hidden flex items-center justify-center border-b border-[#5E8E85]/18"
      style={{ background: bgStyle }}
    >
      {exhibit.thumbnailDataUrl ? (
        <img
          src={exhibit.thumbnailDataUrl}
          alt={exhibit.title}
          className={
            exhibit.thumbnailDataUrl.endsWith('.webp')
              ? 'w-full h-full object-contain p-1.5 drop-shadow-[0_10px_14px_rgba(24,56,52,0.18)]'
              : 'w-full h-full object-cover'
          }
        />
      ) : (
        /* 预置馆藏：法式拱形玻璃展罩 + 配色与花器徽记 */
        <div className="relative flex flex-col items-center justify-center">
          <div className="w-28 h-32 rounded-t-[999px] rounded-b-xl border border-white/85 bg-white/40 backdrop-blur-[2px] shadow-[inset_0_2px_18px_rgba(255,255,255,0.75)] flex flex-col items-center justify-end pb-3 relative overflow-hidden">
            {/* 玻璃高光弧 */}
            <div className="absolute top-3 left-3 w-3 h-16 rounded-full bg-white/55 blur-[2px] -rotate-12" />
            {/* 迷你抽象花冠色点 */}
            <div className="relative flex items-center justify-center mb-1.5">
              <span
                className="w-8 h-8 rounded-full shadow-xs border border-white/70 -mr-2"
                style={{ backgroundColor: exhibit.accentHex }}
              />
              <span
                className="w-9 h-9 rounded-full shadow-xs border border-white/80 z-10 -mt-2"
                style={{ backgroundColor: isXmas ? '#B83344' : '#F3C7D1' }}
              />
              <span
                className="w-7 h-7 rounded-full shadow-xs border border-white/70 -ml-2"
                style={{ backgroundColor: isXmas ? '#3E6B53' : '#8EB5D6' }}
              />
            </div>
            {/* 迷你花匣机身 */}
            <div
              className="w-16 h-11 rounded-md border border-white/60 shadow-sm relative flex items-center justify-center"
              style={{ backgroundColor: exhibit.paperHex }}
            >
              <span className="w-6 h-3 rounded-full bg-[#FAF8F2]/90 border border-[#C9A45A]/50" />
            </div>
          </div>
          <div className="w-32 h-2 rounded-full bg-[#3A5A54]/22 blur-[1px] -mt-0.5" />
        </div>
      )}

      {/* 左上角独立馆藏编号 */}
      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#1E3D3A]/78 text-[#F6FBF9] text-[10px] font-editorial tracking-wider backdrop-blur-xs">
        NO.{exhibit.collectorNo}
      </span>

      {/* 右上角：烫金封存徽章 + 减碳标记 */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
        {exhibit.sealed && (
          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FBF4E2]/94 border border-[#C9A45A]/65 text-[#876224] text-[10px] font-serif shadow-2xs">
            <Award className="w-2.5 h-2.5" />
            <span>已封存</span>
          </span>
        )}
        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#E9F5F0]/92 border border-[#5D8E83]/35 text-[#2C5E56] text-[10px] font-serif tabular-nums">
          <Leaf className="w-2.5 h-2.5" />
          <span>-{exhibit.carbonSavedKg}kg CO₂</span>
        </span>
      </div>
    </div>
  );
}

export function EternalGalleryModal({
  open,
  initialTab = 'public',
  userId,
  box,
  stems,
  atmosphere,
  pureBloomMode,
  isCurrentUnlocked,
  quotaBalance,
  savedDesigns,
  capture3D,
  onLoadExhibitToStage,
  onLoadSavedDesign,
  onArchiveCurrent,
  onRequestSeal,
  onOpenOrdersDrawer,
  onNotify,
  onClose,
}: EternalGalleryModalProps) {
  const [tab, setTab] = useState<'public' | 'cabinet'>(initialTab);
  const [exhibits, setExhibits] = useState<GalleryExhibit[]>([]);
  const [stats, setStats] = useState<GalleryStats>({
    totalExhibits: 4,
    totalLikes: 79,
    totalComments: 4,
    totalCarbonSavedKg: 13.8,
  });
  const [loading, setLoading] = useState(false);

  // 发布参展表单
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishAuthor, setPublishAuthor] = useState('');
  const [publishCaption, setPublishCaption] = useState('');
  const [publishing, setPublishing] = useState(false);

  // 留言折叠与输入
  const [openCommentId, setOpenCommentId] = useState<string | null>(null);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentSending, setCommentSending] = useState(false);

  // 360° 玻璃旋转展台状态（私人展柜默认常驻；公共花廊点击展品「360° 赏鉴」即可点亮）
  const [activeCabinetId, setActiveCabinetId] = useState<string | null>(null);
  const [pedestalSpinning, setPedestalSpinning] = useState(true);
  const [inspectPublicExhibit, setInspectPublicExhibit] = useState<GalleryExhibit | null>(null);
  const pedestalStageRef = useRef<FoldStage3DHandle | null>(null);
  const pedestalTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setInspectPublicExhibit(null);
      return;
    }
    setTab(initialTab);
    setPedestalSpinning(true);
    setLoading(true);
    fetchGallery(userId)
      .then((res) => {
        setExhibits(res.exhibits);
        setStats(res.stats);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open, initialTab, userId]);

  useEffect(() => {
    if (savedDesigns.length === 0) {
      setActiveCabinetId(null);
      return;
    }
    if (!activeCabinetId || !savedDesigns.some((d) => d.id === activeCabinetId)) {
      setActiveCabinetId(savedDesigns[0].id);
    }
  }, [savedDesigns, activeCabinetId]);

  // 解析私人展柜当前放置在旋转台上的作品（若尚未入柜，则先用当前展台花匣做预览席位）
  const activeCabinetIndex = useMemo(() => {
    if (savedDesigns.length === 0) return -1;
    const idx = savedDesigns.findIndex((d) => d.id === activeCabinetId);
    return idx >= 0 ? idx : 0;
  }, [savedDesigns, activeCabinetId]);

  const activeCabinetDesign =
    activeCabinetIndex >= 0 ? savedDesigns[activeCabinetIndex] : null;

  const cabinetStageData = useMemo(() => {
    if (activeCabinetDesign?.snapshot?.box && activeCabinetDesign.snapshot.stems?.length) {
      return {
        box: activeCabinetDesign.snapshot.box,
        stems: activeCabinetDesign.snapshot.stems,
        pureBloomMode: Boolean(activeCabinetDesign.snapshot.pureBloomMode),
        atmosphere: (activeCabinetDesign.snapshot.atmosphere || atmosphere) as AtmosphereMode,
        title: activeCabinetDesign.title,
        structureName: activeCabinetDesign.structureName,
        stemCount: activeCabinetDesign.stemCount,
        unlocked: activeCabinetDesign.unlocked,
        isPreviewOnly: false,
      };
    }
    const struct = STRUCTURE_MAP[box.structure];
    return {
      box,
      stems,
      pureBloomMode,
      atmosphere,
      title: box.boxTitle || struct?.name || '莫奈纸花匣',
      structureName: struct?.name || '法式花匣',
      stemCount: stems.length,
      unlocked: isCurrentUnlocked,
      isPreviewOnly: savedDesigns.length === 0,
    };
  }, [
    activeCabinetDesign,
    atmosphere,
    box,
    isCurrentUnlocked,
    pureBloomMode,
    savedDesigns.length,
    stems,
  ]);

  // 解析公共花廊展品的 3D 模型快照（支持社区投稿快照 + 馆藏样匣 presetId）
  const publicInspectData = useMemo(() => {
    if (!inspectPublicExhibit) return null;
    if (inspectPublicExhibit.snapshot?.box && inspectPublicExhibit.snapshot.stems?.length) {
      return {
        box: inspectPublicExhibit.snapshot.box,
        stems: inspectPublicExhibit.snapshot.stems,
        pureBloomMode: Boolean(inspectPublicExhibit.snapshot.pureBloomMode),
        atmosphere: inspectPublicExhibit.atmosphere || 'morning',
      };
    }
    const preset =
      ATELIER_PRESETS.find((p) => p.id === inspectPublicExhibit.presetId) || ATELIER_PRESETS[0];
    const structMeta = STRUCTURE_MAP[inspectPublicExhibit.structure];
    return {
      box: {
        ...preset.box,
        structure: inspectPublicExhibit.structure,
        widthMm: structMeta?.defaultDims.widthMm ?? preset.box.widthMm,
        depthMm: structMeta?.defaultDims.depthMm ?? preset.box.depthMm,
        heightMm: structMeta?.defaultDims.heightMm ?? preset.box.heightMm,
        boxTitle: inspectPublicExhibit.title.split('·')[0]?.trim() || preset.box.boxTitle,
      },
      stems: preset.stems,
      pureBloomMode: preset.id === 'pure_monet_blooms',
      atmosphere: inspectPublicExhibit.atmosphere || 'morning',
    };
  }, [inspectPublicExhibit]);

  const stepCabinetExhibit = (delta: number) => {
    if (savedDesigns.length <= 1) return;
    const nextIdx = (activeCabinetIndex + delta + savedDesigns.length) % savedDesigns.length;
    setActiveCabinetId(savedDesigns[nextIdx].id);
  };

  const handleLike = async (exhibitId: string) => {
    try {
      const res = await toggleGalleryLike(exhibitId, userId);
      setExhibits((prev) =>
        prev.map((item) =>
          item.id === exhibitId
            ? { ...item, likes: res.likes, likedByMe: res.likedByMe }
            : item
        )
      );
      setStats(res.stats);
    } catch {
      onNotify('点赞稍后再试');
    }
  };

  const handleSendComment = async (exhibitId: string) => {
    if (!commentText.trim() || commentSending) return;
    setCommentSending(true);
    try {
      const res = await postGalleryComment(
        exhibitId,
        commentAuthor.trim() || '逛展访客',
        commentText.trim()
      );
      setExhibits((prev) =>
        prev.map((item) =>
          item.id === exhibitId ? { ...item, comments: res.comments } : item
        )
      );
      setStats(res.stats);
      setCommentText('');
      onNotify('你的祝福留言已留在展品铭牌下方');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '留言发送失败');
    } finally {
      setCommentSending(false);
    }
  };

  const handlePublishCurrent = async () => {
    if (publishing) return;
    setPublishing(true);
    try {
      const rawSnap = capture3D();
      const thumb = await compressSnapshotToJpeg(rawSnap);
      const pal = PALETTE_MAP[box.paperPalette];
      const rib = RIBBON_MAP[box.ribbonColor];
      const struct = STRUCTURE_MAP[box.structure];
      const res = await publishToGallery({
        userId,
        title: box.boxTitle || `${struct?.name || '纸花匣'} · 定制花礼`,
        authorName: publishAuthor.trim() || box.sender || '莫奈花艺访客',
        caption:
          publishCaption.trim() ||
          box.dedication ||
          '永不凋谢的一匣零碳花信，献给珍贵的人。',
        structure: box.structure,
        structureName: struct?.name || '法式花匣',
        atmosphere,
        paperHex: pal?.outerHex || '#7EA99F',
        accentHex: rib?.hex || '#D994A3',
        stemCount: stems.length,
        sealed: isCurrentUnlocked,
        snapshot: {
          box: { ...box },
          stems: stems.map((s) => ({ ...s })),
          pureBloomMode,
        },
        thumbnailDataUrl: thumb,
      });
      setExhibits((prev) => [res.exhibit, ...prev]);
      setStats(res.stats);
      setPublishOpen(false);
      setPublishCaption('');
      setTab('public');
      onNotify(`已成功展出至莫奈公共花廊！馆藏编号 NO.${res.exhibit.collectorNo}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '展出失败，请稍后重试');
    } finally {
      setPublishing(false);
    }
  };

  const myCarbonSaved = Number(
    savedDesigns
      .reduce((sum, d) => sum + (2.2 + Math.max(1, d.stemCount) * 0.09), 0)
      .toFixed(1)
  );
  const mySealedCount = savedDesigns.filter((d) => d.unlocked).length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[82] flex items-center justify-center p-2.5 sm:p-6 bg-[#173331]/62 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl max-h-[90dvh] scrapbook-canvas-board rounded-2xl p-2 sm:p-3 overflow-visible my-auto flex flex-col"
          >
            <RococoProp
              name="butterfly"
              soft
              className="hidden sm:block absolute -top-5 right-14 w-14 z-30 rotate-12"
            />

            <div className="monet-cotton-slip rounded-xl overflow-hidden flex flex-col max-h-[calc(90dvh-20px)]">
              <div className="lace-border-top shrink-0" />

              {/* 顶部展馆刊头 + 零碳环保实时计数 */}
              <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-[#5E8E85]/20 bg-[#F2FAF7]/78 flex flex-col gap-2.5 shrink-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <h2 className="font-serif text-lg sm:text-xl font-bold text-[#1D3A37]">
                        永恒花房 · 展柜与花廊
                      </h2>
                      <span className="font-script text-2xl sm:text-3xl text-[#447C73] leading-none">
                        Galerie Éternelle
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-[#436E67] mt-0.5">
                      真花 7 天凋谢，而你亲手插制的纸花匣永不枯萎——收藏进玻璃展柜，或公开展出收获点赞与祝福
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="关闭永恒花房"
                    className="w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-[#5E8E85]/35 text-[#1D3A37] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 环保减碳 + 展馆数据条 + 双页签切换 */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center p-0.5 rounded-full bg-white/88 border border-[#5E8E85]/28 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setTab('public')}
                      className={`px-3 py-1 rounded-full text-xs font-serif transition-all cursor-pointer ${
                        tab === 'public'
                          ? 'bg-[#356D65] text-white font-medium shadow-2xs'
                          : 'text-[#3A655E] hover:bg-[#EAF4F0]'
                      }`}
                    >
                      莫奈公共花廊 ({stats.totalExhibits})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('cabinet')}
                      className={`px-3 py-1 rounded-full text-xs font-serif transition-all cursor-pointer ${
                        tab === 'cabinet'
                          ? 'bg-[#356D65] text-white font-medium shadow-2xs'
                          : 'text-[#3A655E] hover:bg-[#EAF4F0]'
                      }`}
                    >
                      我的私人展柜 ({savedDesigns.length})
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-serif text-[#36645D]">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F5EF] border border-[#619288]/28 tabular-nums">
                      <Leaf className="w-3 h-3 text-[#3E7E6C]" />
                      <span>全馆累计零碳减排约 {stats.totalCarbonSavedKg} kg CO₂</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenOrdersDrawer();
                      }}
                      className="underline underline-offset-2 text-[#45766E] hover:text-[#1D3A37] cursor-pointer"
                    >
                      订单与售后记录
                    </button>
                  </div>
                </div>
              </div>

              {/* 主内容滚动区 */}
              <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-4">
                {tab === 'public' ? (
                  <>
                    {/* 顶部行动横幅：一键将当前 3D 花匣参展 */}
                    <div className="rounded-xl border border-[#5E8E85]/28 bg-gradient-to-r from-[#F4FAF7] via-[#FAF8F1] to-[#F7F1F3] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs sm:text-sm font-serif font-semibold text-[#1D3A37] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#B48A3E]" />
                          <span>把你台面上这匣《{box.boxTitle || '纸花匣'}》公开展出？</span>
                        </div>
                        <p className="text-[11px] text-[#4C756E]">
                          自动拍摄高清 3D 实景、颁发独立馆藏编号与零碳减排牌；已封存作品更自带金色火漆馆藏徽章。
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPublishOpen((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#356D65] hover:bg-[#295750] text-white text-xs font-serif cursor-pointer shadow-xs"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{publishOpen ? '收起参展卡' : '一键展出此匣'}</span>
                        </button>
                      </div>
                    </div>

                    {/* 展开的轻量化参展登记卡 */}
                    <AnimatePresence>
                      {publishOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="rounded-xl border border-[#B69B66]/45 bg-[#FCF9F1] p-3.5 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <input
                                type="text"
                                value={publishAuthor}
                                onChange={(e) => setPublishAuthor(e.target.value)}
                                placeholder="策展人署名前缀（如：林晓）"
                                maxLength={24}
                                className="px-3 py-1.5 rounded-lg bg-white border border-[#5E8E85]/30 text-xs text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
                              />
                              <input
                                type="text"
                                value={publishCaption}
                                onChange={(e) => setPublishCaption(e.target.value)}
                                placeholder="写一句花语或送礼故事（选填）"
                                maxLength={120}
                                className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-white border border-[#5E8E85]/30 text-xs text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] text-[#5B7D76]">
                                当前状态：
                                {isCurrentUnlocked
                                  ? '✅ 已封存藏品（参展将附带烫金馆藏徽章）'
                                  : '草稿试展中（封存仅 ¥0.99 即可点亮烫金馆藏徽章并带走明信片与刀版）'}
                              </span>
                              <button
                                type="button"
                                disabled={publishing}
                                onClick={handlePublishCurrent}
                                className="px-4 py-1.5 rounded-full bg-[#8D2E46] hover:bg-[#742337] disabled:opacity-60 text-white text-xs font-serif cursor-pointer"
                              >
                                {publishing ? '正在拍摄展品并布展…' : '确认布展至花廊'}
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* 公共花廊 · 点击任意展品「360° 赏鉴」即刻升起旋转玻璃展台 */}
                    <AnimatePresence>
                      {inspectPublicExhibit && publicInspectData && (
                        <motion.div
                          ref={pedestalTopRef}
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          className="rounded-2xl overflow-hidden border border-[#C9A45A]/45 shadow-md bg-gradient-to-b from-[#173532] via-[#1E4440] to-[#132927]"
                        >
                          <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-white/10">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C9A45A]/22 border border-[#E5C982]/45 text-[#F6E4B4] text-[10px] font-serif shrink-0">
                                <RotateCw className={`w-3 h-3 ${pedestalSpinning ? 'animate-spin' : ''}`} />
                                <span>360° 玻璃旋转展台</span>
                              </span>
                              <span className="font-serif text-xs sm:text-sm font-semibold text-white truncate">
                                《{inspectPublicExhibit.title}》 · NO.{inspectPublicExhibit.collectorNo}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPedestalSpinning((v) => !v)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 text-white/95 text-[11px] font-serif cursor-pointer"
                              >
                                {pedestalSpinning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                <span>{pedestalSpinning ? '暂停' : '旋转'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setInspectPublicExhibit(null)}
                                className="w-6 h-6 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
                                aria-label="收起旋转展台"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="relative h-[270px] sm:h-[320px] w-full overflow-hidden">
                            {/* 展馆顶部柔光灯锥与玻璃罩高光 */}
                            <div
                              className="pointer-events-none absolute inset-0"
                              style={{
                                background:
                                  'radial-gradient(ellipse 68% 58% at 50% 24%, rgba(255,248,228,0.28) 0%, rgba(164,214,202,0.10) 48%, rgba(10,24,23,0.45) 100%)',
                              }}
                            />
                            <div className="pointer-events-none absolute inset-y-4 left-4 w-5 rounded-full bg-gradient-to-r from-white/18 to-transparent blur-[2px]" />
                            <div className="pointer-events-none absolute inset-y-4 right-4 w-5 rounded-full bg-gradient-to-l from-white/14 to-transparent blur-[2px]" />

                            {/* 底部大理石与拉丝黄铜旋转底座 */}
                            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-[72%] max-w-[340px] flex flex-col items-center">
                              <div className="w-full h-5 rounded-[100%] bg-gradient-to-b from-[#F4EFE4]/85 via-[#D9CFBE]/75 to-[#9B8969]/75 border border-[#E9D196]/70 shadow-[0_8px_22px_rgba(0,0,0,0.45)]" />
                              <div className="w-[86%] h-2.5 -mt-1.5 rounded-b-[100%] bg-gradient-to-r from-[#6D5734] via-[#C9A45A] to-[#6D5734] opacity-85" />
                            </div>

                            <div className="relative z-10 w-full h-full">
                              <FoldStage3D
                                box={publicInspectData.box}
                                stems={publicInspectData.stems}
                                foldProgress={1}
                                pureBloomMode={publicInspectData.pureBloomMode}
                                atmosphere={publicInspectData.atmosphere}
                                theme="dark"
                                autoRotate={pedestalSpinning}
                                interactive
                                initialPreset="threeQuarter"
                              />
                            </div>

                            <div className="pointer-events-none absolute bottom-2 right-3 px-2 py-0.5 rounded-full bg-[#102422]/75 text-[10px] text-white/90 font-serif">
                              拖拽可 360° 细赏 · 滚轮/双指缩放
                            </div>
                          </div>

                          <div className="px-4 py-2.5 bg-[#122725]/92 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/85">
                            <span className="truncate">
                              {inspectPublicExhibit.authorName} · {inspectPublicExhibit.structureName} · {inspectPublicExhibit.stemCount} 枝
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onLoadExhibitToStage(inspectPublicExhibit);
                                onClose();
                              }}
                              className="px-3 py-1 rounded-full bg-[#C9A45A] hover:bg-[#B89046] text-[#172826] text-[11px] font-serif font-semibold cursor-pointer"
                            >
                              搬回主展台二次创作
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* 公共花廊展品网格 */}
                    {loading && exhibits.length === 0 ? (
                      <div className="py-12 text-center text-xs text-[#4C756E] font-serif">
                        正在推开莫奈公共花廊玻璃门…
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {exhibits.map((exhibit) => {
                          const isCommentsOpen = openCommentId === exhibit.id;
                          return (
                            <article
                              key={exhibit.id}
                              className="rounded-xl border border-[#5E8E85]/26 bg-white/88 shadow-xs flex flex-col overflow-hidden"
                            >
                              <GlassClochePreview exhibit={exhibit} />

                              <div className="p-3.5 flex-1 flex flex-col gap-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <h3 className="font-serif text-sm font-bold text-[#1D3A37]">
                                      {exhibit.title}
                                    </h3>
                                    <div className="text-[11px] text-[#537D76]">
                                      {exhibit.authorName} · {exhibit.structureName} · {exhibit.stemCount} 枝
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setInspectPublicExhibit(exhibit);
                                        setPedestalSpinning(true);
                                        window.setTimeout(() => {
                                          pedestalTopRef.current?.scrollIntoView({
                                            behavior: 'smooth',
                                            block: 'nearest',
                                          });
                                        }, 80);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FBF4E2] hover:bg-[#F4E6C1] border border-[#C9A45A]/55 text-[11px] text-[#7D5A1E] font-serif cursor-pointer"
                                    >
                                      <RotateCw className="w-3 h-3" />
                                      <span>360° 赏鉴</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onLoadExhibitToStage(exhibit);
                                        onClose();
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF5F1] hover:bg-[#D7ECE6] border border-[#5E8E85]/30 text-[11px] text-[#285851] font-serif cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>编辑</span>
                                    </button>
                                  </div>
                                </div>

                                <p className="text-xs text-[#3D645E] leading-relaxed">
                                  “{exhibit.caption}”
                                </p>

                                {/* 真实点赞 & 留言交互栏 */}
                                <div className="mt-auto pt-2 border-t border-[#5E8E85]/14 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleLike(exhibit.id)}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                                        exhibit.likedByMe
                                          ? 'bg-[#FCEBEF] border-[#D98296] text-[#A23652] font-medium'
                                          : 'bg-white border-[#5E8E85]/26 text-[#466E67] hover:bg-[#F3FAF7]'
                                      }`}
                                    >
                                      <Heart
                                        className={`w-3.5 h-3.5 ${
                                          exhibit.likedByMe ? 'fill-[#C95472] text-[#C95472]' : ''
                                        }`}
                                      />
                                      <span className="tabular-nums">{exhibit.likes}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenCommentId(isCommentsOpen ? null : exhibit.id)
                                      }
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                                        isCommentsOpen
                                          ? 'bg-[#E8F4F0] border-[#4E857B] text-[#1D3A37]'
                                          : 'bg-white border-[#5E8E85]/26 text-[#466E67] hover:bg-[#F3FAF7]'
                                      }`}
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      <span className="tabular-nums">
                                        {exhibit.comments.length} 条留言
                                      </span>
                                    </button>
                                  </div>

                                  <span className="text-[10px] text-[#739690] tabular-nums">
                                    {exhibit.createdAt.slice(0, 10)}
                                  </span>
                                </div>

                                {/* 留言区（支持查看与实时发表祝福/评价） */}
                                {isCommentsOpen && (
                                  <div className="mt-2 pt-2.5 border-t border-dashed border-[#5E8E85]/22 space-y-2">
                                    {exhibit.comments.length === 0 ? (
                                      <div className="text-[11px] text-[#6B8E88]">
                                        还没有留言，来写下第一句花语点评吧～
                                      </div>
                                    ) : (
                                      <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                                        {exhibit.comments.map((cm) => (
                                          <div
                                            key={cm.id}
                                            className="rounded-lg bg-[#F4FAF8] px-2.5 py-1.5 text-[11px] text-[#284D47]"
                                          >
                                            <span className="font-semibold text-[#1D3A37]">
                                              {cm.author}：
                                            </span>
                                            <span>{cm.text}</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={commentAuthor}
                                        onChange={(e) => setCommentAuthor(e.target.value)}
                                        placeholder="昵称"
                                        maxLength={16}
                                        className="w-16 sm:w-20 px-2 py-1 rounded-lg bg-white border border-[#5E8E85]/30 text-[11px] text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
                                      />
                                      <input
                                        type="text"
                                        value={commentText}
                                        onChange={(e) => setCommentText(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSendComment(exhibit.id);
                                        }}
                                        placeholder="留下一句祝福或配色夸夸…"
                                        maxLength={120}
                                        className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#5E8E85]/30 text-[11px] text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
                                      />
                                      <button
                                        type="button"
                                        disabled={commentSending || !commentText.trim()}
                                        onClick={() => handleSendComment(exhibit.id)}
                                        aria-label="发送留言"
                                        className="w-7 h-7 rounded-full bg-[#356D65] hover:bg-[#27544D] disabled:opacity-45 text-white flex items-center justify-center shrink-0 cursor-pointer"
                                      >
                                        <Send className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  /* 我的私人玻璃展柜：真正可 360° 自动旋转与拖拽细赏的美术馆玻璃展台 */
                  <div className="space-y-4">
                    {/* 核心主角：美术馆级 360° 旋转玻璃展台 */}
                    <div className="rounded-2xl overflow-hidden border border-[#C9A45A]/45 shadow-md bg-gradient-to-b from-[#173532] via-[#1E4440] to-[#122725]">
                      {/* 顶部展台标牌与控制钮 */}
                      <div className="px-3.5 sm:px-5 py-2.5 border-b border-white/12 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C9A45A]/22 border border-[#E5C982]/45 text-[#F6E4B4] text-[10px] font-serif shrink-0">
                            <RotateCw
                              className={`w-3 h-3 ${pedestalSpinning ? 'animate-spin' : ''}`}
                            />
                            <span>私人玻璃旋转展台</span>
                          </span>
                          <span className="text-xs font-serif text-white/85 truncate">
                            {cabinetStageData.isPreviewOnly
                              ? '当前台面预展席位（点击下方即可正式入柜）'
                              : `藏品 ${activeCabinetIndex + 1} / ${savedDesigns.length}`}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {savedDesigns.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() => stepCabinetExhibit(-1)}
                                aria-label="上一件藏品"
                                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-white/12 hover:bg-white/22 text-white text-[11px] font-serif cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">上一件</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => stepCabinetExhibit(1)}
                                aria-label="下一件藏品"
                                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-white/12 hover:bg-white/22 text-white text-[11px] font-serif cursor-pointer"
                              >
                                <span className="hidden sm:inline">下一件</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setPedestalSpinning((v) => !v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/14 hover:bg-white/24 text-white text-[11px] font-serif cursor-pointer"
                          >
                            {pedestalSpinning ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                            <span>{pedestalSpinning ? '暂停旋转' : '继续旋转'}</span>
                          </button>
                        </div>
                      </div>

                      {/* 3D 玻璃罩旋转陈列空间 */}
                      <div className="relative h-[285px] sm:h-[340px] w-full overflow-hidden">
                        {/* 美术馆顶部聚光灯与玻璃罩反光弧 */}
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              cabinetStageData.atmosphere === 'christmas'
                                ? 'radial-gradient(ellipse 68% 60% at 50% 24%, rgba(255,226,184,0.34) 0%, rgba(164,58,76,0.18) 48%, rgba(16,24,22,0.52) 100%)'
                                : cabinetStageData.atmosphere === 'dusk'
                                ? 'radial-gradient(ellipse 68% 60% at 50% 24%, rgba(210,226,255,0.28) 0%, rgba(64,98,136,0.16) 48%, rgba(12,24,36,0.52) 100%)'
                                : 'radial-gradient(ellipse 68% 60% at 50% 24%, rgba(255,250,235,0.32) 0%, rgba(162,212,200,0.12) 48%, rgba(12,28,26,0.46) 100%)',
                          }}
                        />
                        <div className="pointer-events-none absolute inset-x-6 top-3 bottom-6 rounded-t-[140px] rounded-b-2xl border border-white/14" />
                        <div className="pointer-events-none absolute inset-y-8 left-9 w-4 rounded-full bg-gradient-to-r from-white/18 to-transparent blur-[2px]" />
                        <div className="pointer-events-none absolute inset-y-8 right-9 w-4 rounded-full bg-gradient-to-l from-white/14 to-transparent blur-[2px]" />

                        {/* 大理石与拉丝金边旋转底座 */}
                        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-[74%] max-w-[360px] flex flex-col items-center">
                          <div className="w-full h-5 rounded-[100%] bg-gradient-to-b from-[#FAF5EA]/85 via-[#DDD2BE]/75 to-[#9B8765]/75 border border-[#EED79C]/75 shadow-[0_10px_26px_rgba(0,0,0,0.5)]" />
                          <div className="w-[86%] h-3 -mt-1.5 rounded-b-[100%] bg-gradient-to-r from-[#675231] via-[#D4AE62] to-[#675231] opacity-90" />
                        </div>

                        <div className="relative z-10 w-full h-full">
                          <FoldStage3D
                            ref={pedestalStageRef}
                            box={cabinetStageData.box}
                            stems={cabinetStageData.stems}
                            foldProgress={1}
                            pureBloomMode={cabinetStageData.pureBloomMode}
                            atmosphere={cabinetStageData.atmosphere}
                            theme="dark"
                            autoRotate={pedestalSpinning}
                            interactive
                            initialPreset="threeQuarter"
                          />
                        </div>

                        <div className="pointer-events-none absolute bottom-2 right-3 px-2 py-0.5 rounded-full bg-[#102422]/75 text-[10px] text-white/90 font-serif">
                          360° 自动缓转 · 按住可手动旋转/缩放细看
                        </div>
                      </div>

                      {/* 底部黄铜展品铭牌条 */}
                      <div className="px-3.5 sm:px-5 py-3 bg-[#122725]/95 border-t border-[#C9A45A]/30 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-serif text-sm sm:text-base font-bold text-[#FAF5E8] truncate">
                              《{cabinetStageData.title}》
                            </span>
                            {cabinetStageData.unlocked ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#C9A45A]/22 border border-[#E5C982]/55 text-[#F6E4B4] text-[10px] font-serif">
                                <Award className="w-2.5 h-2.5" />
                                <span>
                                  永恒封存 #{String(Math.max(1, activeCabinetIndex + 1)).padStart(2, '0')}
                                </span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-[10px] font-serif">
                                {cabinetStageData.isPreviewOnly ? '未入柜预展' : '灵感草稿'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-white/70 mt-0.5 tabular-nums">
                            {cabinetStageData.structureName} · {cabinetStageData.stemCount} 枝 · 减碳{' '}
                            {(2.2 + Math.max(1, cabinetStageData.stemCount) * 0.09).toFixed(1)} kg CO₂
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {activeCabinetDesign ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onLoadSavedDesign(activeCabinetDesign);
                                  onClose();
                                }}
                                className="px-3 py-1.5 rounded-full bg-white/14 hover:bg-white/24 text-white text-[11px] font-serif cursor-pointer"
                              >
                                摆回主展台编辑
                              </button>
                              {!activeCabinetDesign.unlocked ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onLoadSavedDesign(activeCabinetDesign);
                                    onClose();
                                    onRequestSeal();
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#C9A45A] hover:bg-[#B89146] text-[#172826] text-[11px] font-serif font-semibold cursor-pointer"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>¥0.99 永久封存</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onLoadSavedDesign(activeCabinetDesign);
                                    setTab('public');
                                    setPublishOpen(true);
                                  }}
                                  className="px-3 py-1.5 rounded-full bg-[#C9A45A] hover:bg-[#B89146] text-[#172826] text-[11px] font-serif font-semibold cursor-pointer"
                                >
                                  展出到公共花廊
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={onArchiveCurrent}
                                className="px-3 py-1.5 rounded-full bg-white/14 hover:bg-white/24 text-white text-[11px] font-serif cursor-pointer"
                              >
                                放入私人展柜
                              </button>
                              {!isCurrentUnlocked && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onRequestSeal();
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#C9A45A] hover:bg-[#B89146] text-[#172826] text-[11px] font-serif font-semibold cursor-pointer"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>¥0.99 永久封存入柜</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 统计卡条 */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl bg-[#F2FAF7] border border-[#5E8E85]/22 p-2.5 text-center">
                        <div className="text-[11px] text-[#4C756E] font-serif">已收藏花匣</div>
                        <div className="font-editorial text-xl sm:text-2xl font-bold text-[#1D3A37] tabular-nums mt-0.5">
                          {savedDesigns.length}
                        </div>
                        <div className="text-[10px] text-[#5B867F]">
                          已封存 {mySealedCount} 匣
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#F5F9F2] border border-[#6E9B79]/25 p-2.5 text-center">
                        <div className="text-[11px] text-[#4C756E] font-serif">我的零碳贡献</div>
                        <div className="font-editorial text-xl sm:text-2xl font-bold text-[#2F6A52] tabular-nums mt-0.5">
                          {myCarbonSaved} kg
                        </div>
                        <div className="text-[10px] text-[#547E6B]">减少鲜花冷链碳排</div>
                      </div>
                      <div className="rounded-xl bg-[#FCF8EE] border border-[#C9A45A]/35 p-2.5 text-center">
                        <div className="text-[11px] text-[#7B5D27] font-serif">可用封存额度</div>
                        <div className="font-editorial text-xl sm:text-2xl font-bold text-[#8A6421] tabular-nums mt-0.5">
                          {quotaBalance}
                        </div>
                        <div className="text-[10px] text-[#927035]">随时抵扣入柜</div>
                      </div>
                    </div>

                    {/* 底部：将当前作品入柜按钮 + 藏品架切换列表 */}
                    <div className="rounded-xl border border-[#5E8E85]/26 bg-white/86 p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-[#2B5751]">
                        <span className="font-serif font-semibold">主展台当前作品：</span>
                        《{box.boxTitle || '未命名花匣'}》 · {stems.length} 枝
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onArchiveCurrent}
                          className="px-3 py-1 rounded-full bg-[#EAF5F1] hover:bg-[#D9ECE6] border border-[#5E8E85]/30 text-xs font-serif text-[#1D3A37] cursor-pointer"
                        >
                          收录当前作品入柜
                        </button>
                      </div>
                    </div>

                    {savedDesigns.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-serif font-semibold text-[#2E5953] flex items-center justify-between">
                          <span>私人藏品架（点击任意作品立即切到上方 360° 旋转展台）</span>
                          <span className="text-[10px] font-normal text-[#5C837C]">
                            共 {savedDesigns.length} 件
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {savedDesigns.map((d, idx) => {
                            const isOnPedestal = activeCabinetDesign?.id === d.id;
                            return (
                              <div
                                key={d.id}
                                onClick={() => {
                                  setActiveCabinetId(d.id);
                                  setPedestalSpinning(true);
                                }}
                                className={`rounded-xl border p-3 flex flex-col gap-2 transition-all cursor-pointer ${
                                  isOnPedestal
                                    ? 'border-[#C9A45A] bg-[#FEFBF3] shadow-xs ring-1 ring-[#C9A45A]/35'
                                    : 'border-[#5E8E85]/26 bg-white/90 hover:border-[#356D65]/50 shadow-2xs'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className="w-8 h-8 rounded-full border-2 border-white shadow-xs shrink-0"
                                      style={{ backgroundColor: d.paperHex }}
                                    />
                                    <div className="min-w-0">
                                      <div className="font-serif text-sm font-bold text-[#1D3A37] truncate flex items-center gap-1.5">
                                        <span>{d.title}</span>
                                      </div>
                                      <div className="text-[11px] text-[#537D76] tabular-nums">
                                        {d.structureName} · {d.stemCount} 枝 · 减碳{' '}
                                        {(2.2 + d.stemCount * 0.09).toFixed(1)}kg
                                      </div>
                                    </div>
                                  </div>
                                  {isOnPedestal ? (
                                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#356D65] text-white text-[10px] font-serif shrink-0">
                                      <RotateCw className="w-2.5 h-2.5" />
                                      <span>展台旋转中</span>
                                    </span>
                                  ) : d.unlocked ? (
                                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FBF4E2] border border-[#C9A45A]/60 text-[#876224] text-[10px] font-serif shrink-0">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                      <span>已封存 #{String(idx + 1).padStart(2, '0')}</span>
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-[#EDF5F2] text-[#567E77] text-[10px] font-serif shrink-0">
                                      灵感草稿
                                    </span>
                                  )}
                                </div>

                                <div
                                  className="flex items-center justify-between gap-2 pt-2 border-t border-[#5E8E85]/14"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveCabinetId(d.id);
                                        setPedestalSpinning(true);
                                      }}
                                      className={`px-2.5 py-1 rounded-full text-[11px] font-serif cursor-pointer ${
                                        isOnPedestal
                                          ? 'bg-[#C9A45A]/20 text-[#7A571C] font-medium'
                                          : 'bg-[#FBF4E2] hover:bg-[#F3E5BE] text-[#7A571C]'
                                      }`}
                                    >
                                      {isOnPedestal ? '正在旋转赏鉴' : '放上旋转台'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onLoadSavedDesign(d);
                                        onClose();
                                      }}
                                      className="px-2.5 py-1 rounded-full bg-[#EAF5F1] hover:bg-[#D8ECE6] text-[11px] font-serif text-[#1D3A37] cursor-pointer"
                                    >
                                      编辑
                                    </button>
                                  </div>
                                  {!d.unlocked ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onLoadSavedDesign(d);
                                        onClose();
                                        onRequestSeal();
                                      }}
                                      className="px-2.5 py-1 rounded-full bg-[#356D65] hover:bg-[#27544D] text-white text-[11px] font-serif cursor-pointer"
                                    >
                                      ¥0.99 封存
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onLoadSavedDesign(d);
                                        setTab('public');
                                        setPublishOpen(true);
                                      }}
                                      className="px-2.5 py-1 rounded-full bg-[#FBF4E2] hover:bg-[#F5E7C4] border border-[#C9A45A]/55 text-[#7F5C21] text-[11px] font-serif cursor-pointer"
                                    >
                                      展出花廊
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="lace-border-bottom shrink-0" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
