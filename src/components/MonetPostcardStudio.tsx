import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Download, Lock, RefreshCw, Repeat2, Sparkles } from 'lucide-react';
import type { AtmosphereMode, BoxConfig, FlowerStemPlacement } from '../types';
import { analyzeBouquet } from '../engine/botanicals';
import {
  downloadMonetPostcardPng,
  generateMonetPostcardDataUrl,
  POSTCARD_STYLES,
  type PostcardSide,
  type PostcardStyleId,
} from '../engine/exporters';

interface MonetPostcardStudioProps {
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  pureBloomMode?: boolean;
  atmosphere?: AtmosphereMode;
  capture3D: () => string | null;
  unlocked?: boolean;
  editable?: boolean;
  compact?: boolean;
  autoRefreshTrigger?: number | string;
  onUpdateBox?: (patch: Partial<BoxConfig>) => void;
  onRequestUnlock?: () => void;
  onNotify: (msg: string) => void;
}

function defaultStyleForAtmosphere(atmosphere: AtmosphereMode): PostcardStyleId {
  if (atmosphere === 'christmas' || atmosphere === 'dusk') return 'paris_nocturne';
  if (atmosphere === 'golden') return 'provence_herbarium';
  return 'giverny_atelier';
}

export function MonetPostcardStudio({
  box,
  stems,
  pureBloomMode = false,
  atmosphere = 'morning',
  capture3D,
  unlocked = true,
  editable = true,
  compact = false,
  autoRefreshTrigger,
  onUpdateBox,
  onRequestUnlock,
  onNotify,
}: MonetPostcardStudioProps) {
  const [selectedStyle, setSelectedStyle] = useState<PostcardStyleId>(() => {
    if (typeof window !== 'undefined') {
      const s = new URLSearchParams(window.location.search).get('cardStyle');
      if (s === 'giverny_atelier' || s === 'paris_nocturne' || s === 'provence_herbarium') {
        return s;
      }
    }
    return defaultStyleForAtmosphere(atmosphere);
  });
  const [side, setSide] = useState<PostcardSide>(() => {
    if (typeof window !== 'undefined') {
      const sd = new URLSearchParams(window.location.search).get('cardSide');
      if (sd === 'back') return 'back';
    }
    return 'front';
  });
  const [frontUrl, setFrontUrl] = useState<string | null>(null);
  const [backUrl, setBackUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [saving, setSaving] = useState(false);
  const [snapshotTick, setSnapshotTick] = useState(0);

  const capture3DRef = useRef(capture3D);
  capture3DRef.current = capture3D;
  const snapCacheRef = useRef<{ key: string; url: string | null }>({ key: '', url: null });
  const frontRenderIdRef = useRef(0);
  const backRenderIdRef = useRef(0);

  const analysis = useMemo(() => analyzeBouquet(box, stems), [box, stems]);
  const activeStyleMeta = POSTCARD_STYLES.find((s) => s.id === selectedStyle) || POSTCARD_STYLES[0];

  const visual3DKey = useMemo(
    () =>
      [
        box.structure,
        box.paperPalette,
        box.ribbonColor,
        box.boxTitle,
        box.boxSubtitle,
        box.widthMm,
        box.depthMm,
        box.heightMm,
        atmosphere,
        pureBloomMode ? '1' : '0',
        stems.map((s) => `${s.botanicalId}:${s.withLeaves === false ? '0' : '1'}`).join(','),
        snapshotTick,
        autoRefreshTrigger ?? '',
      ].join('|'),
    [
      atmosphere,
      autoRefreshTrigger,
      box.boxSubtitle,
      box.boxTitle,
      box.depthMm,
      box.heightMm,
      box.paperPalette,
      box.ribbonColor,
      box.structure,
      box.widthMm,
      pureBloomMode,
      snapshotTick,
      stems,
    ]
  );

  const getCached3DSnap = () => {
    if (snapCacheRef.current.key === visual3DKey && snapCacheRef.current.url) {
      return snapCacheRef.current.url;
    }
    const snap = capture3DRef.current();
    snapCacheRef.current = { key: visual3DKey, url: snap };
    return snap;
  };

  // 正面仅在 3D 花盒视觉/风格变化时渲染，绝不因输入祝福语重绘正面或重复截取 WebGL！
  useEffect(() => {
    const rid = ++frontRenderIdRef.current;
    const timer = window.setTimeout(async () => {
      setRendering(true);
      try {
        const snap = getCached3DSnap();
        const fUrl = await generateMonetPostcardDataUrl(box, stems, snap, {
          pureBloomMode,
          atmosphere,
          style: selectedStyle,
          side: 'front',
          preview: true,
        });
        if (frontRenderIdRef.current === rid) {
          setFrontUrl(fUrl);
        }
      } catch {
        // 静默忽略离屏重绘竞态
      } finally {
        if (frontRenderIdRef.current === rid) {
          setRendering(false);
        }
      }
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visual3DKey, selectedStyle]);

  // 背面仅在用户查看背面时按需渲染（输入祝福语 320ms 防抖），彻底消除打字与付款后卡顿！
  useEffect(() => {
    if (side !== 'back') return;
    const rid = ++backRenderIdRef.current;
    const timer = window.setTimeout(async () => {
      setRendering(true);
      try {
        const bUrl = await generateMonetPostcardDataUrl(box, stems, null, {
          pureBloomMode,
          atmosphere,
          style: selectedStyle,
          side: 'back',
          preview: true,
        });
        if (backRenderIdRef.current === rid) {
          setBackUrl(bUrl);
        }
      } catch {
        // 静默忽略离屏重绘竞态
      } finally {
        if (backRenderIdRef.current === rid) {
          setRendering(false);
        }
      }
    }, 320);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    side,
    selectedStyle,
    atmosphere,
    pureBloomMode,
    box.boxTitle,
    box.recipient,
    box.sender,
    box.dedication,
    stems,
  ]);

  const handleSavePostcard = async () => {
    if (!unlocked && onRequestUnlock) {
      onRequestUnlock();
      return;
    }
    setSaving(true);
    try {
      const snap = capture3DRef.current();
      await downloadMonetPostcardPng(box, stems, snap, {
        pureBloomMode,
        atmosphere,
        style: selectedStyle,
        side: 'both',
      });
      onNotify(`已保存「${activeStyleMeta.name}」正反双面高清波浪明信片 (.PNG)`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '明信片生成失败');
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = side === 'front' ? frontUrl : backUrl;

  return (
    <div className="space-y-3">
      {/* 3 款配色一键切换条（莫奈晨雾 / 圣诞红金 / 奶杏暖阳） */}
      <div className="grid grid-cols-3 gap-1.5">
        {POSTCARD_STYLES.map((st) => {
          const active = selectedStyle === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStyle(st.id)}
              className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-1.5 ${
                active
                  ? 'bg-[#214642] text-white border-[#214642] shadow-xs'
                  : 'bg-white/90 hover:bg-[#EFF7F4] text-[#1D3A37] border-[#5C8A82]/26'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0 border"
                style={{
                  backgroundColor: st.swatch,
                  borderColor: st.accent,
                  borderWidth: 2,
                }}
              />
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-serif font-semibold truncate">{st.name}</div>
                <div
                  className={`text-[9px] truncate ${
                    active ? 'text-white/75' : 'text-[#648C85]'
                  }`}
                >
                  {st.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 极简波浪花边双面明信片预览（点击卡片或按钮自由翻转 正面画片 ⇄ 背面寄语） */}
      <div className="relative rounded-xl p-1.5 bg-[#EFF5F3]/75">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSide((s) => (s === 'front' ? 'back' : 'front'));
            }
          }}
          title="轻触翻转查看明信片正面画片 / 背面寄语"
          className="aspect-[3/2] w-full relative flex items-center justify-center cursor-pointer group"
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`${activeStyleMeta.name}明信片${side === 'front' ? '正面' : '背面'}`}
              className="w-full h-full object-contain block transition-transform duration-300 group-hover:scale-[1.012]"
            />
          ) : (
            <div className="text-xs font-serif text-[#4C736C] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span>正在印制《{activeStyleMeta.name}》明信片…</span>
            </div>
          )}
        </div>

        {/* 底部极简控制条：正/背面切换 + 刷新 3D 合影（窄屏单行绝不换行） */}
        <div className="mt-1.5 flex items-center justify-between gap-1.5 px-0.5 sm:px-1">
          <div className="inline-flex items-center p-0.5 rounded-full bg-white/90 border border-[#5C8A82]/26 text-[10px] font-serif shrink-0">
            <button
              type="button"
              onClick={() => setSide('front')}
              className={`px-2 sm:px-2.5 py-0.5 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                side === 'front' ? 'bg-[#356D65] text-white font-medium' : 'text-[#4B746D] hover:text-[#1D3A37]'
              }`}
            >
              <span className="sm:hidden">正面</span>
              <span className="hidden sm:inline">正面画片</span>
            </button>
            <button
              type="button"
              onClick={() => setSide('back')}
              className={`px-2 sm:px-2.5 py-0.5 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                side === 'back' ? 'bg-[#356D65] text-white font-medium' : 'text-[#4B746D] hover:text-[#1D3A37]'
              }`}
            >
              <span className="sm:hidden">背面</span>
              <span className="hidden sm:inline">背面寄语</span>
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 hover:bg-white border border-[#5C8A82]/26 text-[10px] font-serif text-[#356D65] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Repeat2 className="w-3 h-3 shrink-0" />
              <span>翻面</span>
            </button>
            <button
              type="button"
              onClick={() => setSnapshotTick((t) => t + 1)}
              title="按当前 3D 旋转角度刷新正面合影"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 hover:bg-white border border-[#5C8A82]/26 text-[10px] font-serif text-[#1D3A37] transition-colors cursor-pointer whitespace-nowrap"
            >
              {rendering ? (
                <RefreshCw className="w-3 h-3 animate-spin text-[#356D65] shrink-0" />
              ) : (
                <Camera className="w-3 h-3 text-[#356D65] shrink-0" />
              )}
              <span>重拍</span>
            </button>
          </div>
        </div>
      </div>

      {/* 收礼人称呼 + 落款 + 祝福语即时填写区（自动印到背面寄语面！） */}
      {editable && onUpdateBox && (
        <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-[11px] text-[#3B6660]">
              <span className="font-serif">收礼人称呼（印于背面）</span>
              <input
                type="text"
                value={box.recipient}
                onFocus={() => setSide('back')}
                onChange={(e) => onUpdateBox({ recipient: e.target.value })}
                placeholder="例如：亲爱的林同学"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#5C8A82]/28 bg-white text-xs text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[#3B6660]">
              <span className="font-serif">落款署名</span>
              <input
                type="text"
                value={box.sender}
                onFocus={() => setSide('back')}
                onChange={(e) => onUpdateBox({ sender: e.target.value })}
                placeholder="例如：阿宁"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#5C8A82]/28 bg-white text-xs text-[#1D3A37] focus:outline-none focus:border-[#356D65]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-[11px] text-[#3B6660]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif">背面手写祝福语</span>
              <span className="text-[10px] text-[#668E87] truncate max-w-[58%]">
                花语：{analysis.floriographyLine}
              </span>
            </div>
            <textarea
              rows={compact ? 2 : 3}
              value={box.dedication}
              onFocus={() => setSide('back')}
              onChange={(e) => onUpdateBox({ dedication: e.target.value })}
              placeholder="写给 TA 的话，会简洁排版在明信片背面…"
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#5C8A82]/28 bg-white text-xs text-[#1D3A37] leading-relaxed focus:outline-none focus:border-[#356D65]"
            />
          </label>
        </div>
      )}

      {/* 一键保存正反双面高清波浪明信片 CTA */}
      <button
        type="button"
        disabled={saving}
        onClick={handleSavePostcard}
        className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-serif font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shadow-xs ${
          unlocked
            ? 'bg-[#356D65] hover:bg-[#27544E] text-white'
            : 'bg-[#1677FF] hover:bg-[#0D62DE] text-white'
        }`}
      >
        {unlocked ? <Download className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        <span>
          {saving
            ? `正在导出「${activeStyleMeta.name}」正反双面…`
            : unlocked
            ? `保存「${activeStyleMeta.name}」正反双面明信片 (.PNG)`
            : '¥0.99 永久封存 · 下载无水印双面明信片与全套花礼'}
        </span>
      </button>
    </div>
  );
}
