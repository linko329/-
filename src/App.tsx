import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  BarChart3,
  BookOpen,
  Box,
  CheckCircle2,
  Compass,
  Eye,
  Flower2,
  Gift,
  HelpCircle,
  Leaf,
  Lock,
  Mail,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Scissors,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { monetAmbientAudio } from './engine/ambientAudio';
import type {
  AtelierPreset,
  AtmosphereMode,
  BoxConfig,
  CheckoutPayload,
  CommercialMetrics,
  FlowerStemPlacement,
  GalleryExhibit,
  OrderRecord,
  PayMode,
  PricingSku,
  SavedDesignSummary,
} from './types';
import {
  ATELIER_PRESETS,
  BOTANICAL_MAP,
  BOX_STRUCTURES,
  PAPER_PALETTES,
  PALETTE_MAP,
  RIBBON_COLORS,
  STRUCTURE_MAP,
  analyzeBouquet,
} from './engine/botanicals';
import type { CameraPreset } from './engine/boxFold3D';
import {
  decodeGiftHash,
  downloadFloristRecipePng,
  downloadGiftPosterPng,
  encodeGiftShareUrl,
} from './engine/exporters';
import {
  closePayOrder,
  createPayOrder,
  fetchHealth,
  fetchUserState,
  getOrCreateLocalUserId,
  queryPayOrderStatus,
  queryRefundOrderStatus,
  refundPayOrder,
  saveDesignSnapshot,
  unlockDesignWithQuota,
} from './lib/api';
import { OpeningCurtain } from './components/OpeningCurtain';
import { FoldStage3D, type FoldStage3DHandle } from './components/FoldStage3D';
import { BotanicalStage } from './components/BotanicalStage';
import { ScrapbookDossierModal } from './components/ScrapbookDossierModal';
import { UnboxCeremonyModal } from './components/UnboxCeremonyModal';
import { PayModal } from './components/PayModal';
import { PayReturnOverlay } from './components/PayReturnOverlay';
import { ShopCatalogModal } from './components/ShopCatalogModal';
import { DrawerPanels } from './components/DrawerPanels';
import { SoloFlowerStudioModal } from './components/SoloFlowerStage3D';
import { AiFloristPopover } from './components/AiFloristPopover';
import { EternalGalleryModal } from './components/EternalGalleryModal';
import { WelcomeGuideCard } from './components/WelcomeGuideCard';
import { StageTourCoach } from './components/StageTourCoach';
import type { AiFloristBriefResult } from './engine/aiFlorist';
import {
  BotanicalLineWatermark,
  MonetPetalsLayer,
  PaperclipPin,
  RococoProp,
} from './components/RococoOrnaments';

const ATMOSPHERE_META: {
  id: AtmosphereMode;
  label: string;
  en: string;
  bg: string;
  swatch: string;
}[] = [
  { id: 'morning', label: '晨雾', en: 'Morning Mist', bg: '/art/bg-morning.jpg', swatch: '#8DBFB5' },
  { id: 'golden', label: '落日', en: 'Golden Hour', bg: '/art/bg-golden.jpg', swatch: '#E8C4A8' },
  { id: 'dusk', label: '暮夜', en: 'After Dark', bg: '/art/bg-dusk.jpg', swatch: '#2D6A68' },
  { id: 'christmas', label: '圣诞', en: 'Noël à Paris', bg: '/art/bg-dusk.jpg', swatch: '#8E2840' },
];

