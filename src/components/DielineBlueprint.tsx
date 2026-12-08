import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileImage,
  Lock,
  Printer,
  Ruler,
  Scissors,
  Sparkles,
} from 'lucide-react';
import type { BoxConfig, FlowerStemPlacement } from '../types';
import { generateDielineSvg } from '../engine/dielineSvg';
import {
  downloadDielinePng,
  downloadDielineSvg,
  downloadPaperFlowersSvg,
} from '../engine/exporters';

interface DielineBlueprintProps {
  box: BoxConfig;
  stems: FlowerStemPlacement[];
  pureBloomMode?: boolean;
  unlocked: boolean;
  onRequestUnlock: () => void;
  onNotify: (msg: string) => void;
}

export function DielineBlueprint({
  box,
  stems,
  pureBloomMode = false,
  unlocked,
  onRequestUnlock,
  onNotify,
}: DielineBlueprintProps) {
  const [previewTheme, setPreviewTheme] = useState<'print' | 'dark'>('print');
  const [busy, setBusy] = useState(false);

  const dieline = useMemo(
    () => generateDielineSvg(box, { theme: previewTheme, watermarked: !unlocked }),
    [box, previewTheme, unlocked]
  );

  const handleSvgExport = () => {
    if (!unlocked) {
      onRequestUnlock();
      return;
    }
    downloadDielineSvg(box, true);
    onNotify('已导出 1:1 真实毫米无水印矢量刀版图 (.svg)，兼容家用打印与刻字机');
  };

  const handlePngExport = async () => {
    if (!unlocked) {
      onRequestUnlock();
      return;
    }
    setBusy(true);
    try {
      await downloadDielinePng(box, true);
      onNotify('已导出高清打印刀版图 (.png)，打印请选择“实际大小 100%”并用标尺核对 50mm');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '导出失败');
    } finally {
      setBusy(false);
    }
  };

  const handlePaperFlowersExport = () => {
    if (!unlocked) {
      onRequestUnlock();
      return;
    }
    downloadPaperFlowersSvg(box, stems, pureBloomMode);
    onNotify('已导出配套 A4 可剪贴纸花零件页 (.svg)，打印剪下即可插进亲手折出的花匣');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* 左侧 8 栏：1:1 真实毫米水彩棉纸刀版图纸 */}
      <div className="lg:col-span-8 monet-cotton-slip rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#5C8A82]/20 flex flex-wrap items-center justify-between gap-2 bg-[#F2F9F7]/90">
          <div className="flex items-center gap-2 text-[#1D3A37]">
            <Ruler className="w-4 h-4 text-[#447C73]" />
            <span className="font-serif text-sm font-semibold">
              1:1 真实毫米展开刀版图纸
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-[#5C8A82]/28 bg-white/85 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPreviewTheme('print')}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                previewTheme === 'print'
                  ? 'bg-[#356D65] text-[#FAFDFA] font-medium'
                  : 'text-[#4B736C] hover:text-[#1D3A37]'
              }`}
            >
              棉纸实印
            </button>
            <button
              type="button"
              onClick={() => setPreviewTheme('dark')}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                previewTheme === 'dark'
                  ? 'bg-[#224A47] text-[#F2F9F7] font-medium'
                  : 'text-[#4B736C] hover:text-[#1D3A37]'
              }`}
            >
              蓝晒底片
            </button>
          </div>
        </div>

        <div
          className="p-4 sm:p-6 flex items-center justify-center min-h-[340px] sm:min-h-[390px] transition-colors"
          style={{
            background:
              previewTheme === 'print'
                ? 'radial-gradient(circle at 50% 42%, #ffffff 0%, #ebf6f2 100%)'
                : 'radial-gradient(circle at 50% 42%, #275350 0%, #183938 100%)',
          }}
        >
          <div
            className="w-full max-w-[620px] rounded-lg border border-[#447C73]/18 shadow-sm overflow-hidden [&_svg]:w-full [&_svg]:h-auto [&_svg]:block"
            dangerouslySetInnerHTML={{ __html: dieline.svgString }}
          />
        </div>

        <div className="px-4 py-2.5 bg-[#F2F9F7]/90 border-t border-[#5C8A82]/18 flex flex-wrap items-center justify-between gap-2 text-xs text-[#3F6761]">
          <span className="inline-flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-[#447C73]" />
            {dieline.paperFitLabel}
          </span>
          <span className="tabular-nums text-[#1D3A37]">
            成品 {box.widthMm} × {box.depthMm} × {box.heightMm} mm ·{' '}
            {box.structure === 'arch_window'
              ? '推荐 180g 双色雾面韩素纸 / 欧雅纸'
              : box.structure === 'hex_hatbox'
              ? '推荐 350g 哑光棉纹厚磅纸筒'
              : box.structure === 'tote'
              ? '推荐 300g 哑光特种纸 + 25mm 宽缎带'
              : `推荐 ${box.paperGsm}g 艺术卡纸`}
          </span>
        </div>
      </div>

      {/* 右侧 4 栏：手工剪折工单与下载按钮 */}
      <div className="lg:col-span-4 space-y-4">
        <div className="monet-cotton-slip rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#5C8A82]/18">
            <h3 className="font-serif text-base font-semibold text-[#1D3A37]">剪折工单</h3>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                unlocked
                  ? 'bg-[#E5F0EC] text-[#3F6B5D]'
                  : 'bg-[#EBF5F2] text-[#397169]'
              }`}
            >
              {unlocked ? (
                <>
                  <CheckCircle2 className="w-3 h-3" />
                  已解锁无水印
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" />
                  水印预览
                </>
              )}
            </span>
          </div>

          <ol className="space-y-2.5 text-xs text-[#365F59] leading-relaxed">
            {dieline.partNotes.map((note, idx) => (
              <li key={idx} className="flex gap-2.5">
                <span className="font-editorial italic text-sm font-semibold text-[#64948B] shrink-0">
                  {idx + 1}.
                </span>
                <span>{note}</span>
              </li>
            ))}
          </ol>

          <div className="pt-3 border-t border-[#5C8A82]/18 space-y-2">
            <button
              type="button"
              onClick={handleSvgExport}
              className="w-full py-2.5 px-4 rounded-lg bg-[#356D65] hover:bg-[#285650] text-[#FAFDFA] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              {unlocked ? <Download className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {unlocked ? '下载 1:1 矢量刀版图 (.SVG)' : '¥0.99 解锁无水印 1:1 刀版 (.SVG)'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handlePngExport}
              className="w-full py-2.5 px-4 rounded-lg bg-[#EBF5F2] hover:bg-[#DCEEE9] border border-[#5C8A82]/32 text-[#1D3A37] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <FileImage className="w-3.5 h-3.5 text-[#447C73]" />
              {busy ? '正在生成高清打印图...' : '下载 A4/A3 高清打印图 (.PNG)'}
            </button>

            <button
              type="button"
              onClick={handlePaperFlowersExport}
              className="w-full py-2.5 px-4 rounded-lg bg-[#FAF9F5] hover:bg-[#EFF7F4] border border-[#5C8A82]/28 text-[#315B55] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Scissors className="w-3.5 h-3.5 text-[#5E8E85]" />
              下载配套 A4 可剪贴纸花 ({stems.length} 枝)
            </button>
          </div>
        </div>

        <div className="rounded-xl p-3.5 bg-[#E9F4F1]/90 border border-[#5C8A82]/24 text-[11px] text-[#315B55] leading-relaxed flex gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#447C73] mt-0.5" />
          <div>
            <strong className="font-semibold text-[#1D3A37]">50mm 实物校准标尺：</strong>
            打印时勾选“实际大小 100%”，用直尺核对图纸左下角满格正好 5.0cm，折合即严丝合缝。
          </div>
        </div>
      </div>
    </div>
  );
}