export function App() {
  const userId = useMemo(() => getOrCreateLocalUserId(), []);
  const defaultPreset = useMemo(() => {
    if (typeof window !== 'undefined') {
      const pid = new URLSearchParams(window.location.search).get('preset');
      const found = pid ? ATELIER_PRESETS.find((p) => p.id === pid) : null;
      if (found) return found;
    }
    return ATELIER_PRESETS[0];
  }, []);

  const [box, setBox] = useState<BoxConfig>(() => {
    const base = { ...defaultPreset.box };
    if (typeof window !== 'undefined') {
      const v = new URLSearchParams(window.location.search).get('vessel');
      const map: Record<string, BoxConfig['structure']> = {
        nuage: 'arch_window',
        hatbox: 'hex_hatbox',
        bag: 'tote',
        card: 'popup_card',
      };
      if (v && map[v]) {
        const sMeta = STRUCTURE_MAP[map[v]];
        base.structure = map[v];
        if (sMeta) {
          base.widthMm = sMeta.defaultDims.widthMm;
          base.depthMm = sMeta.defaultDims.depthMm;
          base.heightMm = sMeta.defaultDims.heightMm;
        }
      }
      const pal = new URLSearchParams(window.location.search).get('palette');
      if (pal && PALETTE_MAP[pal]) {
        base.paperPalette = pal as BoxConfig['paperPalette'];
      }
      const rib = new URLSearchParams(window.location.search).get('ribbon');
      if (rib && RIBBON_COLORS.some((r) => r.id === rib)) {
        base.ribbonColor = rib as BoxConfig['ribbonColor'];
      }
    }
    return base;
  });
  const [stems, setStems] = useState<FlowerStemPlacement[]>(() =>
    defaultPreset.stems.map((s) => ({ ...s }))
  );
  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  /** 用户一旦开始亲手插花、AI 配花、改刻字/配色或载入作品，切换四时/圣诞氛围就只换光影与音乐，绝不覆写用户花束与装扮 */
  const [isCustomBouquet, setIsCustomBouquet] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash.includes('gift=') || window.location.pathname === '/pay/return';
  });
  const [pureBloomMode, setPureBloomMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search);
    return p.get('pure') === '1' || p.get('preset') === 'pure_monet_blooms';
  });
  const [currentDesignId, setCurrentDesignId] = useState<string | null>(null);

  // 四时氛围天光（莫奈晨雾 / 落日 / 暮夜 + 巴黎圣诞炉火夜，支持 URL ?atm=christmas）
  const [atmosphere, setAtmosphere] = useState<AtmosphereMode>(() => {
    if (typeof window === 'undefined') return 'morning';
    const params = new URLSearchParams(window.location.search);
    const atm = params.get('atm');
    if (atm === 'golden' || atm === 'dusk' || atm === 'christmas') return atm;
    if (params.get('preset') === 'noel_paris') return 'christmas';
    return 'morning';
  });

  // 工作台面板状态
  const [coffretOpen, setCoffretOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('panel') === 'coffret';
  });
  const [floraModalOpen, setFloraModalOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('panel') === 'flora';
  });
  const [dossierOpen, setDossierOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('panel') === 'dossier';
  });
  const initialAiPrompt = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('aiPrompt') || '';
  }, []);
  const [aiFloristOpen, setAiFloristOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search);
    return p.get('panel') === 'ai' || Boolean(p.get('aiPrompt'));
  });
  const [shopOpen, setShopOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('panel') === 'shop';
  });
  const [galleryOpen, setGalleryOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('panel') === 'gallery';
  });
  const [galleryTab, setGalleryTab] = useState<'public' | 'cabinet'>('public');
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'welcome';
  });
  const [journeyGuideVisible, setJourneyGuideVisible] = useState<boolean>(true);
  const [hasCustomized, setHasCustomized] = useState<boolean>(false);
  const [hasExploredGallery, setHasExploredGallery] = useState<boolean>(false);
  const [hasOpenedGift, setHasOpenedGift] = useState<boolean>(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'tour';
  });
  const [tourStep, setTourStep] = useState<number>(0);
  const [hasCompletedTour, setHasCompletedTour] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return (
        localStorage.getItem('pf_tour_completed') === '1' ||
        sessionStorage.getItem('pf_welcome_seen') === '1'
      );
    } catch {
      return false;
    }
  });
  const [dossierTab, setDossierTab] = useState<'dieline' | 'recipe' | 'gift'>(() => {
    if (typeof window === 'undefined') return 'gift';
    const t = new URLSearchParams(window.location.search).get('tab');
    return t === 'dieline' || t === 'recipe' || t === 'gift' ? t : 'gift';
  });
  const [soloFlowerOpen, setSoloFlowerOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'flower';
  });
  const [soloFlowerId, setSoloFlowerId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'blush_peony';
    return new URLSearchParams(window.location.search).get('id') || 'blush_peony';
  });
  const [soloWithLeaves, setSoloWithLeaves] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('leaves') !== '0';
  });

  // 3D 折叠与展台控制（支持 ?fold=0..1 与 ?cam=flat 预览展开刀版态）
  const [foldProgress, setFoldProgress] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const f = new URLSearchParams(window.location.search).get('fold');
    if (f !== null && !Number.isNaN(Number(f))) {
      return Math.max(0, Math.min(1, Number(f)));
    }
    return 1;
  });
  const [isPlayingFold, setIsPlayingFold] = useState<boolean>(false);
  const [autoRotate3D, setAutoRotate3D] = useState<boolean>(false);
  const [activeCamPreset, setActiveCamPreset] = useState<CameraPreset>(() => {
    if (typeof window === 'undefined') return 'threeQuarter';
    const c = new URLSearchParams(window.location.search).get('cam');
    if (c === 'front' || c === 'top' || c === 'flat') return c;
    return 'threeQuarter';
  });
  const stage3DRef = useRef<FoldStage3DHandle | null>(null);
  const preChristmasRef = useRef<{
    stems: FlowerStemPlacement[];
    boxTitle: string;
    boxSubtitle: string;
    paperPalette: BoxConfig['paperPalette'];
    ribbonColor: BoxConfig['ribbonColor'];
    activePresetId: string;
    pureBloomMode: boolean;
  } | null>(null);
  const undoSnapshotRef = useRef<{
    box: BoxConfig;
    stems: FlowerStemPlacement[];
    atmosphere: AtmosphereMode;
    pureBloomMode: boolean;
    activePresetId: string;
    isCustomBouquet: boolean;
  } | null>(null);

  const [curtainSignal, setCurtainSignal] = useState<number>(0);
  const holdCurtain = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'curtain';
  }, []);
  const [unboxOpen, setUnboxOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'unbox';
  });
  const [isRecipientGift, setIsRecipientGift] = useState<boolean>(false);
  const [activeDrawer, setActiveDrawer] = useState<'archive' | 'metrics' | null>(null);
  const [toastState, setToastState] = useState<{
    id: number;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const [musicOn, setMusicOn] = useState<boolean>(false);
  const [copiedGiftLink, setCopiedGiftLink] = useState<boolean>(false);

  useEffect(() => {
    monetAmbientAudio.setAtmosphere(atmosphere);
  }, [atmosphere]);

  useEffect(() => {
    return () => {
      monetAmbientAudio.stop();
    };
  }, []);

  const handleToggleMusic = () => {
    const next = monetAmbientAudio.toggle();
    setMusicOn(next);
    if (next) {
      const track = monetAmbientAudio.getCurrentTrack();
      showToast(`🎵 正在播放：${track.label}`);
    } else {
      showToast('已静音背景钢琴曲');
    }
  };
  const [exportBusy, setExportBusy] = useState<string | null>(null);

  // 支付宝 Vibe Pay 状态
  const [payMode, setPayMode] = useState<PayMode>('alipay_sandbox');
  const [isPayReturnRoute, setIsPayReturnRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname === '/pay/return';
  });
  const [skus, setSkus] = useState<PricingSku[]>([
    {
      skuId: 'single_unlock',
      name: '单匣完整图纸与花礼交付包',
      shortName: '单匣解锁',
      priceYuan: '0.99',
      priceFen: 99,
      originalPriceYuan: '9.90',
      quotaGrant: 0,
      badge: '圣诞早鸟价',
      description:
        '立即解锁本件花匣的 1:1 矢量刀版图（SVG/高清打印版）、线下花店照着包鲜花配方单、3:4 法式赠礼海报与永久火漆拆盒链接',
      highlights: [
        '1:1 真实毫米刀版图（实线裁切+虚线折痕+50mm 校准标尺）',
        '线下花店鲜花配方单（支数、色卡、口径与防被坑参考价）',
        '3:4 杂志级专属赠礼海报 + 可转发微信的互动火漆拆盒链接',
      ],
    },
    {
      skuId: 'pack_5',
      name: '五匣高定灵感包',
      shortName: '5 次灵感包',
      priceYuan: '2.99',
      priceFen: 299,
      originalPriceYuan: '19.90',
      quotaGrant: 5,
      badge: '折合 ¥0.60 / 匣',
      recommended: true,
      description:
        '立即解锁本件作品，并存入 4 次通用花匣交付额度（4 款盒型与节日主题随心换，永不过期）',
      highlights: [
        '立省 40%，圣诞、跨年、生日与纪念日一次备齐',
        '立即解锁当前花匣全部 4 项导出物，剩余 4 次随用随扣',
        '支持订单记录留存与售后异常退款回滚保障',
      ],
    },
  ]);
  const [metrics, setMetrics] = useState<CommercialMetrics | null>(null);
  const [quotaBalance, setQuotaBalance] = useState<number>(0);
  const [unlockedDesignIds, setUnlockedDesignIds] = useState<string[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesignSummary[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const [payModalOpen, setPayModalOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('panel') === 'pay';
  });
  const [selectedSkuId, setSelectedSkuId] = useState<'single_unlock' | 'pack_5'>('single_unlock');
  const [checkout, setCheckout] = useState<CheckoutPayload | null>(null);
  const [creatingOrder, setCreatingOrder] = useState<boolean>(false);

  const analysis = useMemo(() => analyzeBouquet(box, stems), [box, stems]);
  const currentStructureMeta = STRUCTURE_MAP[box.structure];
  const isCurrentUnlocked = Boolean(currentDesignId && unlockedDesignIds.includes(currentDesignId));
  const isDusk = atmosphere === 'dusk' || atmosphere === 'christmas';

  const showToast = useCallback(
    (msg: string, action?: { label: string; onClick: () => void }) => {
      setToastState({
        id: Date.now() + Math.random(),
        message: msg,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
    },
    []
  );

  useEffect(() => {
    if (!toastState) return;
    const duration = toastState.onAction ? 6500 : 3200;
    const t = window.setTimeout(() => setToastState(null), duration);
    return () => window.clearTimeout(t);
  }, [toastState]);

  const refreshServerState = useCallback(async () => {
    try {
      const [health, userState] = await Promise.all([fetchHealth(), fetchUserState(userId)]);
      setPayMode(health.payMode);
      setSkus(health.skus);
      setMetrics(userState.metrics || health.metrics);
      setQuotaBalance(userState.user.quotaBalance);
      setUnlockedDesignIds(userState.user.unlockedDesignIds || []);
      setSavedDesigns(userState.designs);
      setOrders(userState.orders);
    } catch {
      // 允许纯前端离线预览
    }
  }, [userId]);

  useEffect(() => {
    refreshServerState();

    const params = new URLSearchParams(window.location.search);

    const hashGift = decodeGiftHash(window.location.hash);
    if (hashGift) {
      setBox(hashGift.box);
      setStems(hashGift.stems);
      if (typeof hashGift.pureBloomMode === 'boolean') {
        setPureBloomMode(hashGift.pureBloomMode);
      }
      if (hashGift.atmosphere) {
        setAtmosphere(hashGift.atmosphere);
      }
      setActivePresetId('');
      setIsCustomBouquet(true);
      setIsRecipientGift(true);
      setUnboxOpen(true);
    } else if (window.location.pathname === '/pay/return') {
      // 从支付宝回跳时自动还原付款前亲手定制的花束、刻字与氛围
      try {
        const rawDraft = sessionStorage.getItem('pf_checkout_draft');
        if (rawDraft) {
          const draft = JSON.parse(rawDraft);
          if (draft?.box) setBox(draft.box);
          if (Array.isArray(draft?.stems) && draft.stems.length > 0) setStems(draft.stems);
          if (typeof draft?.pureBloomMode === 'boolean') setPureBloomMode(draft.pureBloomMode);
          if (draft?.atmosphere) setAtmosphere(draft.atmosphere);
          if (typeof draft?.activePresetId === 'string') setActivePresetId(draft.activePresetId);
          if (draft?.designId) setCurrentDesignId(draft.designId);
          setIsCustomBouquet(true);
        }
      } catch {
        // ignore storage parse error
      }
    }

    const payReturn = params.get('pay_return');
    if (payReturn) {
      queryPayOrderStatus(payReturn)
        .then((res) => {
          if (res.order.status === 'PAID') {
            if (res.designId) setCurrentDesignId(res.designId);
            refreshServerState();
            showToast('支付宝付款已核验入账，全部 1:1 刀版图与花礼导出已解锁');
          }
        })
        .catch(() => {});
    }
  }, [refreshServerState, showToast]);

  useEffect(() => {
    if (!isPlayingFold) return;
    let raf = 0;
    let dir = foldProgress > 0.5 ? -1 : 1;
    let val = foldProgress;
    let last = 0;

    const step = (now: number) => {
      if (!last) {
        last = now;
        raf = requestAnimationFrame(step);
        return;
      }
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      val += dir * dt * 0.44;
      if (dir === -1 && val <= 0) {
        val = 0;
        dir = 1;
      } else if (dir === 1 && val >= 1) {
        val = 1;
        setFoldProgress(1);
        setIsPlayingFold(false);
        return;
      }
      setFoldProgress(val);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlayingFold]);

  const captureUndoSnapshot = () => {
    undoSnapshotRef.current = {
      box: { ...box },
      stems: stems.map((s) => ({ ...s })),
      atmosphere,
      pureBloomMode,
      activePresetId,
      isCustomBouquet,
    };
  };

  const restoreUndoSnapshot = () => {
    const snap = undoSnapshotRef.current;
    if (!snap) return;
    undoSnapshotRef.current = null;
    preChristmasRef.current = null;
    setBox({ ...snap.box });
    setStems(snap.stems.map((s) => ({ ...s })));
    setAtmosphere(snap.atmosphere);
    setPureBloomMode(snap.pureBloomMode);
    setActivePresetId(snap.activePresetId);
    setIsCustomBouquet(snap.isCustomBouquet);
    showToast('已撤回，恢复你刚刚的花束与装扮');
  };

  const applyPreset = (preset: AtelierPreset) => {
    const hadCustom = isCustomBouquet;
    if (hadCustom) captureUndoSnapshot();
    preChristmasRef.current = null;
    setBox({ ...preset.box });
    setStems(preset.stems.map((s) => ({ ...s })));
    setActivePresetId(preset.id);
    setIsCustomBouquet(false);
    setPureBloomMode(preset.id === 'pure_monet_blooms');
    if (preset.id === 'noel_paris') {
      setAtmosphere('christmas');
    } else if (atmosphere === 'christmas') {
      setAtmosphere('morning');
    }
    setCurrentDesignId(null);
    setFoldProgress(1);
    showToast(
      `已切换馆藏样匣《${preset.name}》`,
      hadCustom ? { label: '撤销', onClick: restoreUndoSnapshot } : undefined
    );
  };

  /** 进入圣诞预设前快照当前莫奈预设，切回莫奈天光时完整还原（仅纯预设观赏态生效） */
  const snapshotMonetBeforeChristmas = () => {
    if (atmosphere !== 'christmas' && activePresetId !== 'noel_paris') {
      preChristmasRef.current = {
        stems: stems.map((s) => ({ ...s })),
        boxTitle: box.boxTitle,
        boxSubtitle: box.boxSubtitle,
        paperPalette: box.paperPalette,
        ribbonColor: box.ribbonColor,
        activePresetId,
        pureBloomMode,
      };
    }
  };

  const applyChristmasThemeAndBouquet = () => {
    const noelPreset = ATELIER_PRESETS.find((p) => p.id === 'noel_paris');
    if (!noelPreset) return;
    snapshotMonetBeforeChristmas();
    setAtmosphere('christmas');
    setBox((prev) => ({
      ...prev,
      paperPalette: 'noel_stripe',
      ribbonColor: 'champagne',
      boxTitle: noelPreset.box.boxTitle,
      boxSubtitle: noelPreset.box.boxSubtitle,
    }));
    setStems(noelPreset.stems.map((s) => ({ ...s })));
    setActivePresetId(noelPreset.id);
    setIsCustomBouquet(false);
    setPureBloomMode(false);
  };

  const restoreMonetThemeAndBouquet = (targetAtmosphere: AtmosphereMode) => {
    const monetFallback = ATELIER_PRESETS[0];
    const saved = preChristmasRef.current;
    const isSavedChristmasPalette =
      saved?.paperPalette === 'noel_stripe' || saved?.paperPalette === 'bordeaux';
    setAtmosphere(targetAtmosphere);
    setBox((prev) => ({
      ...prev,
      paperPalette:
        saved && !isSavedChristmasPalette ? saved.paperPalette : 'monet_brume',
      ribbonColor:
        saved && !isSavedChristmasPalette ? saved.ribbonColor : 'dusty_rose',
      boxTitle: saved?.boxTitle ?? monetFallback.box.boxTitle,
      boxSubtitle: saved?.boxSubtitle ?? monetFallback.box.boxSubtitle,
    }));
    setStems((saved?.stems ?? monetFallback.stems).map((s) => ({ ...s })));
    setActivePresetId(saved?.activePresetId ?? monetFallback.id);
    setIsCustomBouquet(false);
    setPureBloomMode(saved?.pureBloomMode ?? false);
    preChristmasRef.current = null;
  };

  /**
   * 切换四时与圣诞氛围：
   * - 尚未亲手插花/定制（纯预设观赏态）：在莫奈与圣诞间切换时可联动展示对应样匣
   * - 已开始自主插花/改刻字配色/AI配花：纯粹只换场景光影、飘雪/花瓣与钢琴曲，绝不改动用户花束与装扮！
   */
  const handleSelectAtmosphere = (mode: AtmosphereMode) => {
    if (mode === atmosphere) return;
    const modeLabel = ATMOSPHERE_META.find((m) => m.id === mode)?.label || '';

    if (isCustomBouquet) {
      setAtmosphere(mode);
      showToast(
        mode === 'christmas'
          ? '已切换「巴黎圣诞」光影与飘雪氛围（已完整保留你的定制花束）'
          : `已切换莫奈「${modeLabel}」天光氛围（已完整保留你的定制花束）`
      );
      return;
    }

    if (mode === 'christmas') {
      applyChristmasThemeAndBouquet();
      showToast('已切换「巴黎圣诞 · Noël」样匣预览与圣诞氛围');
      return;
    }

    if (
      atmosphere === 'christmas' ||
      activePresetId === 'noel_paris' ||
      preChristmasRef.current !== null
    ) {
      restoreMonetThemeAndBouquet(mode);
      showToast(`已切回莫奈《睡莲》${modeLabel}天光与莫奈样匣`);
      return;
    }

    setAtmosphere(mode);
    showToast(`已切换莫奈「${modeLabel}」天光氛围`);
  };

  /** 主展台显式套用「巴黎圣诞样匣」或切回「莫奈睡莲样匣」（已自创花束时支持 Toast 一键撤销） */
  const isShowingNoelPreset =
    atmosphere === 'christmas' && activePresetId === 'noel_paris' && !isCustomBouquet;

  const handleToggleChristmasBouquet = () => {
    const hadCustom = isCustomBouquet;
    if (hadCustom) captureUndoSnapshot();
    if (isShowingNoelPreset) {
      restoreMonetThemeAndBouquet('morning');
      showToast('已切回「莫奈睡莲青碧」馆藏样匣');
    } else {
      applyChristmasThemeAndBouquet();
      showToast(
        '已套用「巴黎圣诞红金」馆藏样匣：红金条纹 + 诺贝松冬青花束',
        hadCustom ? { label: '撤销', onClick: restoreUndoSnapshot } : undefined
      );
    }
  };

  const handleUserChangeStems = (next: FlowerStemPlacement[]) => {
    const wasClearing = next.length === 0 && stems.length > 0;
    if (wasClearing) {
      captureUndoSnapshot();
    }
    preChristmasRef.current = null;
    setStems(next);
    setActivePresetId('');
    setIsCustomBouquet(true);
    setHasCustomized(true);
    if (wasClearing) {
      showToast(`已清空当前 ${stems.length} 枝花材`, {
        label: '撤销',
        onClick: restoreUndoSnapshot,
      });
    }
  };

  const handleTogglePureBloom = () => {
    const next = !pureBloomMode;
    preChristmasRef.current = null;
    setPureBloomMode(next);
    setActivePresetId('');
    setIsCustomBouquet(true);
    setHasCustomized(true);
    showToast(
      next
        ? '已切换为「纯花无叶」花匣：去除全部枝叶，仅留纯净花头簇拥'
        : '已恢复「带叶原枝」花匣：展现法式花园垂枝与复叶层次'
    );
  };

  const handleDisablePureBloom = (reason: string) => {
    if (!pureBloomMode) return;
    preChristmasRef.current = null;
    setPureBloomMode(false);
    setActivePresetId('');
    setIsCustomBouquet(true);
    showToast(reason);
  };

  const updateBox = (patch: Partial<BoxConfig>) => {
    setBox((prev) => ({ ...prev, ...patch }));
    const touchesStyleOrText =
      'paperPalette' in patch ||
      'ribbonColor' in patch ||
      'boxTitle' in patch ||
      'boxSubtitle' in patch ||
      'recipient' in patch ||
      'sender' in patch ||
      'dedication' in patch;
    if (touchesStyleOrText) {
      preChristmasRef.current = null;
      setActivePresetId('');
      setIsCustomBouquet(true);
      setHasCustomized(true);
    }
  };

  /** AI 花艺师一句话定制落地：同步更新花器、纸色丝带、天光氛围、纯花/带叶模式与花材队列 */
  const handleApplyAiFlorist = useCallback(
    (result: AiFloristBriefResult) => {
      preChristmasRef.current = null;
      setBox((prev) => ({ ...prev, ...result.boxPatch }));
      setStems(result.stems);
      setAtmosphere(result.atmosphere);
      setPureBloomMode(result.pureBloomMode);
      setActivePresetId('');
      setIsCustomBouquet(true);
      setCurrentDesignId(null);
      setFoldProgress(1);
      setHasCustomized(true);
      showToast(`AI 花艺师已上台定制：${result.headline}`);
    },
    [showToast]
  );

  const openEternalGallery = useCallback((tab: 'public' | 'cabinet' = 'public') => {
    setGalleryTab(tab);
    setGalleryOpen(true);
    setHasExploredGallery(true);
  }, []);

  const handleLoadExhibitToStage = useCallback(
    (exhibit: GalleryExhibit) => {
      preChristmasRef.current = null;
      if (exhibit.snapshot?.box && Array.isArray(exhibit.snapshot.stems)) {
        setBox({ ...exhibit.snapshot.box });
        setStems(exhibit.snapshot.stems.map((s) => ({ ...s })));
        setPureBloomMode(Boolean(exhibit.snapshot.pureBloomMode));
      } else {
        const preset =
          ATELIER_PRESETS.find((p) => p.id === exhibit.presetId) || ATELIER_PRESETS[0];
        const structMeta = STRUCTURE_MAP[exhibit.structure];
        setBox({
          ...preset.box,
          structure: exhibit.structure,
          widthMm: structMeta?.defaultDims.widthMm ?? preset.box.widthMm,
          depthMm: structMeta?.defaultDims.depthMm ?? preset.box.depthMm,
          heightMm: structMeta?.defaultDims.heightMm ?? preset.box.heightMm,
          boxTitle: exhibit.title.split('·')[0]?.trim() || preset.box.boxTitle,
        });
        setStems(preset.stems.map((s) => ({ ...s })));
        setPureBloomMode(exhibit.presetId === 'pure_monet_blooms');
      }
      setAtmosphere(exhibit.atmosphere || 'morning');
      setActivePresetId('');
      setIsCustomBouquet(true);
      setFoldProgress(1);
      setCurrentDesignId(null);
      setHasCustomized(true);
      showToast(`已将花廊馆藏《${exhibit.title}》搬上 3D 展台，可自由微调或封存同款`);
    },
    [showToast]
  );

  const handleCurtainOpened = useCallback(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hasDeepTarget =
      Boolean(params.get('panel')) ||
      Boolean(params.get('preview')) ||
      Boolean(params.get('aiPrompt')) ||
      window.location.pathname.startsWith('/pay/return') ||
      window.location.hash.includes('gift=');
    if (hasDeepTarget) return;
    try {
      if (
        localStorage.getItem('pf_tour_completed') === '1' ||
        sessionStorage.getItem('pf_welcome_seen') === '1'
      ) {
        return;
      }
    } catch {
      // ignore storage failure
    }
    window.setTimeout(() => {
      setWelcomeOpen(true);
    }, 340);
  }, []);

  const handleSelectStructure = (structureId: BoxConfig['structure']) => {
    const meta = STRUCTURE_MAP[structureId];
    if (!meta) return;
    setBox((prev) => ({
      ...prev,
      structure: structureId,
      widthMm: meta.defaultDims.widthMm,
      depthMm: meta.defaultDims.depthMm,
      heightMm: meta.defaultDims.heightMm,
    }));
  };

  const ensureDesignSaved = useCallback(async (): Promise<string> => {
    const struct = STRUCTURE_MAP[box.structure];
    const palette = PALETTE_MAP[box.paperPalette];
    const res = await saveDesignSnapshot({
      id: currentDesignId,
      userId,
      title: box.boxTitle || struct?.name || '莫奈纸花匣',
      structure: box.structure,
      structureName: struct?.name || box.structure,
      dimensionsLabel: `${box.widthMm}×${box.depthMm}×${box.heightMm}mm`,
      stemCount: stems.length,
      estimatedCostYuan: analysis.marketCostYuan,
      paperHex: palette?.outerHex || '#76A49A',
      snapshot: {
        box,
        stems,
        presetId: activePresetId || undefined,
        pureBloomMode,
        atmosphere,
      },
    });
    setCurrentDesignId(res.design.id);
    setMetrics(res.metrics);
    await refreshServerState();
    return res.design.id;
  }, [
    activePresetId,
    analysis.marketCostYuan,
    atmosphere,
    box,
    currentDesignId,
    pureBloomMode,
    refreshServerState,
    stems,
    userId,
  ]);

  const handleManualSave = async () => {
    try {
      await ensureDesignSaved();
      showToast('当前花匣作品已归档至「档案」');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败');
    }
  };

  const openPayModal = (preferSku: 'single_unlock' | 'pack_5' = 'single_unlock') => {
    setSelectedSkuId(preferSku);
    setCheckout(null);
    setPayModalOpen(true);
  };

  const handleStartPayOrder = async (skuId: 'single_unlock' | 'pack_5') => {
    setCreatingOrder(true);
    try {
      const designId = await ensureDesignSaved();
      try {
        sessionStorage.setItem(
          'pf_checkout_draft',
          JSON.stringify({
            box,
            stems,
            atmosphere,
            pureBloomMode,
            activePresetId,
            designId,
          })
        );
      } catch {
        // ignore quota errors
      }
      const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
      const res = await createPayOrder({ userId, skuId, designId, isMobile });
      setCheckout(res.checkout);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建支付宝订单失败');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleUseQuotaUnlock = async () => {
    try {
      const designId = await ensureDesignSaved();
      const res = await unlockDesignWithQuota(userId, designId);
      setQuotaBalance(res.quotaBalance);
      setUnlockedDesignIds((prev) => (prev.includes(designId) ? prev : [...prev, designId]));
      setMetrics(res.metrics);
      setPayModalOpen(false);
      setIsRecipientGift(false);
      setUnboxOpen(true);
      showToast(`已抵扣 1 次灵感包额度解锁本匣（余 ${res.quotaBalance} 次），已为你开启立体火漆信封赠礼`);
      refreshServerState();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '抵扣失败');
    }
  };

  const capture3DStable = useCallback(() => stage3DRef.current?.captureDataUrl() || null, []);

  const handlePaymentConfirmed = useCallback(
    (data: { quotaBalance: number; designId: string | null; unlocked: boolean }) => {
      setQuotaBalance(data.quotaBalance);
      if (data.designId && data.unlocked) {
        setCurrentDesignId(data.designId);
        setUnlockedDesignIds((prev) =>
          prev.includes(data.designId!) ? prev : [...prev, data.designId!]
        );
      }
      setPayModalOpen(false);
      setCheckout(null);
      setIsRecipientGift(false);
      setUnboxOpen(true);
      refreshServerState();
      showToast('支付宝付款已确认！已为你开启立体火漆信封赠礼，明信片与 1:1 刀版均已解锁');
    },
    [refreshServerState, showToast]
  );

  const handlePayReturnVerified = useCallback(
    (data: { quotaBalance: number; designId: string | null; unlocked: boolean }) => {
      setQuotaBalance(data.quotaBalance);
      if (data.designId && data.unlocked) {
        setCurrentDesignId(data.designId);
        setUnlockedDesignIds((prev) =>
          prev.includes(data.designId!) ? prev : [...prev, data.designId!]
        );
      }
      refreshServerState();
    },
    [refreshServerState]
  );

  const handleRefundOrder = async (outTradeNo: string) => {
    try {
      const res = await refundPayOrder(outTradeNo);
      setQuotaBalance(res.quotaBalance);
      if (res.designId && !res.unlocked) {
        setUnlockedDesignIds((prev) => prev.filter((id) => id !== res.designId));
      }
      setMetrics(res.metrics);
      refreshServerState();
      showToast(
        res.refundConfirmed
          ? `订单 ${outTradeNo} 已原路退款并回收对应权益`
          : `退款申请已受理（单号 ${res.outRequestNo || ''}），请稍候点击「查询退款进度」确认`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '退款失败');
    }
  };

  const handleQueryOrderInDrawer = async (outTradeNo: string) => {
    try {
      const res = await queryPayOrderStatus(outTradeNo);
      refreshServerState();
      if (res.order.status === 'PAID' || res.businessState === 'PAID') {
        showToast(`订单 ${outTradeNo} 已核验付款入账，对应花匣交付物已解锁`);
      } else if (res.order.status === 'CLOSED' || res.businessState === 'CLOSED') {
        showToast(`订单 ${outTradeNo} 已关闭`);
      } else {
        showToast(`订单 ${outTradeNo} 当前待付款，尚未查到入账回执`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '查单失败');
    }
  };

  const handleCloseOrderInDrawer = async (outTradeNo: string) => {
    try {
      await closePayOrder(outTradeNo, '用户在订单中心手动关闭未支付交易');
      refreshServerState();
      showToast(`未支付订单 ${outTradeNo} 已关闭`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '关闭订单失败');
    }
  };

  const handleQueryRefundInDrawer = async (outTradeNo: string, outRequestNo: string) => {
    try {
      const res = await queryRefundOrderStatus(outTradeNo, outRequestNo);
      refreshServerState();
      showToast(
        res.refundSuccess
          ? `退款单 ${outRequestNo} 已确认退款成功（REFUND_SUCCESS）`
          : `退款单 ${outRequestNo} 当前状态：${res.refundStatus}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '退款查询失败');
    }
  };

  const handleLoadSavedDesign = (design: SavedDesignSummary) => {
    if (!design.snapshot) return;
    preChristmasRef.current = null;
    setBox({ ...design.snapshot.box });
    setStems(design.snapshot.stems.map((s) => ({ ...s })));
    if (typeof design.snapshot.pureBloomMode === 'boolean') {
      setPureBloomMode(design.snapshot.pureBloomMode);
    }
    if (design.snapshot.atmosphere) {
      setAtmosphere(design.snapshot.atmosphere);
    }
    setCurrentDesignId(design.id);
    setActivePresetId('');
    setIsCustomBouquet(true);
    setFoldProgress(1);
    showToast(`已从档案恢复《${design.title}》`);
  };

  const handleExportFloristRecipe = async () => {
    if (!isCurrentUnlocked) {
      openPayModal('single_unlock');
      return;
    }
    setExportBusy('recipe');
    try {
      await downloadFloristRecipePng(box, stems, pureBloomMode);
      showToast('已下载莫奈睡莲风「线下花店鲜花配方单」(.PNG)');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出失败');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportGiftPoster = async () => {
    if (!isCurrentUnlocked) {
      openPayModal('single_unlock');
      return;
    }
    setExportBusy('poster');
    try {
      const snap = stage3DRef.current?.captureDataUrl() || null;
      await downloadGiftPosterPng(box, stems, snap, pureBloomMode);
      showToast('已下载 3:4 莫奈杂志级「专属花礼海报」(.PNG)');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出失败');
    } finally {
      setExportBusy(null);
    }
  };

  const handleCopyGiftLink = async () => {
    try {
      const url = encodeGiftShareUrl({ box, stems, pureBloomMode, atmosphere });
      await navigator.clipboard.writeText(url);
      setCopiedGiftLink(true);
      showToast('专属火漆拆礼链接已复制，发给好友点开即可亲手启封');
      setTimeout(() => setCopiedGiftLink(false), 2600);
    } catch {
      showToast('复制链接失败');
    }
  };

  const handleCamPreset = (preset: CameraPreset) => {
    setActiveCamPreset(preset);
    stage3DRef.current?.setCameraPreset(preset);
    if (preset === 'flat') {
      setIsPlayingFold(false);
      setFoldProgress(0);
    } else if (preset === 'nameplate' && foldProgress < 0.95) {
      setIsPlayingFold(false);
      setFoldProgress(1);
    } else if (foldProgress < 0.25) {
      setFoldProgress(1);
    }
  };

  const openDossierAt = (tab: 'dieline' | 'recipe' | 'gift') => {
    setDossierTab(tab);
    setDossierOpen(true);
  };

  return (
    <div
      data-atmosphere={atmosphere}
      className="relative w-full max-w-full h-[100dvh] overflow-hidden select-none"
    >
      <OpeningCurtain
        playSignal={curtainSignal}
        holdOpen={holdCurtain}
        onOpened={handleCurtainOpened}
      />

      {/* 0. 全屏印象派四时氛围背景（零重复铺砖滤镜与零混合模式，全屏录屏 GPU 合成极轻） */}
      <div className="fixed inset-0 z-0 overflow-hidden contain-strict" aria-hidden="true">
        {ATMOSPHERE_META.filter((m) => m.id !== 'christmas').map((item) => (
          <img
            key={item.id}
            src={item.bg}
            alt=""
            loading={atmosphere === item.id ? 'eager' : 'lazy'}
            decoding="async"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
              atmosphere === item.id ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        {/* 巴黎圣诞冬夜沙龙油画背景层（深诺贝松绿 × 波尔多天鹅绒 × 暖金烛火散景，零纯黑！） */}
        <div
          className={`absolute inset-0 transition-opacity duration-700 ease-out ${
            atmosphere === 'christmas' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            background:
              'radial-gradient(circle at 60% 44%, rgba(246, 206, 134, 0.34) 0%, rgba(138, 42, 62, 0.42) 38%, rgba(30, 56, 46, 0.94) 76%, rgba(44, 24, 30, 0.98) 100%)',
          }}
        >
          <img
            src="/art/bg-dusk.jpg"
            alt=""
            loading={atmosphere === 'christmas' ? 'eager' : 'lazy'}
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover opacity-22"
          />
          {/* 柔和烛火金光散景圆晕（营造巴黎冬夜花店橱窗暖意） */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(circle at 18% 22%, rgba(252,226,164,0.22) 0%, transparent 18%), radial-gradient(circle at 82% 24%, rgba(245,198,128,0.24) 0%, transparent 22%), radial-gradient(circle at 76% 74%, rgba(196,68,94,0.24) 0%, transparent 26%), radial-gradient(circle at 28% 80%, rgba(236,192,118,0.18) 0%, transparent 20%)',
            }}
          />
        </div>
        {/* 左侧柔雾阅读轻纱（保障无框花体字清晰可读） */}
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-700"
          style={{ background: 'var(--monet-veil-left)' }}
        />
        {/* 3D 展台后方莫奈体积光晕（参考视频一蓝花楹氛围柔光） */}
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-700"
          style={{ background: 'var(--monet-halo)' }}
        />
      </div>

      {/* 1. 莫奈飘浮水彩花瓣层 */}
      <MonetPetalsLayer atmosphere={atmosphere} />

      {/* 2. 全视口透明 3D 折叠花匣核心舞台（无卡片边框，直接漂浮于莫奈莲池之上） */}
      <main
        className={`absolute inset-0 z-10 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pb-36 sm:pb-24 pt-24 sm:pt-6 lg:pt-4 ${
          coffretOpen ? 'md:pl-[396px] lg:pl-[430px]' : 'md:pl-[68px] lg:pl-[330px]'
        }`}
      >
        <div className="relative w-full h-full">
          <FoldStage3D
            ref={stage3DRef}
            box={box}
            stems={stems}
            foldProgress={foldProgress}
            pureBloomMode={pureBloomMode}
            atmosphere={atmosphere}
            autoRotate={autoRotate3D}
            interactive
            paused={
              welcomeOpen ||
              floraModalOpen ||
              galleryOpen ||
              unboxOpen ||
              soloFlowerOpen ||
              dossierOpen ||
              payModalOpen ||
              isPayReturnRoute
            }
            initialPreset={activeCamPreset}
          />
        </div>
      </main>

      {/* 角落真实水彩植物静物点缀（仅宽屏呈现，不遮挡操作区） */}
      <RococoProp
        name="flora"
        soft
        className="hidden xl:block fixed right-5 bottom-20 w-28 z-[15] opacity-90 rotate-6"
      />

      {/* 3. 最左侧复古洛可可银蓝徽章竖栏（移除全高实时 backdropFilter blur(16px)，彻底消除 PC 全屏 WebGL 每帧回读掉帧！） */}
      <aside
        aria-label="工坊功能竖栏"
        className="hidden md:flex fixed left-3 top-4 bottom-4 z-40 w-[52px] flex-col items-center justify-between py-3 rounded-full border transition-colors duration-500"
        style={{
          backgroundColor: 'var(--monet-rail-bg)',
          borderColor: 'var(--monet-border-strong)',
          boxShadow: '0 14px 36px -14px var(--monet-shadow)',
        }}
      >
        <div className="flex flex-col items-center gap-2">
          {/* 顶部微型丝带蝴蝶结徽记 */}
          <button
            type="button"
            onClick={() => {
              setCoffretOpen(false);
              setFloraModalOpen(false);
              setDossierOpen(false);
              setAiFloristOpen(false);
            }}
            title="回到全屏莫奈展台"
            className="w-9 h-9 rounded-full flex items-center justify-center mb-1 hover:scale-105 transition-transform cursor-pointer"
          >
            <img src="/art/prop-bow.webp" width={292} height={409} alt="纸花匣" decoding="async" className="w-8 h-8 object-contain cutout-prop-soft" />
          </button>

          {(
            [
              {
                id: 'stage',
                label: '展台',
                icon: Sparkles,
                active: !coffretOpen && !floraModalOpen && !dossierOpen && !aiFloristOpen,
                onClick: () => {
                  setCoffretOpen(false);
                  setFloraModalOpen(false);
                  setDossierOpen(false);
                  setAiFloristOpen(false);
                },
              },
              {
                id: 'ai',
                label: 'AI 配花',
                icon: Wand2,
                active: aiFloristOpen,
                onClick: () => setAiFloristOpen((v) => !v),
              },
              {
                id: 'coffret',
                label: '盒匣',
                icon: Box,
                active: coffretOpen,
                onClick: () => setCoffretOpen((v) => !v),
              },
              {
                id: 'flora',
                label: '插花',
                icon: Flower2,
                active: floraModalOpen,
                onClick: () => setFloraModalOpen(true),
              },
              {
                id: 'solo',
                label: '单花鉴赏',
                icon: Eye,
                active: soloFlowerOpen,
                onClick: () => setSoloFlowerOpen(true),
              },
              {
                id: 'postcard',
                label: '明信片',
                icon: Mail,
                active: dossierOpen,
                onClick: () => openDossierAt('gift'),
              },
              {
                id: 'shop',
                label: '花礼商品',
                icon: ShoppingBag,
                active: shopOpen,
                onClick: () => setShopOpen(true),
              },
              {
                id: 'gift',
                label: '火漆信封',
                icon: Gift,
                active: unboxOpen,
                onClick: () => {
                  setHasOpenedGift(true);
                  setIsRecipientGift(false);
                  setUnboxOpen(true);
                },
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-tour={item.id}
                onClick={item.onClick}
                title={item.label}
                aria-label={item.label}
                className={`group relative w-9 h-9 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                  item.active
                    ? 'bg-[#377068] text-white border-[#74A69C] shadow-sm scale-105'
                    : isDusk
                    ? 'bg-white/10 text-[#D6EFEA] border-white/20 hover:bg-white/20'
                    : 'bg-white/80 text-[#34645D] border-[#6B9C92]/35 hover:bg-white hover:text-[#1D3A37]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="pointer-events-none absolute left-12 px-2.5 py-1 rounded-full bg-[#224642]/92 text-[#F3FAF8] text-[11px] font-serif whitespace-nowrap opacity-0 translate-x-[-4px] group-hover:opacity-100 group-hover:translate-x-0 transition-all shadow">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-2 pt-2 border-t border-[#689990]/25">
          <button
            type="button"
            data-tour="gallery"
            onClick={() => openEternalGallery('public')}
            title="永恒花房 · 私人展柜与莫奈公共花廊"
            aria-label="永恒花房展柜与花廊"
            className={`group relative w-9 h-9 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
              galleryOpen
                ? 'bg-[#377068] text-white border-[#74A69C] shadow-sm scale-105'
                : isDusk
                ? 'bg-white/10 text-[#D6EFEA] border-white/20 hover:bg-white/20'
                : 'bg-white/80 text-[#34645D] border-[#6B9C92]/35 hover:bg-white'
            }`}
          >
            <Archive className="w-4 h-4" />
            {quotaBalance > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#5B8A7B] text-white text-[9px] flex items-center justify-center tabular-nums">
                {quotaBalance}
              </span>
            )}
            <span className="pointer-events-none absolute left-12 px-2.5 py-1 rounded-full bg-[#224642]/92 text-[#F3FAF8] text-[11px] font-serif whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow">
              展柜·花廊
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer('metrics')}
            title="Vibe Pay 商业实况"
            aria-label="Vibe Pay 商业实况"
            className={`group relative w-9 h-9 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
              isDusk
                ? 'bg-white/10 text-[#E5D3A8] border-white/20 hover:bg-white/20'
                : 'bg-white/80 text-[#45766E] border-[#6B9C92]/35 hover:bg-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span className="pointer-events-none absolute left-12 px-2.5 py-1 rounded-full bg-[#224642]/92 text-[#F3FAF8] text-[11px] font-serif whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow">
              实况
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCurtainSignal((n) => n + 1)}
            title="重播开场扉页"
            aria-label="重播开场扉页"
            className={`group relative w-9 h-9 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
              isDusk
                ? 'bg-white/10 text-[#D6EFEA] border-white/20 hover:bg-white/20'
                : 'bg-white/80 text-[#45766E] border-[#6B9C92]/35 hover:bg-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="pointer-events-none absolute left-12 px-2.5 py-1 rounded-full bg-[#224642]/92 text-[#F3FAF8] text-[11px] font-serif whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow">
              扉页
            </span>
          </button>
        </div>
      </aside>

      {/* 4. 左侧无框画册花体浮层（参考视频一 SYDNEY · Jacaranda Days 空气感排版，抽屉合上时浮现） */}
      <AnimatePresence>
        {!coffretOpen && (
          <motion.section
            key="frameless-editorial"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="fixed left-3 md:left-[84px] top-[calc(0.625rem+var(--pf-safe-top))] md:top-6 xl:top-10 bottom-28 md:bottom-[136px] lg:bottom-[104px] z-20 w-[calc(100vw-24px)] sm:w-[290px] lg:w-[320px] flex flex-col justify-between pointer-events-none"
          >
            {/* 顶部诗意刊头（严格预留右侧按钮安全区，360px QQ/微信内置浏览器也绝不与右上按钮撞车） */}
            <div className="space-y-1 sm:space-y-2 pointer-events-auto">
              <div
                className="font-editorial text-[8.5px] min-[420px]:text-[10px] sm:text-[11px] tracking-[0.08em] min-[420px]:tracking-[0.14em] sm:tracking-[0.24em] uppercase max-w-[calc(100vw-176px)] sm:max-w-none truncate"
                style={{ color: 'var(--monet-hero-sub)' }}
              >
                Giverny · Atelier de Pliage
              </div>

              <h1
                className="font-script text-[28px] min-[390px]:text-[32px] min-[430px]:text-[42px] sm:text-[58px] lg:text-[64px] leading-[0.9] font-normal -ml-0.5 sm:-ml-1 whitespace-nowrap max-w-[calc(100vw-168px)] sm:max-w-none"
                style={{ color: 'var(--monet-hero-ink)' }}
              >
                Papier Flora
              </h1>

              <div className="flex items-center flex-nowrap gap-1.5 sm:gap-2.5 pt-0.5 sm:pt-1">
                <span
                  className="font-serif text-[16px] min-[420px]:text-lg sm:text-2xl font-semibold tracking-[0.12em] sm:tracking-[0.24em] whitespace-nowrap shrink-0"
                  style={{ color: 'var(--monet-hero-ink)' }}
                >
                  纸花匣
                </span>
                <span
                  className="hidden xl:inline text-xs font-serif whitespace-nowrap shrink-0"
                  style={{ color: 'var(--monet-hero-sub)' }}
                >
                  {currentStructureMeta?.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCoffretOpen(true);
                    handleCamPreset('nameplate');
                    window.setTimeout(() => {
                      document.getElementById('pf-nameplate-title')?.focus();
                    }, 180);
                  }}
                  title="自定义 3D 盒身正面椭圆形烫金铭牌文字"
                  className="inline-flex items-center gap-0.5 sm:gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-serif border cursor-pointer active:scale-95 transition-all hover:opacity-100 whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: isDusk
                      ? 'rgba(22, 52, 56, 0.82)'
                      : 'rgba(252, 250, 245, 0.90)',
                    borderColor: 'var(--monet-border-strong)',
                    color: 'var(--monet-hero-ink)',
                  }}
                >
                  <span className="min-[420px]:hidden">✎ 刻字</span>
                  <span className="hidden min-[420px]:inline">✎ 盒身刻字</span>
                </button>
                <button
                  type="button"
                  data-tour="stage"
                  onClick={() => {
                    const order: BoxConfig['structure'][] = [
                      'hex_hatbox',
                      'arch_window',
                      'tote',
                      'popup_card',
                    ];
                    const nextId = order[(order.indexOf(box.structure) + 1) % order.length];
                    const nextMeta = STRUCTURE_MAP[nextId];
                    updateBox({
                      structure: nextId,
                      widthMm: nextMeta?.defaultDims.widthMm ?? box.widthMm,
                      depthMm: nextMeta?.defaultDims.depthMm ?? box.depthMm,
                      heightMm: nextMeta?.defaultDims.heightMm ?? box.heightMm,
                    });
                    showToast(`已切换为「${nextMeta?.name}」花器造型`);
                  }}
                  title="点击切换 4 款花器造型"
                  className="xl:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-serif border cursor-pointer active:scale-95 transition-transform whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: isDusk
                      ? 'rgba(22, 52, 56, 0.84)'
                      : 'rgba(252, 250, 245, 0.90)',
                    borderColor: 'var(--monet-border-strong)',
                    color: 'var(--monet-hero-ink)',
                  }}
                >
                  <span>
                    {box.structure === 'hex_hatbox'
                      ? '圆形抱抱桶'
                      : box.structure === 'arch_window'
                      ? '云朵花束'
                      : box.structure === 'tote'
                      ? '丝带花袋'
                      : '立体花卡'}
                  </span>
                  <span className="opacity-65 text-[10px]">⇄</span>
                </button>
              </div>

              <p
                className="hidden lg:block text-xs leading-[1.8] max-w-[272px] pt-1.5"
                style={{ color: 'var(--monet-hero-sub)' }}
              >
                {atmosphere === 'christmas'
                  ? '零碳不凋的巴黎圣诞纸花礼：红金花匣盛放诺贝松与冬青，可入藏玻璃展柜、寄出火漆信封或印双面明信片。'
                  : '永不凋谢的 3D 环保数字花礼 · AI 配花、双面花边明信片、可拆开火漆信封与私人玻璃展柜收藏。'}
              </p>

              {/* 移动端精简天光与圣诞主题切换（轻磨砂托底，放大花束时依然清晰可读） */}
              <div
                data-tour="atmosphere"
                className="inline-flex md:hidden items-center gap-2.5 mt-1.5 px-2.5 py-1 rounded-full backdrop-blur-none border shadow-2xs"
                style={{
                  backgroundColor: isDusk
                    ? 'rgba(22, 52, 56, 0.56)'
                    : 'rgba(252, 250, 245, 0.72)',
                  borderColor: 'var(--monet-border-strong)',
                }}
              >
                {ATMOSPHERE_META.map((mode) => {
                  const active = atmosphere === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => handleSelectAtmosphere(mode.id)}
                      className={`pb-0.5 text-[11px] font-serif border-b cursor-pointer ${
                        active ? 'font-semibold opacity-100' : 'opacity-72 border-transparent'
                      }`}
                      style={{
                        color: 'var(--monet-hero-ink)',
                        borderColor: active ? 'var(--monet-hero-ink)' : 'transparent',
                      }}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              {/* 移动端与竖屏平板 3D 触控手势微提示（轻柔底色托衬，压在花朵上依然清晰易读） */}
              <div className="flex lg:hidden pt-0.5 pointer-events-none select-none">
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] min-[420px]:text-[10.5px] font-serif border"
                  style={{
                    backgroundColor: isDusk
                      ? 'rgba(22, 52, 56, 0.56)'
                      : 'rgba(252, 250, 245, 0.74)',
                    borderColor: 'var(--monet-border)',
                    color: 'var(--monet-hero-sub)',
                  }}
                >
                  单指旋转 · 双指缩放平移 · 点右侧「牌」看字
                </span>
              </div>
            </div>

            {/* 中段极细无框目录触发链（1280px+ 桌面宽屏呈现，确保 768/1024 平板竖横屏左下色卡距底栏恒有充裕留白） */}
            <nav
              aria-label="工坊章节入口"
              className="hidden xl:flex flex-col gap-2.5 my-auto pointer-events-auto max-w-[264px]"
            >
              {[
                {
                  title: 'AI 花艺师定制',
                  sub: '① 一句话描述对象与预算 · 免费自动配花',
                  onClick: () => {
                    setHasCustomized(true);
                    setAiFloristOpen((v) => !v);
                  },
                },
                {
                  title: '永恒花房 · 展柜与花廊',
                  sub: '② 玻璃展柜零碳收藏 · 公共花廊点赞与留言',
                  onClick: () => openEternalGallery('public'),
                },
                {
                  title: '择匣与尺寸',
                  sub: `${box.widthMm}×${box.depthMm}×${box.heightMm}mm · 4 款器型与丝带`,
                  onClick: () => {
                    setHasCustomized(true);
                    setCoffretOpen(true);
                  },
                },
                {
                  title: '亲手插制花束',
                  sub: `已采 ${stems.length} 枝 · 27 种 3D 植物图鉴`,
                  onClick: () => {
                    setHasCustomized(true);
                    setFloraModalOpen(true);
                  },
                },
                {
                  title: '双面纪念明信片与花单',
                  sub: `莫奈/圣诞波浪明信片 · 照单买花省约 ¥${Math.max(88, Math.round(analysis.marketCostYuan * 1.4))}`,
                  onClick: () => openDossierAt('gift'),
                },
                {
                  title: '火漆立体信封赠礼',
                  sub: '③ 独立可拆开信封 · 写好寄语发给好友收花',
                  onClick: () => {
                    setHasOpenedGift(true);
                    setIsRecipientGift(false);
                    setUnboxOpen(true);
                  },
                },
              ].map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={item.onClick}
                  className="group text-left pb-2 border-b transition-all cursor-pointer"
                  style={{ borderColor: 'var(--monet-hero-rule)' }}
                >
                  <div
                    className="font-serif text-[15px] font-medium tracking-wide group-hover:translate-x-1 transition-transform"
                    style={{ color: 'var(--monet-hero-ink)' }}
                  >
                    {item.title}
                  </div>
                  <div
                    className="text-[11px] mt-0.5 tabular-nums opacity-85"
                    style={{ color: 'var(--monet-hero-sub)' }}
                  >
                    {item.sub}
                  </div>
                </button>
              ))}
            </nav>

            {/* 左下角：莫奈三时 + 巴黎圣诞氛围切换 & 主展台一键换纸色/丝带色票 */}
            <div data-tour="atmosphere" className="hidden md:block pointer-events-auto space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between max-w-[264px]">
                  <span
                    className="text-[10px] tracking-[0.22em] font-editorial uppercase"
                    style={{ color: 'var(--monet-hero-sub)' }}
                  >
                    {atmosphere === 'christmas' ? 'Noël à Paris · 圣诞氛围' : 'Lumière · 氛围主题'}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleChristmasBouquet}
                    className={`text-[10px] font-serif px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                      isShowingNoelPreset
                        ? 'bg-[#E4C27C]/22 border-[#E4C27C]/65 text-[#FDF6E9]'
                        : isDusk
                        ? 'bg-white/10 border-white/25 text-[#F6EFE2] hover:bg-white/20'
                        : 'bg-[#8E2840]/10 border-[#8E2840]/30 text-[#7A2036] hover:bg-[#8E2840]/18'
                    }`}
                    title={
                      isShowingNoelPreset
                        ? '切回莫奈睡莲青碧馆藏样匣'
                        : '保留当前花器，整套套用巴黎圣诞红金花束与纸材样匣（可撤销）'
                    }
                  >
                    {isShowingNoelPreset ? '切回莫奈样匣' : '套用圣诞样匣'}
                  </button>
                </div>
                <div className="flex items-center gap-4">
                  {ATMOSPHERE_META.map((mode) => {
                    const active = atmosphere === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => handleSelectAtmosphere(mode.id)}
                        className={`pb-1 text-xs font-serif transition-all cursor-pointer border-b-2 ${
                          active ? 'font-semibold opacity-100' : 'opacity-65 hover:opacity-100 border-transparent'
                        }`}
                        style={{
                          color: 'var(--monet-hero-ink)',
                          borderColor: active ? 'var(--monet-hero-ink)' : 'transparent',
                        }}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 主展台一键换纸材色票（7色含莫奈青碧与圣诞勃艮第条纹）+ 丝带色票（双行齐整排版） */}
              <div className="space-y-1.5">
                <div
                  className="text-[10px] tracking-[0.18em] font-editorial uppercase"
                  style={{ color: 'var(--monet-hero-sub)' }}
                >
                  Palette · 换纸色与丝带
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-[10px] font-serif w-7 shrink-0 opacity-80"
                    style={{ color: 'var(--monet-hero-sub)' }}
                  >
                    纸色
                  </span>
                  <div className="flex items-center gap-2">
                    {PAPER_PALETTES.map((p) => {
                      const active = box.paperPalette === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            updateBox({ paperPalette: p.id });
                            showToast(`已换纸色：${p.name}`);
                          }}
                          title={`纸材：${p.name}`}
                          aria-label={`切换纸材配色：${p.name}`}
                          className={`w-[18px] h-[18px] rounded-full border transition-transform cursor-pointer relative overflow-hidden ${
                            active
                              ? 'scale-120 ring-2 ring-offset-1 ring-[#E4C27C] border-white'
                              : 'border-white/75 opacity-85 hover:opacity-100 hover:scale-110'
                          }`}
                          style={{
                            background: p.stripeHex
                              ? `repeating-linear-gradient(90deg, ${p.outerHex} 0 4px, ${p.stripeHex} 4px 8px)`
                              : p.outerHex,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-[10px] font-serif w-7 shrink-0 opacity-80"
                    style={{ color: 'var(--monet-hero-sub)' }}
                  >
                    丝带
                  </span>
                  <div className="flex items-center gap-2.5">
                    {RIBBON_COLORS.map((r) => {
                      const active = box.ribbonColor === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            updateBox({ ribbonColor: r.id });
                            showToast(`已换丝带：${r.name}`);
                          }}
                          title={`丝带：${r.name}`}
                          aria-label={`切换丝带配色：${r.name}`}
                          className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                            active
                              ? 'scale-120 ring-2 ring-[#E4C27C] border-white'
                              : 'border-white/70 opacity-82 hover:opacity-100 hover:scale-115'
                          }`}
                          style={{ backgroundColor: r.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* 5. 可展开雾蓝洛可可蕾丝边花匣抽屉（精准复刻视频二 le coffret / Dossiers 抽屉与破框丝带剪刀） */}
      <AnimatePresence>
        {coffretOpen && (
          <motion.aside
            key="coffret-drawer"
            initial={{ opacity: 0, x: -32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -32 }}
            transition={{ type: 'spring', stiffness: 280, damping: 29 }}
            className="fixed left-3 md:left-[76px] top-[calc(0.625rem+var(--pf-safe-top))] bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:top-4 md:bottom-4 z-50 md:z-30 w-[calc(100vw-24px)] sm:w-[366px] max-w-[400px] coffret-drawer-shell rounded-2xl p-2 sm:p-2.5 flex flex-col overflow-visible"
          >
            {/* 真实水彩破框贴纸：右上角珍珠丝带蝴蝶结 + 左下角复古花艺剪 */}
            <RococoProp
              name="bow"
              className="hidden sm:block absolute -top-5 -right-6 w-20 z-40 rotate-6"
            />
            <RococoProp
              name="scissors"
              className="hidden sm:block absolute -bottom-4 -left-7 w-20 z-40 -rotate-12"
            />

            <div className="flex-1 flex flex-col monet-cotton-slip rounded-xl overflow-hidden">
              <div className="lace-border-top shrink-0" />

              {/* 抽屉刊头：纸匣定制 le coffret + 合上（移动端全宽居中不被顶栏遮挡，桌面端右侧留出蝴蝶结安全区） */}
              <div className="pl-4 pr-4 sm:pr-14 pt-2.5 pb-3 border-b border-[#5C8A82]/18 flex items-center justify-between bg-[#F2FAF7]/85">
                <div className="flex items-baseline gap-2">
                  <h2 className="font-serif text-base font-bold text-[#1D3A37]">盒匣工坊</h2>
                  <span className="font-script text-2xl text-[#447C73] leading-none">
                    le coffret
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCoffretOpen(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 hover:bg-white border border-[#5E8E85]/32 text-[11px] text-[#3B6660] font-serif cursor-pointer"
                >
                  <span>合上</span>
                  <X className="w-3 h-3" />
                </button>
              </div>

              {/* 可滚动参数区 */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
                {/* 复古回形针别着的微倾规格便签 */}
                <div className="relative rounded-xl bg-[#F1F8F6] border border-[#5E8E85]/26 px-3.5 py-2.5 -rotate-[0.8deg]">
                  <PaperclipPin className="w-3.5 h-7 absolute -top-3 right-3.5" />
                  <div className="flex items-center justify-between text-[11px] text-[#3A645E]">
                    <span className="font-serif font-semibold text-[#1D3A37]">
                      {currentStructureMeta?.name}
                    </span>
                    <span className="tabular-nums text-[#447C73]">
                      {box.widthMm}×{box.depthMm}×{box.heightMm} mm
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#567E78]">
                    <span>已插 {stems.length} 枝 · 饱满度 {analysis.fullnessPercent}%</span>
                    <span className="text-[#457263] tabular-nums">
                      自配约 ¥{analysis.marketCostYuan}
                    </span>
                  </div>
                </div>

                {/* 盒身正面烫印铭牌刻字（置顶显眼，输入即实时同步到 3D 花匣椭圆形铭牌！） */}
                <div className="space-y-2 rounded-xl bg-[#F6FBF9] border border-[#5C8A82]/24 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-serif font-semibold text-[#1D3A37]">
                      ✎ 盒身正面铭牌刻字
                    </span>
                    <span className="text-[10px] text-[#567E78]">实时同步 3D 盒身</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      id="pf-nameplate-title"
                      type="text"
                      maxLength={24}
                      value={box.boxTitle}
                      onChange={(e) => updateBox({ boxTitle: e.target.value })}
                      placeholder="主标题（如：致亲爱的你）"
                      className="px-2.5 py-1.5 rounded-lg border border-[#5C8A82]/28 bg-white text-xs text-[#1D3A37] focus:outline-none focus:border-[#377068]"
                    />
                    <input
                      type="text"
                      maxLength={36}
                      value={box.boxSubtitle}
                      onChange={(e) => updateBox({ boxSubtitle: e.target.value })}
                      placeholder="副标题（英文/日期/署名）"
                      className="px-2.5 py-1.5 rounded-lg border border-[#5C8A82]/28 bg-white text-xs text-[#1D3A37] focus:outline-none focus:border-[#377068]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { t: '致亲爱的你', s: 'Pour Toi · Forever' },
                      { t: '岁岁常欢愉', s: 'All the Best · 2026' },
                      { t: '生日快乐', s: 'Joyeux Anniversaire' },
                      { t: '圣诞快乐', s: 'Joyeux Noël · Paris' },
                    ].map((preset) => (
                      <button
                        key={preset.t}
                        type="button"
                        onClick={() => updateBox({ boxTitle: preset.t, boxSubtitle: preset.s })}
                        className="px-2 py-0.5 rounded-full bg-white hover:bg-[#E4F3EE] border border-[#5C8A82]/22 text-[10px] text-[#3B6660] font-serif cursor-pointer transition-colors"
                      >
                        {preset.t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 馆藏莫奈预设 */}
                <div className="space-y-2">
                  <div className="text-[11px] font-serif font-semibold text-[#3B6660]">
                    馆藏主题样匣
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ATELIER_PRESETS.map((preset) => {
                      const active = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className={`text-left px-2.5 py-2 rounded-lg border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#377068] text-white border-[#377068] shadow-xs'
                              : 'bg-white/85 hover:bg-[#E9F4F1] text-[#1D3A37] border-[#5C8A82]/20'
                          }`}
                        >
                          <div className="text-xs font-serif font-semibold truncate">
                            {preset.name}
                          </div>
                          <div
                            className={`text-[10px] truncate mt-0.5 ${
                              active ? 'text-white/80' : 'text-[#618A83]'
                            }`}
                          >
                            {preset.occasion}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 四种折叠纸盒结构 */}
                <div className="space-y-2">
                  <div className="text-[11px] font-serif font-semibold text-[#3B6660]">
                    立体结构（4 款）
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BOX_STRUCTURES.map((st) => {
                      const active = box.structure === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleSelectStructure(st.id)}
                          className={`text-left px-2.5 py-2 rounded-lg border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#E4F3EE] border-[#377068] text-[#1D3A37]'
                              : 'bg-white/85 border-[#5C8A82]/20 text-[#3B6660] hover:border-[#5C8A82]/45'
                          }`}
                        >
                          <div className="text-xs font-serif font-semibold text-[#1D3A37]">
                            {st.name}
                          </div>
                          <div className="text-[10px] text-[#618A83] mt-0.5">
                            {st.difficulty} · 约 {st.foldMinutes} 分钟
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 真实毫米尺寸滑块 */}
                <div className="space-y-2.5 pt-2 border-t border-[#5C8A82]/16">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-serif font-semibold text-[#3B6660]">真实毫米尺寸</span>
                      {currentStructureMeta &&
                        (box.widthMm !== currentStructureMeta.defaultDims.widthMm ||
                          box.depthMm !== currentStructureMeta.defaultDims.depthMm ||
                          box.heightMm !== currentStructureMeta.defaultDims.heightMm) && (
                          <button
                            type="button"
                            onClick={() => {
                              updateBox({
                                widthMm: currentStructureMeta.defaultDims.widthMm,
                                depthMm: currentStructureMeta.defaultDims.depthMm,
                                heightMm: currentStructureMeta.defaultDims.heightMm,
                              });
                              showToast(
                                `已恢复「${currentStructureMeta.name}」默认尺寸 (${currentStructureMeta.defaultDims.widthMm}×${currentStructureMeta.defaultDims.depthMm}×${currentStructureMeta.defaultDims.heightMm}mm)`
                              );
                            }}
                            className="px-1.5 py-0.5 rounded-full bg-[#FAF2E4] hover:bg-[#F2E3C6] text-[#835E24] text-[10px] font-serif border border-[#C9A45A]/35 cursor-pointer"
                          >
                            恢复默认
                          </button>
                        )}
                    </div>
                    <div className="flex gap-1">
                      {([250, 300, 350] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => updateBox({ paperGsm: g })}
                          className={`px-2 py-0.5 rounded-full text-[10px] cursor-pointer ${
                            box.paperGsm === g
                              ? 'bg-[#377068] text-white'
                              : 'bg-[#E9F4F1] text-[#476F69]'
                          }`}
                        >
                          {g}g
                        </button>
                      ))}
                    </div>
                  </div>

                  {(
                    [
                      ['盒宽 Width', 'widthMm', 100, 190],
                      ['进深 Depth', 'depthMm', 24, 150],
                      ['盒高 Height', 'heightMm', 110, 220],
                    ] as const
                  ).map(([label, field, min, max]) => (
                    <label key={field} className="block space-y-1 text-[11px] text-[#466E68]">
                      <div className="flex justify-between">
                        <span>{label}</span>
                        <span className="tabular-nums font-medium text-[#1D3A37]">
                          {box[field]} mm
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={box[field]}
                        onChange={(e) => updateBox({ [field]: Number(e.target.value) })}
                        className="w-full monet-slider"
                      />
                    </label>
                  ))}
                </div>

                {/* 艺术纸材与丝带色票 */}
                <div className="space-y-2.5 pt-2 border-t border-[#5C8A82]/16">
                  <div className="text-[11px] font-serif font-semibold text-[#3B6660]">
                    纸材与丝绒缎带
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PAPER_PALETTES.map((p) => {
                      const active = box.paperPalette === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => updateBox({ paperPalette: p.id })}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#E4F3EE] border-[#377068] text-[#1D3A37] font-medium'
                              : 'bg-white border-[#5C8A82]/22 text-[#466E68]'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-[#1D3A37]/15"
                            style={{
                              background: p.stripeHex
                                ? `repeating-linear-gradient(90deg, ${p.outerHex} 0 3px, ${p.stripeHex} 3px 6px)`
                                : p.outerHex,
                            }}
                          />
                          {p.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {RIBBON_COLORS.map((r) => {
                      const active = box.ribbonColor === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => updateBox({ ribbonColor: r.id })}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#377068] border-[#377068] text-white'
                              : 'bg-[#F3FAF8] border-[#5C8A82]/20 text-[#466E68]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/60"
                            style={{ backgroundColor: r.hex }}
                          />
                          {r.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* 底部复古 le coffret 铭牌页脚 */}
              <div className="px-4 py-2.5 bg-[#EFF8F5]/90 border-t border-[#5C8A82]/18 flex items-center justify-between text-[11px] text-[#4C756E]">
                <span className="font-script text-xl text-[#447C73] leading-none">le coffret</span>
                <div className="flex items-center gap-2">
                  {ATMOSPHERE_META.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectAtmosphere(m.id)}
                      title={`切换${m.label}氛围`}
                      className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                        atmosphere === m.id
                          ? 'scale-125 border-[#2D5F58] ring-2 ring-[#76A69C]/50'
                          : 'border-white/80 opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: m.swatch }}
                    />
                  ))}
                </div>
              </div>

              <div className="lace-border-bottom shrink-0" />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* 6. 右上角轻盈视角、器型一键切换与解锁浮岛（严格防 360px/640px/768px 与左上主标题撞车！） */}
      <div className="fixed top-[calc(0.625rem+var(--pf-safe-top))] lg:top-4 right-2.5 sm:right-5 z-30 flex items-center gap-1.5 sm:gap-2">
        {/* 四种真实花艺器型一键切换条（桌面宽屏 1280px+ 展示，避免 1024px 平板横屏拥挤） */}
        <div
          data-tour="vessel"
          className="hidden xl:flex items-center gap-0.5 px-1.5 py-1 rounded-full border backdrop-blur-none text-[11px] font-serif"
          style={{
            backgroundColor: isDusk ? 'rgba(22, 56, 60, 0.84)' : 'rgba(251, 250, 246, 0.88)',
            borderColor: 'var(--monet-border-strong)',
            boxShadow: '0 10px 26px -12px var(--monet-shadow)',
          }}
        >
          {(
            [
              ['hex_hatbox', '圆形抱抱桶'],
              ['arch_window', '云朵花束'],
              ['tote', '丝带花袋'],
              ['popup_card', '立体花卡'],
            ] as const
          ).map(([sid, label]) => (
            <button
              key={sid}
              type="button"
              onClick={() => {
                const sMeta = STRUCTURE_MAP[sid];
                updateBox({
                  structure: sid,
                  widthMm: sMeta?.defaultDims.widthMm ?? box.widthMm,
                  depthMm: sMeta?.defaultDims.depthMm ?? box.depthMm,
                  heightMm: sMeta?.defaultDims.heightMm ?? box.heightMm,
                });
                showToast(`已切换为「${sMeta?.name || label}」花器造型`);
              }}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                box.structure === sid
                  ? 'bg-[#356D65] text-white font-medium shadow-xs'
                  : isDusk
                  ? 'text-[#E6F6F2] hover:bg-white/15'
                  : 'text-[#386861] hover:bg-[#E2F2ED]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          className="hidden lg:flex items-center gap-0.5 px-1.5 py-1 rounded-full border backdrop-blur-none text-[11px]"
          style={{
            backgroundColor: isDusk ? 'rgba(22, 56, 60, 0.84)' : 'rgba(251, 250, 246, 0.86)',
            borderColor: 'var(--monet-border-strong)',
            boxShadow: '0 10px 26px -12px var(--monet-shadow)',
          }}
        >
          {(
            [
              ['threeQuarter', '3/4'],
              ['front', '正面'],
              ['nameplate', '铭牌'],
              ['top', '俯视'],
              ['flat', '展开'],
            ] as const
          ).map(([preset, label]) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleCamPreset(preset)}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                activeCamPreset === preset
                  ? 'bg-[#49867D] text-white font-medium'
                  : isDusk
                  ? 'text-[#E6F6F2] hover:bg-white/15'
                  : 'text-[#386861] hover:bg-[#E2F2ED]'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoRotate3D((v) => !v)}
            title="切换 360° 缓转"
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              autoRotate3D
                ? 'bg-[#377068] text-white'
                : isDusk
                ? 'text-[#D6EFEA] hover:bg-white/12'
                : 'text-[#386861] hover:bg-[#E2F2ED]'
            }`}
          >
            <RotateCw className={`w-3.5 h-3.5 ${autoRotate3D ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShopOpen(true)}
          title="查看花礼交付商品与价格套餐"
          className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border backdrop-blur-none text-xs font-serif transition-colors cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: isDusk ? 'rgba(24, 58, 62, 0.78)' : 'rgba(251, 250, 246, 0.86)',
            borderColor: 'var(--monet-border-strong)',
            color: isDusk ? '#F2F4FB' : '#1D3A37',
          }}
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#588A81]" />
          <span>商品套餐</span>
        </button>

        <button
          type="button"
          onClick={handleManualSave}
          title="保存当前花匣至档案"
          className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border backdrop-blur-none text-xs font-serif transition-colors cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: isDusk ? 'rgba(24, 58, 62, 0.78)' : 'rgba(251, 250, 246, 0.86)',
            borderColor: 'var(--monet-border-strong)',
            color: isDusk ? '#F2F4FB' : '#1D3A37',
          }}
        >
          <Save className="w-3.5 h-3.5 text-[#588A81]" />
          <span>归档</span>
        </button>

        <button
          type="button"
          onClick={handleToggleMusic}
          title={
            musicOn
              ? '关闭公版真实钢琴配乐'
              : '开启公版真实钢琴配乐（萨蒂 / 德彪西，随氛围切曲）'
          }
          aria-label={musicOn ? '关闭背景钢琴曲' : '开启背景钢琴曲'}
          className={`hidden sm:flex w-8 h-8 rounded-full border backdrop-blur-none items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs ${
            musicOn ? 'bg-[#356D65] text-white border-white/40' : ''
          }`}
          style={
            musicOn
              ? undefined
              : {
                  backgroundColor: isDusk ? 'rgba(24, 58, 62, 0.78)' : 'rgba(251, 250, 246, 0.86)',
                  borderColor: 'var(--monet-border-strong)',
                  color: isDusk ? '#E6F6F2' : '#356D65',
                }
          }
        >
          {musicOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setWelcomeOpen(true)}
          title="查看工坊迎宾导览与玩法说明"
          aria-label="打开迎宾导览"
          className="w-8 h-8 rounded-full border backdrop-blur-none flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs"
          style={{
            backgroundColor: isDusk ? 'rgba(24, 58, 62, 0.78)' : 'rgba(251, 250, 246, 0.86)',
            borderColor: 'var(--monet-border-strong)',
            color: isDusk ? '#E6F6F2' : '#356D65',
          }}
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* 支付宝馆藏封存徽章 + 破框停落雾蓝蝶 */}
        <div className="relative">
          <RococoProp
            name="butterfly"
            soft
            className="hidden sm:block absolute -top-4 -right-3 w-10 z-20 rotate-12"
          />
          <button
            type="button"
            data-tour="seal"
            onClick={() => (isCurrentUnlocked ? openDossierAt('gift') : openPayModal('single_unlock'))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium backdrop-blur-none border transition-all cursor-pointer whitespace-nowrap shadow-xs ${
              isCurrentUnlocked
                ? 'bg-[#E6F2ED]/92 border-[#6B9787]/45 text-[#2F5B4D]'
                : 'bg-[#356D65]/92 hover:bg-[#2A5953] border-white/40 text-white'
            }`}
          >
            {isCurrentUnlocked ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">已入馆藏 · 导出</span>
                <span className="sm:hidden">已入馆藏</span>
              </>
            ) : (
              <>
                <Lock className="w-3 h-3" />
                <span className="hidden sm:inline">封存此匣 · ¥0.99</span>
                <span className="sm:hidden">封存 · ¥0.99</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 桌面端右上角 3D 视角操作微说明（1024px+ 展示，平板竖屏走左侧触控手势提示） */}
      <div
        className="hidden lg:flex fixed right-4 top-[54px] z-20 items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-serif pointer-events-none select-none"
        style={{
          backgroundColor: isDusk ? 'rgba(20, 50, 54, 0.72)' : 'rgba(252, 250, 246, 0.80)',
          borderColor: 'var(--monet-border)',
          color: isDusk ? '#D8EFEA' : '#3C6962',
        }}
      >
        <span>左键旋转</span>
        <span className="opacity-45">·</span>
        <span>Shift/空格+左键或中键平移</span>
        <span className="opacity-45">·</span>
        <span>滚轮微距放大</span>
      </div>

      {/* 6.5 移动端与竖屏平板右侧 3D 操控胶囊（360–1023px 通用，打开盒匣或 AI 配花时自动退让绝不叠字） */}
      {!coffretOpen && !aiFloristOpen && (
        <>
          <div
            className="fixed right-2.5 sm:right-4 bottom-[calc(182px+env(safe-area-inset-bottom,0px))] md:bottom-[138px] z-20 flex lg:hidden flex-col items-center gap-0.5 p-1 rounded-full border shadow-xs"
            style={{
              backgroundColor: isDusk ? 'rgba(22, 56, 60, 0.86)' : 'rgba(252, 251, 248, 0.92)',
              borderColor: 'var(--monet-border-strong)',
            }}
            aria-label="移动端 3D 花匣操控胶囊"
          >
            <button
              type="button"
              onClick={handleToggleMusic}
              aria-label={musicOn ? '关闭背景钢琴曲' : '开启公版真实钢琴配乐'}
              title={musicOn ? '关闭背景钢琴曲' : '开启公版真实钢琴配乐（萨蒂 / 德彪西）'}
              className={`sm:hidden w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                musicOn
                  ? 'bg-[#356D65] text-white shadow-2xs'
                  : isDusk
                  ? 'text-[#E6F6F2] active:bg-white/20'
                  : 'text-[#2B5A53] active:bg-[#DFF0EA]'
              }`}
            >
              {musicOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <div
              className="sm:hidden w-4 h-px opacity-25"
              style={{ backgroundColor: isDusk ? '#D6EFEA' : '#5E8E85' }}
            />
            <button
              type="button"
              onClick={handleTogglePureBloom}
              aria-label={pureBloomMode ? '切换为带叶原枝' : '切换为纯花无叶'}
              title={pureBloomMode ? '纯花无叶（点此恢复带叶）' : '带叶原枝（点此切纯花）'}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                pureBloomMode
                  ? 'bg-[#C9788D] text-white shadow-2xs'
                  : isDusk
                  ? 'text-[#E6F6F2] active:bg-white/20'
                  : 'text-[#2B5A53] active:bg-[#DFF0EA]'
              }`}
            >
              {pureBloomMode ? <Scissors className="w-3.5 h-3.5" /> : <Leaf className="w-3.5 h-3.5" />}
            </button>
            <div
              className="w-4 h-px opacity-25"
              style={{ backgroundColor: isDusk ? '#D6EFEA' : '#5E8E85' }}
            />
            <button
              type="button"
              onClick={() => stage3DRef.current?.zoomBy(0.82)}
              aria-label="放大花束"
              title="放大花束（也可双指张开）"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isDusk
                  ? 'text-[#E6F6F2] active:bg-white/20'
                  : 'text-[#2B5A53] active:bg-[#DFF0EA]'
              }`}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => stage3DRef.current?.zoomBy(1.22)}
              aria-label="缩小花束"
              title="缩小花束（也可双指捏合）"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isDusk
                  ? 'text-[#E6F6F2] active:bg-white/20'
                  : 'text-[#2B5A53] active:bg-[#DFF0EA]'
              }`}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <div
              className="w-4 h-px opacity-25"
              style={{ backgroundColor: isDusk ? '#D6EFEA' : '#5E8E85' }}
            />
            <button
              type="button"
              onClick={() => setAutoRotate3D((v) => !v)}
              aria-label="切换 360° 自动缓转"
              title="切换 360° 自动缓转"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                autoRotate3D
                  ? 'bg-[#377068] text-white shadow-2xs'
                  : isDusk
                  ? 'text-[#D6EFEA] active:bg-white/20'
                  : 'text-[#386861] active:bg-[#DFF0EA]'
              }`}
            >
              <RotateCw className={`w-3.5 h-3.5 ${autoRotate3D ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => handleCamPreset(activeCamPreset === 'nameplate' ? 'threeQuarter' : 'nameplate')}
              aria-label="铭牌特写视角"
              title="一键放大看盒身铭牌"
              className={`w-8 h-8 rounded-full flex items-center justify-center text-[10.5px] font-serif font-semibold transition-colors cursor-pointer ${
                activeCamPreset === 'nameplate'
                  ? 'bg-[#377068] text-white shadow-2xs'
                  : isDusk
                  ? 'text-[#D6EFEA] active:bg-white/20'
                  : 'text-[#386861] active:bg-[#DFF0EA]'
              }`}
            >
              牌
            </button>
            <button
              type="button"
              onClick={() => handleCamPreset('threeQuarter')}
              aria-label="重置视角与缩放"
              title="重置视角"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isDusk
                  ? 'text-[#D6EFEA] active:bg-white/20'
                  : 'text-[#48756E] active:bg-[#DFF0EA]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 移动端专属工坊快捷栏（360–767px 严格 6 等分网格，窄屏图标+字上下排，绝不裁切「扉页」！） */}
          <nav
            aria-label="移动端工坊扩展功能栏"
            className="fixed bottom-[calc(124px+env(safe-area-inset-bottom,0px))] left-2.5 right-2.5 sm:left-3 sm:right-3 z-20 flex md:hidden justify-center pointer-events-none"
          >
            <div
              className="pointer-events-auto w-full max-w-[480px] grid grid-cols-6 gap-0.5 px-1.5 py-1 rounded-2xl min-[460px]:rounded-full border backdrop-blur-none shadow-xs"
              style={{
                backgroundColor: isDusk ? 'rgba(22, 56, 60, 0.80)' : 'rgba(251, 250, 246, 0.88)',
                borderColor: 'var(--monet-border-strong)',
              }}
            >
              {[
                {
                  id: 'solo',
                  label: '单花',
                  icon: Eye,
                  active: soloFlowerOpen,
                  badge: 0,
                  onClick: () => setSoloFlowerOpen(true),
                },
                {
                  id: 'shop',
                  label: '商品',
                  icon: ShoppingBag,
                  active: shopOpen,
                  badge: 0,
                  onClick: () => setShopOpen(true),
                },
                {
                  id: 'gallery',
                  label: '展柜',
                  icon: Compass,
                  active: galleryOpen,
                  badge: quotaBalance,
                  onClick: () => openEternalGallery('public'),
                },
                {
                  id: 'metrics',
                  label: '实况',
                  icon: BarChart3,
                  active: activeDrawer === 'metrics',
                  badge: 0,
                  onClick: () => setActiveDrawer('metrics'),
                },
                {
                  id: 'save',
                  label: '归档',
                  icon: Save,
                  active: false,
                  badge: 0,
                  onClick: handleManualSave,
                },
                {
                  id: 'curtain',
                  label: '扉页',
                  icon: BookOpen,
                  active: false,
                  badge: 0,
                  onClick: () => setCurtainSignal((n) => n + 1),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-tour={
                      item.id === 'solo' || item.id === 'shop' || item.id === 'gallery'
                        ? item.id
                        : undefined
                    }
                    onClick={item.onClick}
                    className={`relative min-w-0 flex flex-col min-[460px]:flex-row items-center justify-center gap-0.5 min-[460px]:gap-1 py-1 min-[460px]:py-1.5 px-0.5 rounded-xl min-[460px]:rounded-full text-[10px] min-[460px]:text-[11px] leading-none font-serif transition-colors cursor-pointer whitespace-nowrap ${
                      item.active
                        ? 'bg-[#377068] text-white font-medium shadow-2xs'
                        : isDusk
                        ? 'text-[#E6F6F2] active:bg-white/15'
                        : 'text-[#2B5A53] active:bg-[#E1F1EC]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 min-[460px]:w-3 min-[460px]:h-3 shrink-0" />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span className="absolute -top-0.5 right-1 w-3.5 h-3.5 rounded-full bg-[#5B8A7B] text-white text-[9px] flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </>
      )}

      {/* 6.8 桌面宽屏轻量化 4 步创作引导条（1280px+ 展示，避免 1024px 平板横屏与左下色卡拥挤） */}
      {!coffretOpen && journeyGuideVisible && (
        <div className="hidden xl:flex fixed bottom-[92px] left-3 right-3 md:pl-[74px] z-20 justify-center pointer-events-none">
          <div
            className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full border backdrop-blur-none text-[11px] font-serif shadow-2xs"
            style={{
              backgroundColor: isDusk ? 'rgba(20, 50, 54, 0.78)' : 'rgba(252, 250, 246, 0.88)',
              borderColor: 'var(--monet-border-strong)',
              color: isDusk ? '#E6F6F2' : '#2C5C55',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setHasCustomized(true);
                setAiFloristOpen(true);
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                hasCustomized
                  ? 'opacity-75'
                  : 'bg-[#356D65] text-white font-medium'
              }`}
            >
              <span>{hasCustomized ? '✓' : '①'}</span>
              <span>AI 定制</span>
            </button>
            <span className="opacity-35">→</span>
            <button
              type="button"
              onClick={() => openEternalGallery('public')}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                hasExploredGallery
                  ? 'opacity-75'
                  : hasCustomized
                  ? 'bg-[#356D65] text-white font-medium'
                  : 'hover:bg-[#E6F3EE]'
              }`}
            >
              <span>{hasExploredGallery ? '✓' : '②'}</span>
              <span>展柜·花廊</span>
            </button>
            <span className="opacity-35">→</span>
            <button
              type="button"
              onClick={() => {
                setHasOpenedGift(true);
                setIsRecipientGift(false);
                setUnboxOpen(true);
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                hasOpenedGift
                  ? 'opacity-75'
                  : hasExploredGallery
                  ? 'bg-[#356D65] text-white font-medium'
                  : 'hover:bg-[#E6F3EE]'
              }`}
            >
              <span>{hasOpenedGift ? '✓' : '③'}</span>
              <span>火漆信封赠礼</span>
            </button>
            <span className="opacity-35">→</span>
            <button
              type="button"
              onClick={() =>
                isCurrentUnlocked ? openDossierAt('dieline') : openPayModal('single_unlock')
              }
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                isCurrentUnlocked
                  ? 'bg-[#E6F2ED] text-[#2F5B4D] font-medium'
                  : hasOpenedGift
                  ? 'bg-[#8D2E46] text-white font-medium'
                  : 'hover:bg-[#E6F3EE]'
              }`}
            >
              <span>{isCurrentUnlocked ? '✓' : '④'}</span>
              <span>{isCurrentUnlocked ? '已封存·导出' : '¥0.99 封存'}</span>
            </button>
            <span className="w-px h-3 bg-current opacity-20 mx-0.5" />
            <button
              type="button"
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
              className="px-2 py-0.5 rounded-full bg-[#FBF4E2] text-[#7A581D] hover:bg-[#F3E5C2] text-[10px] cursor-pointer"
            >
              手把手指引
            </button>
            <button
              type="button"
              onClick={() => setJourneyGuideVisible(false)}
              aria-label="收起引导条"
              className="w-4 h-4 rounded-full flex items-center justify-center opacity-55 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* 7. 底部居中悬浮洛可可蕾丝边折叠控制栏（全设备自适应：360/430/480 手机双行舒展、768 平板稳居中、1024+ 桌面单行） */}
      <div
        className={`fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-5 left-2 right-2 sm:left-3 sm:right-3 z-30 flex justify-center pointer-events-none transition-all duration-500 ${
          coffretOpen ? 'md:pl-[396px] lg:pl-[430px]' : 'md:pl-[74px]'
        }`}
      >
        <div className="relative pointer-events-auto w-full max-w-[540px] md:max-w-[620px] lg:max-w-[770px] rococo-lace-bar rounded-2xl overflow-visible">
          {/* 顶部微荷叶蕾丝花边 */}
          <div className="lace-border-top -mt-[9px] rounded-t-2xl pointer-events-none" />

          {/* 桌面宽屏标志性破框物件：右上蘸水笔 + 右下复古怀表（仅 xl 以上显示，绝不挤占手机和平板宽度） */}
          <RococoProp
            name="pen"
            soft
            className="hidden xl:block absolute -top-9 -right-1 w-11 z-30 rotate-[44deg]"
          />
          <RococoProp
            name="watch"
            soft
            className="hidden xl:block absolute -bottom-3 -right-7 w-14 z-30 rotate-6"
          />

          <div className="px-2.5 min-[420px]:px-3.5 lg:px-5 py-2 lg:py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 lg:gap-4">
            {/* 左侧：一键折展播放 + 实时折叠角度滑块 */}
            <div
              data-tour="fold"
              className="flex items-center gap-2.5 flex-1 min-w-0 w-full lg:w-auto"
            >
              <button
                type="button"
                onClick={() => {
                  const willPlay = !isPlayingFold;
                  if (willPlay && activeCamPreset === 'flat') {
                    setActiveCamPreset('threeQuarter');
                    stage3DRef.current?.setCameraPreset('threeQuarter');
                  }
                  setIsPlayingFold(willPlay);
                }}
                aria-label={isPlayingFold ? '暂停折叠演示' : '演示平面到立体折叠'}
                className="w-8 h-8 rounded-full bg-[#377068] hover:bg-[#295952] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-xs"
              >
                {isPlayingFold ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[10px] text-[#4D756E] mb-1">
                  <span className="font-serif">平面刀版 ↔ 立体花匣</span>
                  <span className="tabular-nums font-medium text-[#1D3A37]">
                    {Math.round(foldProgress * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(foldProgress * 100)}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value) / 100;
                    setIsPlayingFold(false);
                    setFoldProgress(nextVal);
                    if (nextVal > 0.25 && activeCamPreset === 'flat') {
                      setActiveCamPreset('threeQuarter');
                      stage3DRef.current?.setCameraPreset('threeQuarter');
                    }
                  }}
                  aria-label="纸盒折叠进度"
                  className="w-full monet-slider block"
                />
              </div>
            </div>

            {/* 右侧：快捷功能按钮（360px 零溢出、420–480px 大屏手机舒展大触控区、768px 平板与 1024+ 桌面优雅单行） */}
            <div className="flex items-center justify-between lg:justify-end gap-1 min-[420px]:gap-1.5 w-full lg:w-auto min-w-0 shrink-0 pr-0 xl:pr-8">
              <button
                type="button"
                data-tour="coffret"
                onClick={() => setCoffretOpen((v) => !v)}
                className={`md:hidden px-2 min-[420px]:px-3 py-1.5 rounded-full text-[11px] min-[420px]:text-xs font-serif border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  coffretOpen
                    ? 'bg-[#377068] text-white border-[#377068]'
                    : 'bg-[#EBF5F2] text-[#1D3A37] border-[#5E8E85]/30'
                }`}
              >
                盒匣
              </button>

              <button
                type="button"
                data-tour="ai"
                onClick={() => {
                  setHasCustomized(true);
                  setAiFloristOpen((v) => !v);
                }}
                title="AI 花艺师：一句话描述送礼对象、预算与风格，自动完成配花与选匣"
                className={`inline-flex items-center gap-0.5 min-[420px]:gap-1 px-2 min-[420px]:px-3 lg:px-2.5 py-1.5 rounded-full border text-[11px] min-[420px]:text-xs font-serif transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  aiFloristOpen
                    ? 'bg-[#2C5F58] text-white border-[#2C5F58] shadow-xs'
                    : 'bg-gradient-to-r from-[#F6EFE2] to-[#EEF7F4] hover:from-[#F2E5CE] hover:to-[#E1F1EC] border-[#B69B66]/45 text-[#1D3A37]'
                }`}
              >
                <Wand2 className={`w-3 h-3 shrink-0 ${aiFloristOpen ? 'text-[#F3D79B]' : 'text-[#8B6B2E]'}`} />
                <span>AI配花</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePureBloom}
                title="一键在「枝叶自然」与「纯花无叶」花束之间切换"
                className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-xs font-serif transition-colors cursor-pointer whitespace-nowrap ${
                  pureBloomMode
                    ? 'bg-[#C9788D] text-white border-[#B56077] shadow-xs'
                    : 'bg-white/90 hover:bg-[#EBF5F2] border-[#5E8E85]/30 text-[#2C5E57]'
                }`}
              >
                {pureBloomMode ? (
                  <>
                    <Scissors className="w-3 h-3" />
                    <span>纯花无叶</span>
                  </>
                ) : (
                  <>
                    <Leaf className="w-3 h-3 text-[#447C73]" />
                    <span>带叶原枝</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-tour="flora"
                onClick={() => setFloraModalOpen(true)}
                className="inline-flex items-center gap-0.5 min-[420px]:gap-1 px-2 min-[420px]:px-3 py-1.5 rounded-full bg-[#EBF5F2] hover:bg-[#D9ECE7] border border-[#5E8E85]/30 text-[#1D3A37] text-[11px] min-[420px]:text-xs font-serif transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Flower2 className="w-3 h-3 min-[420px]:w-3.5 min-[420px]:h-3.5 text-[#447C73] shrink-0" />
                <span className="min-[420px]:hidden">插花{stems.length}</span>
                <span className="hidden min-[420px]:inline">插花 ({stems.length})</span>
              </button>

              <button
                type="button"
                data-tour="postcard"
                onClick={() => openDossierAt('gift')}
                className="inline-flex items-center gap-0.5 min-[420px]:gap-1 px-2 min-[420px]:px-3.5 py-1.5 rounded-full bg-[#356D65] hover:bg-[#285650] text-white text-[11px] min-[420px]:text-xs font-serif transition-colors cursor-pointer whitespace-nowrap shadow-xs shrink-0"
              >
                <Mail className="w-3 h-3 min-[420px]:w-3.5 min-[420px]:h-3.5 shrink-0" />
                <span>明信片</span>
              </button>

              <button
                type="button"
                data-tour="gift"
                onClick={() => {
                  setHasOpenedGift(true);
                  setIsRecipientGift(false);
                  setUnboxOpen(true);
                }}
                aria-label="火漆立体信封赠礼"
                title="装进可打开的火漆信封发给好友（与明信片分开）"
                className="w-7 h-7 min-[420px]:w-8 min-[420px]:h-8 rounded-full bg-[#F7EFF3] hover:bg-[#EFE0E8] border border-[#CE9EAD]/45 text-[#7F4A60] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Gift className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 7.5 AI 花艺师一句话定制悬浮纸笺（Atelier IA -> 顺滑串联支付宝解锁闭环） */}
      <AiFloristPopover
        open={aiFloristOpen}
        box={box}
        isDarkStage={isDusk}
        coffretOpen={coffretOpen}
        initialPrompt={initialAiPrompt}
        unlocked={isCurrentUnlocked}
        quotaBalance={quotaBalance}
        onApplyDesign={handleApplyAiFlorist}
        onRequestUnlock={() => openPayModal('single_unlock')}
        onOpenDossier={(tab = 'dieline') => openDossierAt(tab)}
        onClose={() => setAiFloristOpen(false)}
      />

      {/* 8. 雾蓝水彩插花工坊弹窗（Fleurs） */}
      <AnimatePresence>
        {floraModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFloraModalOpen(false)}
            className="fixed inset-0 z-[72] flex items-center justify-center p-3 sm:p-6 bg-[#1B3B3A]/62 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-6xl max-h-[90vh] scrapbook-canvas-board rounded-2xl overflow-visible my-auto"
            >
              <BotanicalLineWatermark className="absolute left-4 bottom-2 w-72 h-72 text-white/28" />
              <RococoProp name="flora" className="hidden sm:block absolute -top-9 -left-9 w-22 z-30 -rotate-12" />
              <RococoProp name="butterfly" className="hidden sm:block absolute -top-5 right-20 w-14 z-30 rotate-12" />

              <div className="relative z-20 px-4 sm:px-7 sm:pl-14 pt-4 pb-3 flex items-center justify-between gap-2.5">
                <div className="monet-cotton-slip rounded-lg px-3 sm:px-4 py-1.5 -rotate-1 flex items-baseline gap-2 shrink-0">
                  <span className="font-serif text-base sm:text-lg font-bold text-[#1D3A37] whitespace-nowrap">莫奈花艺案</span>
                  <span className="hidden sm:inline font-script text-2xl text-[#447C73] leading-none whitespace-nowrap">
                    Atelier Fleurs
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFloraModalOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-white/88 hover:bg-white text-[#1D3A37] border border-[#5E8E85]/35 text-xs font-serif cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>回到 3D 展台</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative z-20 px-5 sm:px-7 pb-6 pt-1 max-h-[calc(90vh-70px)] overflow-y-auto">
                <BotanicalStage
                  box={box}
                  stems={stems}
                  atmosphere={atmosphere}
                  pureBloomMode={pureBloomMode}
                  onChangeStems={handleUserChangeStems}
                  onTogglePureBloom={handleTogglePureBloom}
                  onDisablePureBloom={handleDisablePureBloom}
                  onAdjustBoxWidth={(nextWidthMm, label) => {
                    const prevW = box.widthMm;
                    if (nextWidthMm === prevW) return;
                    updateBox({ widthMm: nextWidthMm });
                    showToast(
                      label || `盒口宽度已调整：${prevW}mm → ${nextWidthMm}mm`,
                      {
                        label: '撤销',
                        onClick: () => {
                          updateBox({ widthMm: prevW });
                          showToast(`已撤回，恢复盒口宽度 ${prevW}mm`);
                        },
                      }
                    );
                  }}
                  onInspectSoloFlower={(botanicalId) => {
                    setFloraModalOpen(false);
                    setSoloFlowerId(botanicalId);
                    setSoloFlowerOpen(true);
                  }}
                  onNotify={showToast}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 9. 雾蓝洛可可拼贴手账弹窗（1:1 刀版 + 线下花店配方 + 高清莫奈纪念明信片） */}
      <ScrapbookDossierModal
        open={dossierOpen}
        initialTab={dossierTab}
        box={box}
        stems={stems}
        pureBloomMode={pureBloomMode}
        atmosphere={atmosphere}
        capture3D={capture3DStable}
        unlocked={isCurrentUnlocked}
        copiedGiftLink={copiedGiftLink}
        exportBusy={exportBusy}
        onClose={() => setDossierOpen(false)}
        onRequestUnlock={() => openPayModal('single_unlock')}
        onExportFloristRecipe={handleExportFloristRecipe}
        onExportGiftPoster={handleExportGiftPoster}
        onCopyGiftLink={handleCopyGiftLink}
        onOpenUnboxCeremony={() => {
          setIsRecipientGift(false);
          setUnboxOpen(true);
        }}
        onUpdateBox={updateBox}
        onNotify={showToast}
      />

      {/* 10. 赠礼剧场：可选「可拆开的火漆立体信封」或「双面波浪纪念明信片」两种形式 */}
      <UnboxCeremonyModal
        open={unboxOpen}
        box={box}
        stems={stems}
        pureBloomMode={pureBloomMode}
        atmosphere={atmosphere}
        isRecipientMode={isRecipientGift}
        unlocked={isCurrentUnlocked}
        captureStage3D={capture3DStable}
        onRequestUnlock={() => {
          setUnboxOpen(false);
          openPayModal('single_unlock');
        }}
        onUpdateBox={updateBox}
        onSaveToCabinet={handleManualSave}
        onOpenPostcardStudio={() => openDossierAt('gift')}
        onClose={() => setUnboxOpen(false)}
        onNotify={showToast}
      />

      {/* 11. 莫奈 3D 单花标本特写鉴赏室（支持带叶原枝 / 净茎去叶切换，360° 观赏并一键插入花匣） */}
      <SoloFlowerStudioModal
        open={soloFlowerOpen}
        activeBotanicalId={soloFlowerId}
        withLeaves={soloWithLeaves}
        atmosphere={atmosphere}
        onSelectBotanical={setSoloFlowerId}
        onChangeWithLeaves={setSoloWithLeaves}
        onAddToBox={(botanicalId, withLeaves) => {
          const meta = BOTANICAL_MAP[botanicalId];
          if (!meta) return;
          const isPureFoliage = meta.category === 'foliage' && botanicalId !== 'golden_wheat';
          const needRestoreLeaves = pureBloomMode && (withLeaves || isPureFoliage);
          if (needRestoreLeaves) {
            setPureBloomMode(false);
          }
          preChristmasRef.current = null;
          setActivePresetId('');
          setIsCustomBouquet(true);
          setHasCustomized(true);
          setStems((prev) => {
            const same = prev.filter((s) => s.botanicalId === botanicalId);
            const avgX =
              same.length > 0 ? same.reduce((acc, s) => acc + s.x, 0) / same.length : 0;
            const side = same.length === 0 ? (prev.length % 2 === 0 ? -1 : 1) : avgX >= 0 ? -1 : 1;
            const spreadX = side * (0.26 + (same.length % 3) * 0.14);
            const baseY =
              (meta.category === 'foliage' ? 0.86 : meta.category === 'accent' ? 0.72 : 0.46) +
              (same.length % 2 === 0 ? 0.04 : -0.05);
            return [
              ...prev,
              {
                uid: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
                botanicalId,
                x: Number(Math.max(-0.82, Math.min(0.82, spreadX)).toFixed(2)),
                y: Number(Math.max(0.34, Math.min(0.96, baseY)).toFixed(2)),
                layer: meta.defaultLayer,
                angleDeg: Math.round(spreadX * 24),
                scale: 1,
                flipX: spreadX > 0.1,
                withLeaves: isPureFoliage ? true : withLeaves,
              },
            ];
          });
          showToast(
            needRestoreLeaves
              ? `已采摘《${meta.name}》插进花匣，并自动切回「带叶原枝」完整呈现枝叶`
              : `已采摘一枝《${meta.name}》（${withLeaves ? '带叶原枝' : '净茎去叶'}）插进当前 3D 花匣`
          );
        }}
        onClose={() => setSoloFlowerOpen(false)}
      />

      {/* 11.5 花礼交付商品橱窗（Boutique） */}
      <ShopCatalogModal
        open={shopOpen}
        skus={skus}
        currentBox={box}
        stemCount={stems.length}
        marketCostYuan={analysis.marketCostYuan}
        quotaBalance={quotaBalance}
        onSelectStructure={(sid) => {
          handleSelectStructure(sid);
          showToast(`已切换花器结构：${STRUCTURE_MAP[sid]?.name || sid}`);
        }}
        onChooseSkuToPay={(skuId) => {
          setShopOpen(false);
          openPayModal(skuId);
        }}
        onClose={() => setShopOpen(false)}
      />

      {/* 12. 支付宝 Vibe Pay 收银台 */}
      <PayModal
        open={payModalOpen}
        skus={skus}
        selectedSkuId={selectedSkuId}
        onSelectSku={setSelectedSkuId}
        quotaBalance={quotaBalance}
        payMode={payMode}
        checkout={checkout}
        creatingOrder={creatingOrder}
        onStartOrder={handleStartPayOrder}
        onUseQuota={handleUseQuotaUnlock}
        onPaymentConfirmed={handlePaymentConfirmed}
        onOrderClosed={() => {
          setCheckout(null);
          refreshServerState();
          showToast('未支付订单已向支付宝网关申请关闭');
        }}
        onClose={() => setPayModalOpen(false)}
      />

      {/* 12.5 AI 网页应用收款同步回跳结果页（GET /pay/return，核验入账后优先呈现立体火漆信封赠礼与莫奈明信片） */}
      {isPayReturnRoute && (
        <PayReturnOverlay
          userId={userId}
          box={box}
          stems={stems}
          pureBloomMode={pureBloomMode}
          atmosphere={atmosphere}
          capture3D={capture3DStable}
          copiedGiftLink={copiedGiftLink}
          onUpdateBox={updateBox}
          onOpenDossier={(tab = 'dieline') => openDossierAt(tab)}
          onOpenUnboxCeremony={() => {
            setIsRecipientGift(false);
            setUnboxOpen(true);
          }}
          onCopyGiftLink={handleCopyGiftLink}
          onNotify={showToast}
          onPaymentVerified={handlePayReturnVerified}
          onBackToStudio={() => {
            window.history.replaceState({}, '', '/');
            setIsPayReturnRoute(false);
          }}
        />
      )}

      {/* 12. 档案与商业实况雾蓝蕾丝抽屉 */}
      <DrawerPanels
        activeDrawer={activeDrawer}
        onClose={() => setActiveDrawer(null)}
        designs={savedDesigns}
        orders={orders}
        metrics={metrics}
        payMode={payMode}
        quotaBalance={quotaBalance}
        onLoadDesign={handleLoadSavedDesign}
        onRefundOrder={handleRefundOrder}
        onQueryOrder={handleQueryOrderInDrawer}
        onCloseOrder={handleCloseOrderInDrawer}
        onQueryRefund={handleQueryRefundInDrawer}
      />

      {/* 13. 永恒花房（私人玻璃展柜 + 莫奈公共花廊：真实点赞、留言祝福、零碳认证与一键搬上展台） */}
      <EternalGalleryModal
        open={galleryOpen}
        initialTab={galleryTab}
        userId={userId}
        box={box}
        stems={stems}
        atmosphere={atmosphere}
        pureBloomMode={pureBloomMode}
        isCurrentUnlocked={isCurrentUnlocked}
        quotaBalance={quotaBalance}
        savedDesigns={savedDesigns}
        capture3D={capture3DStable}
        onLoadExhibitToStage={handleLoadExhibitToStage}
        onLoadSavedDesign={handleLoadSavedDesign}
        onArchiveCurrent={handleManualSave}
        onRequestSeal={() => openPayModal('single_unlock')}
        onOpenOrdersDrawer={() => setActiveDrawer('archive')}
        onNotify={showToast}
        onClose={() => setGalleryOpen(false)}
      />

      {/* 14. 首次入馆法式海报迎宾卡（首次须进入 9 步新手教程；走完后误触可随时跳过关闭） */}
      <WelcomeGuideCard
        open={welcomeOpen}
        allowSkip={hasCompletedTour}
        onStartTour={() => {
          setWelcomeOpen(false);
          setCoffretOpen(false);
          setTourStep(0);
          setTourOpen(true);
        }}
        onClose={() => setWelcomeOpen(false)}
      />

      {/* 15. 完整 9 步场景内聚光灯新手教程（首次走完方可开始；已过一遍后再误触支持随时跳过） */}
      <StageTourCoach
        open={tourOpen}
        step={tourStep}
        allowSkip={hasCompletedTour}
        onStepChange={setTourStep}
        onSkip={() => setTourOpen(false)}
        onComplete={() => {
          setTourOpen(false);
          setHasCompletedTour(true);
          try {
            localStorage.setItem('pf_tour_completed', '1');
            sessionStorage.setItem('pf_welcome_seen', '1');
          } catch {
            // ignore storage failure
          }
          showToast('新手教程已完成！现在可以自由定制你的第一匣花礼啦');
        }}
      />

      {/* 轻盈雾蓝棉纸 Toast（支持手滑套用样匣/清空花束后一键撤销） */}
      <AnimatePresence>
        {toastState && (
          <motion.div
            key={toastState.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="fixed bottom-[168px] md:bottom-auto md:top-16 left-1/2 -translate-x-1/2 z-[110] px-4 py-2 rounded-full bg-[#2A5A54]/96 text-[#F3FAF8] text-xs font-serif border border-white/25 shadow-lg max-w-[90vw] flex items-center gap-2.5 text-center backdrop-blur-none"
          >
            <span>{toastState.message}</span>
            {toastState.actionLabel && toastState.onAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toastState.onAction;
                  setToastState(null);
                  fn?.();
                }}
                className="px-2.5 py-0.5 rounded-full bg-[#E8D09C] hover:bg-[#F3DFB4] text-[#1D3A37] font-semibold text-[11px] shrink-0 cursor-pointer transition-colors"
              >
                {toastState.actionLabel}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default App;
