import type { AtmosphereMode, BoxConfig, DesignSnapshot, FlowerStemPlacement } from '../types';
import { BOTANICAL_MAP, PALETTE_MAP, STRUCTURE_MAP, analyzeBouquet } from './botanicals';
import { generateDielineSvg, generatePaperFlowersCutSheetSvg } from './dielineSvg';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeSlug(title: string): string {
  return (title || 'papier-flora')
    .replace(/[^\w\u4e00-\u9fa5-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28) || 'papier-flora';
}

/** 1. 导出 1:1 精准毫米矢量刀版图 (.svg) */
export function downloadDielineSvg(box: BoxConfig, unlocked: boolean) {
  const res = generateDielineSvg(box, { theme: 'print', watermarked: !unlocked });
  const blob = new Blob([res.svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `纸花匣_1比1刀版图_${safeSlug(box.boxTitle)}.svg`);
}

/** 2. 导出高清 300-DPI 级可打印刀版图 (.png) */
export function downloadDielinePng(box: BoxConfig, unlocked: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const res = generateDielineSvg(box, { theme: 'print', watermarked: !unlocked });
    const img = new Image();
    img.onload = () => {
      const scale = 6; // 6px per mm ≈ 152 DPI 高清轻便打印
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(res.sheetWidthMm * scale);
      canvas.height = Math.round(res.sheetHeightMm * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error('导出图片失败'));
        triggerDownload(blob, `纸花匣_打印刀版图_${safeSlug(box.boxTitle)}.png`);
        resolve();
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('刀版图渲染失败'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(res.svgString)}`;
  });
}

/** 3. 导出配套 A4 可剪贴纸花零件页 (.svg) */
export function downloadPaperFlowersSvg(
  box: BoxConfig,
  stems: FlowerStemPlacement[],
  pureBloomMode = false
) {
  const svg = generatePaperFlowersCutSheetSvg(box, stems, pureBloomMode);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `纸花匣_A4可剪贴纸花零件页_${safeSlug(box.boxTitle)}.svg`);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
) {
  const chars = Array.from(text || '');
  let line = '';
  let cy = y;
  let count = 0;
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = chars[i];
      cy += lineHeight;
      count++;
      if (count >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

/** 4. 导出线下花店「照着包」莫奈睡莲手账风鲜花配方单 (1200×1600 PNG) */
export function downloadFloristRecipePng(
  box: BoxConfig,
  stems: FlowerStemPlacement[],
  pureBloomMode = false
): Promise<void> {
  return new Promise((resolve, reject) => {
    const activeStems = pureBloomMode
      ? stems.filter((st) => {
          const m = BOTANICAL_MAP[st.botanicalId];
          return !m || m.category !== 'foliage' || st.botanicalId === 'golden_wheat' || st.botanicalId === 'velvet_bow_pick' || st.botanicalId === 'wax_seal_charm';
        })
      : stems;
    const analysis = analyzeBouquet(box, activeStems);
    const struct = STRUCTURE_MAP[box.structure];
    const palette = PALETTE_MAP[box.paperPalette];

    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1600;
    const ctx = canvas.getContext('2d')!;

    // 莫奈睡莲晨雾青碧外框底纸
    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 1600);
    bgGrad.addColorStop(0, '#EBF5F2');
    bgGrad.addColorStop(0.5, '#DFEFEA');
    bgGrad.addColorStop(1, '#E9F2EF');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 1600);

    // 内框暖白棉纸卡片 + 青碧/淡金双线描边
    ctx.fillStyle = '#FCFDFB';
    ctx.fillRect(58, 58, 1084, 1484);
    ctx.strokeStyle = 'rgba(53,109,101,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 58, 1084, 1484);
    ctx.strokeStyle = 'rgba(214,180,100,0.62)';
    ctx.strokeRect(72, 72, 1056, 1456);

    // 报头
    ctx.fillStyle = '#356D65';
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText('PAPIER FLORA · 吉维尼莫奈花艺处方笺', 112, 138);

    // 右上角模式角标（纯花无叶 / 带叶原枝）
    ctx.fillStyle = pureBloomMode ? '#C9788D' : '#356D65';
    ctx.fillRect(884, 108, 204, 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '600 20px "Noto Sans SC", sans-serif';
    ctx.fillText(pureBloomMode ? '纯花无叶高定版' : '带叶自然原枝版', 986, 135);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#1D3A37';
    ctx.font = '700 52px "Noto Serif SC", Georgia, serif';
    ctx.fillText(`《${box.boxTitle || 'Nymphéas'}》鲜花配方单`, 112, 212);

    ctx.fillStyle = '#4E756E';
    ctx.font = '500 24px "Noto Sans SC", sans-serif';
    ctx.fillText(
      `适配器型：${struct?.name || ''}（${box.widthMm}×${box.depthMm}×${box.heightMm}mm） · 纸色：${
        palette?.name || ''
      }`,
      112,
      262
    );

    // 双细线分隔
    ctx.strokeStyle = 'rgba(111,156,146,0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(112, 294);
    ctx.lineTo(1088, 294);
    ctx.stroke();

    // 预算防踩坑对比卡（莫奈睡莲淡青卡片）
    ctx.fillStyle = '#EFF7F4';
    ctx.fillRect(112, 326, 976, 136);
    ctx.strokeStyle = 'rgba(92,138,130,0.3)';
    ctx.strokeRect(112, 326, 976, 136);

    ctx.fillStyle = '#356D65';
    ctx.font = '600 22px "Noto Sans SC", sans-serif';
    ctx.fillText('花市自采参考成本', 152, 372);
    ctx.fillText('线下花店同款合理价', 480, 372);
    ctx.fillText('配方总枝数 / 饱满度', 808, 372);

    ctx.fillStyle = '#1D3A37';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText(`¥${analysis.marketCostYuan}`, 152, 428);
    ctx.fillText(`¥${analysis.floristLowYuan}–${analysis.floristHighYuan}`, 480, 428);
    ctx.fillText(`${analysis.stemCount} 枝 · ${analysis.fullnessPercent}%`, 808, 428);

    // 色卡条
    ctx.fillStyle = '#1D3A37';
    ctx.font = '700 26px "Noto Serif SC", serif';
    ctx.fillText('莫奈色彩控制卡（直接给花艺师核对色调）', 112, 524);

    analysis.swatches.slice(0, 5).forEach((sw, idx) => {
      const sx = 112 + idx * 196;
      ctx.fillStyle = sw.hex;
      ctx.fillRect(sx, 548, 174, 58);
      ctx.strokeStyle = 'rgba(29,58,55,0.16)';
      ctx.strokeRect(sx, 548, 174, 58);
      ctx.fillStyle = '#1D3A37';
      ctx.font = '600 18px "Noto Sans SC", sans-serif';
      ctx.fillText(sw.name.slice(0, 7), sx, 632);
      ctx.fillStyle = '#5D857E';
      ctx.font = '500 16px monospace';
      ctx.fillText(sw.hex.toUpperCase(), sx, 656);
    });

    // 分组花材明细表
    let curY = 720;
    for (const group of analysis.recipeGroups) {
      ctx.fillStyle = '#356D65';
      ctx.font = '700 26px "Noto Serif SC", serif';
      ctx.fillText(`■ ${group.label}`, 112, curY);
      curY += 42;

      for (const item of group.items) {
        if (curY > 1340) break;
        ctx.fillStyle = item.meta.primaryHex;
        ctx.beginPath();
        ctx.arc(130, curY - 7, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1D3A37';
        ctx.font = '600 24px "Noto Sans SC", sans-serif';
        ctx.fillText(`${item.meta.name}`, 156, curY);

        ctx.fillStyle = '#628B84';
        ctx.font = 'italic 20px Georgia, serif';
        ctx.fillText(item.meta.latinName, 456, curY);

        ctx.fillStyle = '#C9788D';
        ctx.font = '700 24px Georgia, serif';
        ctx.fillText(`× ${item.count} 枝`, 760, curY);

        ctx.fillStyle = '#4B726B';
        ctx.font = '500 22px "Noto Sans SC", sans-serif';
        ctx.fillText(`约 ¥${item.subtotalMarket}（店 ¥${item.subtotalFlorist}）`, 870, curY);

        ctx.strokeStyle = 'rgba(92,138,130,0.14)';
        ctx.beginPath();
        ctx.moveTo(112, curY + 18);
        ctx.lineTo(1088, curY + 18);
        ctx.stroke();

        curY += 52;
      }
      curY += 16;
    }

    // 底部防踩坑口令（深青碧莲池底，绝不用纯黑！）
    ctx.fillStyle = '#1F4643';
    ctx.fillRect(112, 1368, 976, 128);
    ctx.strokeStyle = 'rgba(214,180,100,0.5)';
    ctx.strokeRect(112, 1368, 976, 128);
    ctx.fillStyle = '#E8CFA0';
    ctx.font = '700 22px "Noto Serif SC", serif';
    ctx.fillText('去花店直接这样说（莫奈色系防翻车口诀）', 146, 1408);
    ctx.fillStyle = '#EFF8F5';
    ctx.font = '500 21px "Noto Sans SC", sans-serif';
    wrapText(
      ctx,
      pureBloomMode
        ? `“老板，按这张色卡做一盒「${struct?.name || '高定花礼'}」纯花无叶版，帮我把绿叶全部打干净，花头紧簇饱满贴合雪梨纸，保持 ${analysis.harmonyLabel}，不要亮面塑料纸。”`
        : `“老板，按这张色卡和枝数帮我做一盒「${struct?.name || '高定花礼'}」，整体保持 ${analysis.harmonyLabel}，不要亮面彩色塑料纸、不要染色满天星，保留自然弧度与空气感即可。”`,
      146,
      1446,
      908,
      30,
      2
    );

    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('生成配方单失败'));
      triggerDownload(blob, `纸花匣_花店配方单_${safeSlug(box.boxTitle)}.png`);
      resolve();
    }, 'image/png');
  });
}

/** 5. 导出 3:4 莫奈睡莲杂志级「专属花礼晒图海报」(1200×1600 PNG，直接内嵌 3D 实时渲染成品！) */
export function downloadGiftPosterPng(
  box: BoxConfig,
  stems: FlowerStemPlacement[],
  preview3DDataUrl: string | null,
  pureBloomMode = false
): Promise<void> {
  return new Promise((resolve, reject) => {
    const activeStems = pureBloomMode
      ? stems.filter((st) => {
          const m = BOTANICAL_MAP[st.botanicalId];
          return !m || m.category !== 'foliage' || st.botanicalId === 'golden_wheat' || st.botanicalId === 'velvet_bow_pick' || st.botanicalId === 'wax_seal_charm';
        })
      : stems;
    const analysis = analyzeBouquet(box, activeStems);
    const struct = STRUCTURE_MAP[box.structure];
    const palette = PALETTE_MAP[box.paperPalette];

    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1600;
    const ctx = canvas.getContext('2d')!;

    const finalizeDraw = (renderImg: HTMLImageElement | null) => {
      // 莫奈晨雾青碧棉纸画报底色
      const pageGrad = ctx.createLinearGradient(0, 0, 1200, 1600);
      pageGrad.addColorStop(0, '#F3FAF7');
      pageGrad.addColorStop(0.55, '#E7F3EF');
      pageGrad.addColorStop(1, '#F1F7F4');
      ctx.fillStyle = pageGrad;
      ctx.fillRect(0, 0, 1200, 1600);

      // 杂志顶部双线刊头
      ctx.strokeStyle = 'rgba(53,109,101,0.3)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(86, 86);
      ctx.lineTo(1114, 86);
      ctx.moveTo(86, 94);
      ctx.lineTo(1114, 94);
      ctx.stroke();

      ctx.fillStyle = '#1D3A37';
      ctx.font = '700 24px Georgia, serif';
      ctx.fillText('PAPIER FLORA · 纸花匣', 86, 134);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#356D65';
      ctx.font = '600 22px "Noto Sans SC", sans-serif';
      ctx.fillText(
        `${struct?.name || '高定纸艺花礼'} · ${box.widthMm}×${box.depthMm}×${box.heightMm} mm`,
        1114,
        134
      );
      ctx.textAlign = 'left';

      // 中央莫奈睡莲青碧柔光拱门画框（零纯黑，青碧晨光渐变烘托 3D 花匣！）
      const archX = 140;
      const archY = 180;
      const archW = 920;
      const archH = 820;
      const archR = archW / 2;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(archX, archY + archH);
      ctx.lineTo(archX, archY + archR);
      ctx.arc(archX + archR, archY + archR, archR, Math.PI, 0, false);
      ctx.lineTo(archX + archW, archY + archH);
      ctx.closePath();

      const archGrad = ctx.createLinearGradient(archX, archY, archX, archY + archH);
      archGrad.addColorStop(0, '#D4EAE3');
      archGrad.addColorStop(0.55, '#B2D5CB');
      archGrad.addColorStop(1, '#4C8178');
      ctx.fillStyle = archGrad;
      ctx.fill();
      ctx.clip();

      // 柔光径向舞台光
      const grad = ctx.createRadialGradient(600, 520, 40, 600, 560, 480);
      grad.addColorStop(0, 'rgba(255,253,246,0.72)');
      grad.addColorStop(0.65, 'rgba(220,242,235,0.22)');
      grad.addColorStop(1, 'rgba(35,78,74,0.18)');
      ctx.fillStyle = grad;
      ctx.fillRect(archX, archY, archW, archH);

      if (renderImg) {
        const aspect = renderImg.width / Math.max(1, renderImg.height);
        const drawH = archH * 0.92;
        const drawW = drawH * aspect;
        ctx.drawImage(renderImg, 600 - drawW / 2, archY + (archH - drawH) / 2 + 18, drawW, drawH);
      }
      ctx.restore();

      // 拱门淡金双线描边
      ctx.beginPath();
      ctx.moveTo(archX, archY + archH);
      ctx.lineTo(archX, archY + archR);
      ctx.arc(archX + archR, archY + archR, archR, Math.PI, 0, false);
      ctx.lineTo(archX + archW, archY + archH);
      ctx.closePath();
      ctx.strokeStyle = '#C9AE6E';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 下半部分莫奈吉维尼书信题签
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1D3A37';
      ctx.font = '700 62px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
      ctx.fillText(box.boxTitle || 'Nymphéas', 600, 1084);

      ctx.fillStyle = '#C9788D';
      ctx.font = '600 24px "Noto Sans SC", sans-serif';
      ctx.fillText(`${box.recipient || '致 亲爱的你'}  ·  ${analysis.floriographyLine}`, 600, 1138);

      // 赠言棉纸引文框
      ctx.fillStyle = '#FCFDFB';
      ctx.fillRect(140, 1178, 920, 196);
      ctx.strokeStyle = 'rgba(92,138,130,0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(140, 1178, 920, 196);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#2A504B';
      ctx.font = '500 26px "Noto Serif SC", serif';
      wrapText(ctx, `“${box.dedication}”`, 188, 1240, 824, 42, 3);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#5D857E';
      ctx.font = '500 22px "Noto Sans SC", sans-serif';
      ctx.fillText(`—— ${box.sender || '纸花匣工坊'}`, 1012, 1344);

      // 底部信息条 + 睡莲粉黛火漆圆章
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2F5B55';
      ctx.font = '500 20px "Noto Sans SC", sans-serif';
      ctx.fillText(
        `器型：${struct?.name || ''} · ${palette?.name || ''} · ${
          pureBloomMode ? '纯花无叶版' : '带叶原枝版'
        } · 共 ${analysis.stemCount} 枝花材`,
        140,
        1448
      );
      ctx.fillStyle = '#5D857E';
      ctx.fillText(
        `花市参考成本 ¥${analysis.marketCostYuan} · 可导出 1:1 真实毫米刀版图亲手折出实体花匣`,
        140,
        1484
      );

      // 睡莲粉黛火漆印章
      ctx.fillStyle = '#C9788D';
      ctx.beginPath();
      ctx.arc(1002, 1456, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F7DDE4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(1002, 1456, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFDF9';
      ctx.font = '700 24px Georgia, serif';
      ctx.fillText('PF', 1002, 1464);

      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error('海报生成失败'));
        triggerDownload(blob, `纸花匣_法式赠礼海报_${safeSlug(box.boxTitle)}.png`);
        resolve();
      }, 'image/png');
    };

    if (preview3DDataUrl) {
      const img = new Image();
      img.onload = () => finalizeDraw(img);
      img.onerror = () => finalizeDraw(null);
      img.src = preview3DDataUrl;
    } else {
      finalizeDraw(null);
    }
  });
}

export type PostcardStyleId = 'giverny_atelier' | 'paris_nocturne' | 'provence_herbarium';
export type PostcardSide = 'front' | 'back';

export const POSTCARD_STYLES: {
  id: PostcardStyleId;
  name: string;
  sub: string;
  swatch: string;
  accent: string;
}[] = [
  {
    id: 'giverny_atelier',
    name: '莫奈晨雾',
    sub: '青碧波浪边',
    swatch: '#A7CFC4',
    accent: '#D08094',
  },
  {
    id: 'paris_nocturne',
    name: '圣诞红金',
    sub: '冬夜星光边',
    swatch: '#A82438',
    accent: '#E2BE74',
  },
  {
    id: 'provence_herbarium',
    name: '奶杏暖阳',
    sub: '复古波浪边',
    swatch: '#EAD2B3',
    accent: '#B66250',
  },
];

let cachedPaperGrainPattern: HTMLCanvasElement | null = null;
function getPaperGrainTile(): HTMLCanvasElement {
  if (cachedPaperGrainPattern) return cachedPaperGrainPattern;
  const tile = document.createElement('canvas');
  tile.width = 140;
  tile.height = 140;
  const tctx = tile.getContext('2d')!;
  const imgData = tctx.createImageData(140, 140);
  let seed = 18990415;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = rnd() > 0.5 ? 255 : 42;
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = Math.floor(rnd() * 14);
  }
  tctx.putImageData(imgData, 0, 0);
  tctx.strokeStyle = 'rgba(120, 102, 84, 0.04)';
  tctx.lineWidth = 0.7;
  for (let k = 0; k < 24; k++) {
    const x = rnd() * 140;
    const y = rnd() * 140;
    const len = 8 + rnd() * 20;
    const ang = rnd() * Math.PI * 2;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    tctx.stroke();
  }
  cachedPaperGrainPattern = tile;
  return tile;
}

function drawPaperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.65) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const pat = ctx.createPattern(getPaperGrainTile(), 'repeat');
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/** 绘制真实欧洲波浪花边明信片外轮廓（Scalloped Die-Cut Card Silhouette，柔滑无硬角） */
function traceScallopedCardPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  amp = 11,
  topCount = 19,
  sideCount = 13
) {
  const corner = 26;
  ctx.beginPath();
  ctx.moveTo(x + corner, y);

  // 上边波浪
  const topLen = w - corner * 2;
  const topStep = topLen / topCount;
  for (let i = 0; i < topCount; i++) {
    const x0 = x + corner + i * topStep;
    ctx.quadraticCurveTo(x0 + topStep * 0.5, y - amp, x0 + topStep, y);
  }
  ctx.quadraticCurveTo(x + w + amp * 0.55, y - amp * 0.55, x + w, y + corner);

  // 右边波浪
  const sideLen = h - corner * 2;
  const sideStep = sideLen / sideCount;
  for (let i = 0; i < sideCount; i++) {
    const y0 = y + corner + i * sideStep;
    ctx.quadraticCurveTo(x + w + amp, y0 + sideStep * 0.5, x + w, y0 + sideStep);
  }
  ctx.quadraticCurveTo(x + w + amp * 0.55, y + h + amp * 0.55, x + w - corner, y + h);

  // 下边波浪
  for (let i = 0; i < topCount; i++) {
    const x0 = x + w - corner - i * topStep;
    ctx.quadraticCurveTo(x0 - topStep * 0.5, y + h + amp, x0 - topStep, y + h);
  }
  ctx.quadraticCurveTo(x - amp * 0.55, y + h + amp * 0.55, x, y + h - corner);

  // 左边波浪
  for (let i = 0; i < sideCount; i++) {
    const y0 = y + h - corner - i * sideStep;
    ctx.quadraticCurveTo(x - amp, y0 - sideStep * 0.5, x, y0 - sideStep);
  }
  ctx.quadraticCurveTo(x - amp * 0.55, y - amp * 0.55, x + corner, y);
  ctx.closePath();
}

/** 绘制烫银/烫金八芒雪星与细闪光点（还原北欧复古波浪明信片星芒工艺） */
function drawFoilStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha = 0.9
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const ang = (k * Math.PI) / 4;
    const len = k % 2 === 0 ? r : r * 0.68;
    ctx.lineWidth = k % 2 === 0 ? Math.max(1.5, r * 0.1) : Math.max(1.1, r * 0.075);
    ctx.beginPath();
    ctx.moveTo(-Math.cos(ang) * len, -Math.sin(ang) * len);
    ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.6, r * 0.14), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  scaleBoost = 1.0,
  offsetY = 0
) {
  const srcAspect = img.width / Math.max(1, img.height);
  const dstAspect = w / Math.max(1, h);
  let drawW = w;
  let drawH = h;
  if (srcAspect > dstAspect) {
    drawH = h * scaleBoost;
    drawW = drawH * srcAspect;
  } else {
    drawW = w * scaleBoost;
    drawH = drawW / srcAspect;
  }
  ctx.drawImage(img, x + (w - drawW) / 2, y + (h - drawH) / 2 + offsetY, drawW, drawH);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWaxSeal(
  ctx: CanvasRenderingContext2D,
  waxSealImg: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  fallbackFill = '#B85B73',
  fallbackRing = '#F6D7DF'
) {
  if (waxSealImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(42, 18, 28, 0.26)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.drawImage(waxSealImg, cx - radius * 1.12, cy - radius * 1.12, radius * 2.24, radius * 2.24);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.shadowColor = 'rgba(42, 18, 28, 0.26)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = fallbackFill;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = fallbackRing;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFDF9';
  ctx.font = `700 ${Math.round(radius * 0.54)}px Georgia, serif`;
  ctx.fillText('PF', cx, cy + radius * 0.18);
  ctx.textAlign = 'left';
}

function drawPostmark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dateStr: string,
  inkColor: string,
  city = 'GIVERNY'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.16);
  ctx.strokeStyle = inkColor;
  ctx.fillStyle = inkColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, Math.PI * 2);
  ctx.stroke();
  for (let w = -1; w <= 1; w++) {
    ctx.beginPath();
    const wy = w * 11;
    ctx.moveTo(48, wy);
    ctx.quadraticCurveTo(68, wy - 5, 88, wy);
    ctx.quadraticCurveTo(108, wy + 5, 128, wy);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.font = '700 10px Georgia, serif';
  ctx.fillText('PAPIER FLORA', 0, -11);
  ctx.font = '600 11px monospace';
  ctx.fillText(dateStr, 0, 5);
  ctx.font = '600 9px Georgia, serif';
  ctx.fillText(city, 0, 21);
  ctx.restore();
  ctx.textAlign = 'left';
}

/** 5.5 渲染真·双面波浪花边艺术明信片（1680×1120：正面纯净画片 + 背面寄语手写区；无杂乱底版，留白呼吸感！） */
function loadOptionalImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderMonetPostcardCanvas(
  box: BoxConfig,
  stems: FlowerStemPlacement[],
  preview3DDataUrl: string | null,
  options: {
    pureBloomMode?: boolean;
    atmosphere?: AtmosphereMode;
    style?: PostcardStyleId;
    side?: PostcardSide;
  } = {}
): Promise<HTMLCanvasElement> {
  const pureBloomMode = Boolean(options.pureBloomMode);
  const style: PostcardStyleId = options.style ?? 'giverny_atelier';
  const side: PostcardSide = options.side ?? 'front';

  const activeStems = pureBloomMode
    ? stems.filter((st) => {
        const m = BOTANICAL_MAP[st.botanicalId];
        return !m || m.category !== 'foliage' || st.botanicalId === 'golden_wheat' || st.botanicalId === 'velvet_bow_pick' || st.botanicalId === 'wax_seal_charm';
      })
    : stems;

  const analysis = analyzeBouquet(box, activeStems);

  const bgArtUrl =
    style === 'paris_nocturne'
      ? '/art/bg-dusk.jpg'
      : style === 'provence_herbarium'
      ? '/art/bg-golden.jpg'
      : '/art/bg-morning.jpg';

  const [renderImg, bgArtImg, waxSealImg] = await Promise.all([
    loadOptionalImage(preview3DDataUrl),
    loadOptionalImage(bgArtUrl),
    loadOptionalImage('/art/prop-waxseal.png'),
  ]);

  const W = 1680;
  const H = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 配色方案表（3 套截然不同的波浪明信片配色：1. 莫奈晨雾 2. 圣诞红金 3. 奶杏暖阳）
  const theme =
    style === 'paris_nocturne'
      ? {
          cardPaper: '#FBF7F0',
          cardBorder: 'rgba(168, 36, 56, 0.22)',
          artGrad0: '#6E1D2B',
          artGrad1: '#9B2639',
          artGrad2: '#234237',
          artWash: 'rgba(255, 224, 180, 0.14)',
          bgArtAlpha: 0.22,
          titleText: 'Joyeux Noël',
          titleColor: '#FFF7E6',
          titleStroke: 'rgba(130, 26, 40, 0.42)',
          starColor: '#F7DF9E',
          dotColor: 'rgba(255, 248, 232, 0.85)',
          sealBg: '#B62338',
          sealRing: '#F5DBA4',
          sealTop: 'NOËL',
          sealBot: 'PARIS',
          backLine: 'rgba(168, 36, 56, 0.26)',
          backInk: '#381B22',
          backAccent: '#A82438',
          backSub: '#2E5947',
          stampBg: '#A82438',
          stampAccent: '#E2BE74',
          stampLabel: 'NOËL 2026',
          city: 'NOËL · PARIS',
          waxFill: '#A82438',
          waxRing: '#F4D89E',
        }
      : style === 'provence_herbarium'
      ? {
          cardPaper: '#FBF5E9',
          cardBorder: 'rgba(176, 118, 88, 0.24)',
          artGrad0: '#F5E4CA',
          artGrad1: '#ECCFB0',
          artGrad2: '#D8B192',
          artWash: 'rgba(255, 250, 240, 0.34)',
          bgArtAlpha: 0.36,
          titleText: box.boxTitle || 'Salon d’Or',
          titleColor: '#5B3A29',
          titleStroke: 'rgba(255, 250, 242, 0.72)',
          starColor: '#D6A45C',
          dotColor: 'rgba(255, 250, 240, 0.82)',
          sealBg: '#B66250',
          sealRing: '#F6E2CE',
          sealTop: 'PAPIER',
          sealBot: 'FLORA',
          backLine: 'rgba(148, 102, 74, 0.26)',
          backInk: '#3E291E',
          backAccent: '#B66250',
          backSub: '#6B7D5D',
          stampBg: '#C47760',
          stampAccent: '#F3DCBE',
          stampLabel: 'PROVENCE',
          city: 'PROVENCE',
          waxFill: '#B66250',
          waxRing: '#F6E2CE',
        }
      : {
          cardPaper: '#FCFBF7',
          cardBorder: 'rgba(92, 138, 130, 0.22)',
          artGrad0: '#CBE4DF',
          artGrad1: '#B5D6D2',
          artGrad2: '#D7CFE0',
          artWash: 'rgba(255, 253, 248, 0.32)',
          bgArtAlpha: 0.56,
          titleText: box.boxTitle || 'Nymphéas',
          titleColor: '#255852',
          titleStroke: 'rgba(255, 254, 248, 0.85)',
          starColor: '#FFFFFF',
          dotColor: 'rgba(255, 255, 255, 0.88)',
          sealBg: '#3C766E',
          sealRing: '#E8D4A2',
          sealTop: 'PAPIER',
          sealBot: 'FLORA',
          backLine: 'rgba(92, 138, 130, 0.26)',
          backInk: '#1D3A37',
          backAccent: '#356D65',
          backSub: '#C9788D',
          stampBg: '#6B9F95',
          stampAccent: '#F5EFE2',
          stampLabel: 'GIVERNY',
          city: 'GIVERNY',
          waxFill: '#C87489',
          waxRing: '#F8DFE6',
        };

  // 无多余外部底版：仅留极轻柔和卡片投影，突出真实波浪花边明信片本体！
  const cardPadX = 36;
  const cardPadY = 34;
  const cardW = W - cardPadX * 2;
  const cardH = H - cardPadY * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(28, 44, 42, 0.18)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  traceScallopedCardPath(ctx, cardPadX, cardPadY, cardW, cardH, 12, 19, 13);
  ctx.fillStyle = theme.cardPaper;
  ctx.fill();
  ctx.restore();

  // 裁切至波浪卡片内并叠加 300g 棉纸颗粒肌理
  ctx.save();
  traceScallopedCardPath(ctx, cardPadX, cardPadY, cardW, cardH, 12, 19, 13);
  ctx.clip();
  drawPaperGrain(ctx, W, H, 0.55);

  // =========================================================================
  // 正面（FRONT）：极简画片面 —— 留白波浪边（绝不铺满！）+ 居中 3D 花束 + 星芒闪点 + 一行优雅花体字 + 右上小圆章
  // =========================================================================
  if (side === 'front') {
    const insetX = 92;
    const insetY = 84;
    const artX = cardPadX + insetX;
    const artY = cardPadY + insetY;
    const artW = cardW - insetX * 2;
    const artH = cardH - insetY * 2;

    // 柔和圆角画芯区（四周保留大面积纯净奶油波浪花边，不铺满！）
    ctx.save();
    drawRoundedRect(ctx, artX, artY, artW, artH, 32);
    const aGrad = ctx.createLinearGradient(artX, artY, artX, artY + artH);
    aGrad.addColorStop(0, theme.artGrad0);
    aGrad.addColorStop(0.55, theme.artGrad1);
    aGrad.addColorStop(1, theme.artGrad2);
    ctx.fillStyle = aGrad;
    ctx.fill();
    ctx.clip();

    // 轻柔油画晕染氛围底（低饱和不抢花束主体）
    if (bgArtImg) {
      ctx.save();
      ctx.globalAlpha = theme.bgArtAlpha;
      drawCoverImage(ctx, bgArtImg, artX, artY, artW, artH, 1.06);
      ctx.restore();
    }

    // 中心聚光柔晕，衬托居中 3D 立体花束
    const halo = ctx.createRadialGradient(
      artX + artW * 0.5,
      artY + artH * 0.54,
      40,
      artX + artW * 0.5,
      artY + artH * 0.52,
      artW * 0.52
    );
    halo.addColorStop(0, style === 'paris_nocturne' ? 'rgba(255, 232, 190, 0.28)' : 'rgba(255, 254, 250, 0.62)');
    halo.addColorStop(0.65, theme.artWash);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(artX, artY, artW, artH);

    // 居中完整展示 3D 花束合影（四周留呼吸感，不压扁不裁切花冠！）
    if (renderImg) {
      const targetH = artH * 0.90;
      const aspect = renderImg.width / Math.max(1, renderImg.height);
      const drawW = targetH * aspect;
      const dx = artX + (artW - drawW) / 2;
      const dy = artY + artH - targetH + 14;
      ctx.drawImage(renderImg, dx, dy, drawW, targetH);
    }

    // 圣诞版专属：柔和暖金光晕与飘雪细点 + 顶部细微冬青金丝装饰角
    const starCoords: [number, number, number][] = [
      [0.14, 0.22, 22],
      [0.24, 0.14, 15],
      [0.34, 0.28, 17],
      [0.68, 0.16, 19],
      [0.78, 0.25, 24],
      [0.86, 0.15, 14],
      [0.18, 0.42, 13],
      [0.83, 0.44, 15],
    ];
    for (const [fx, fy, sr] of starCoords) {
      drawFoilStarburst(ctx, artX + artW * fx, artY + artH * fy, sr, theme.starColor, 0.92);
    }
    // 飘散细闪星点/雪尘（呼应参考图里的手工点状亮片感）
    let sSeed = style === 'paris_nocturne' ? 20261225 : 18990501;
    const sRnd = () => {
      sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
      return sSeed / 0xffffffff;
    };
    ctx.fillStyle = theme.dotColor;
    for (let d = 0; d < 46; d++) {
      const px = artX + (0.06 + sRnd() * 0.88) * artW;
      const py = artY + (0.05 + sRnd() * 0.46) * artH;
      const pr = 2.2 + sRnd() * 4.5;
      ctx.globalAlpha = 0.35 + sRnd() * 0.55;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 顶部唯一一行优雅斜体花体主标题（简洁留白，绝不堆字！）
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'italic 600 84px "Cormorant Garamond", "Georgia", "Noto Serif SC", serif';
    ctx.shadowColor = theme.titleStroke;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = theme.titleColor;
    ctx.fillText(theme.titleText, artX + artW * 0.5, artY + 114);
    ctx.restore();

    ctx.restore();

    // 画芯极细雅致描边（圣诞版为红金细线）
    drawRoundedRect(ctx, artX, artY, artW, artH, 32);
    ctx.strokeStyle =
      style === 'paris_nocturne' ? 'rgba(226, 190, 116, 0.65)' : 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 右上角一枚精致小红/青碧圆形收藏小徽章（致敬参考图右上角小圆章！）
    const badgeX = artX + artW - 36;
    const badgeY = artY + 34;
    ctx.save();
    ctx.shadowColor = 'rgba(24, 34, 32, 0.16)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = theme.sealBg;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 39, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = theme.sealBg;
    ctx.textAlign = 'center';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillText(theme.sealTop, badgeX, badgeY - 4);
    ctx.font = '600 11px Georgia, serif';
    ctx.fillText(theme.sealBot, badgeX, badgeY + 14);
    ctx.textAlign = 'left';

    // 底部留白波浪边上仅落极小一行工坊印记
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.backLine.replace('0.26', '0.72');
    ctx.font = 'italic 500 17px Georgia, serif';
    ctx.fillText(
      `Papier Flora · ${style === 'paris_nocturne' ? 'Édition de Noël' : box.boxTitle || 'Atelier Giverny'}`,
      W / 2,
      cardPadY + cardH - 32
    );
    ctx.textAlign = 'left';

    ctx.restore();
    // 波浪外缘微弱纸张压边线
    traceScallopedCardPath(ctx, cardPadX, cardPadY, cardW, cardH, 12, 19, 13);
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    return canvas;
  }

  // =========================================================================
  // 背面（BACK）：正宗欧洲明信片手写寄语面 —— 左手写寄语 + 一行整束花语 | 右邮票邮戳 + 收礼人地址线 + 纸花匣火漆！
  // =========================================================================
  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
  const cleanRecipient = (box.recipient || '亲爱的你').trim().replace(/^致\s*/, '') || '亲爱的你';
  const cleanDedication =
    (box.dedication || '').trim() || '愿这束不凋的纸花，替我把今日的温柔与微光留在你案头。';
  const senderLabel = (box.sender || '').trim() || '纸花匣 · Papier Flora';

  // 圣诞版背面顶部极细红绿双色航空装饰细线
  if (style === 'paris_nocturne') {
    ctx.strokeStyle = 'rgba(168, 36, 56, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardPadX + 82, cardPadY + 66);
    ctx.lineTo(cardPadX + cardW - 82, cardPadY + 66);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(46, 89, 71, 0.35)';
    ctx.beginPath();
    ctx.moveTo(cardPadX + 82, cardPadY + 73);
    ctx.lineTo(cardPadX + cardW - 82, cardPadY + 73);
    ctx.stroke();
  }

  // 顶部居中经典 CARTE POSTALE
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.backAccent;
  ctx.font = '600 22px Georgia, serif';
  ctx.fillText(
    style === 'paris_nocturne' ? 'CARTE POSTALE · NOËL' : 'CARTE POSTALE',
    W / 2,
    cardPadY + 114
  );
  ctx.textAlign = 'left';

  // 中央经典明信片竖向分隔线
  const midX = W * 0.54;
  ctx.strokeStyle = theme.backLine;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(midX, cardPadY + 150);
  ctx.lineTo(midX, cardPadY + cardH - 96);
  ctx.stroke();

  // 左半幅：留白充裕的手写祝福语 + 底部轻声一行整束花语 + 落款
  const lx = cardPadX + 98;
  const lw = midX - lx - 64;

  ctx.fillStyle = theme.backAccent;
  ctx.font = 'italic 600 22px Georgia, serif';
  ctx.fillText(dateStr, lx, cardPadY + 216);

  // 柔和祝福语正文（绝不堆砌冗余参数！）
  ctx.fillStyle = theme.backInk;
  ctx.font = '500 32px "Noto Serif SC", Georgia, serif';
  wrapText(ctx, cleanDedication, lx, cardPadY + 306, lw, 60, 5);

  // 左下：极简一行整束花语 + 落款
  const footLeftY = cardPadY + cardH - 186;
  ctx.strokeStyle = theme.backLine;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(lx, footLeftY - 34);
  ctx.lineTo(lx + lw * 0.65, footLeftY - 34);
  ctx.stroke();

  ctx.fillStyle = theme.backSub;
  ctx.font = '600 20px "Noto Serif SC", serif';
  wrapText(ctx, `✦ 花语：${analysis.floriographyLine}`, lx, footLeftY, lw, 30, 2);

  ctx.fillStyle = theme.backInk;
  ctx.font = '600 26px "Noto Serif SC", Georgia, serif';
  ctx.fillText(`—— ${senderLabel}`, lx, cardPadY + cardH - 104);

  // 右半幅：经典右上邮票 + 圆形波浪邮戳 + 3 道经典收礼人横线 + 右下纸花匣火漆印
  const rx = midX + 64;
  const rw = cardPadX + cardW - 98 - rx;

  const stW = 114;
  const stH = 138;
  const stX = rx + rw - stW;
  const stY = cardPadY + 148;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(stX, stY, stW, stH);
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = theme.backAccent;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(stX, stY, stW, stH);
  ctx.restore();

  ctx.fillStyle = theme.stampBg;
  ctx.fillRect(stX + 10, stY + 10, stW - 20, stH - 34);
  drawFoilStarburst(ctx, stX + stW / 2, stY + 46, 18, theme.stampAccent, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(theme.stampLabel, stX + stW / 2, stY + 86);
  ctx.fillStyle = theme.backAccent;
  ctx.font = '600 11px Georgia, serif';
  ctx.fillText('PAPIER FLORA', stX + stW / 2, stY + stH - 8);
  ctx.textAlign = 'left';

  drawPostmark(ctx, stX - 42, stY + 72, dateStr, theme.backLine.replace('0.26', '0.62'), theme.city);

  // 经典 3 条明信片地址横线（收礼人称呼 + 花匣名称 + 寄出地）
  const addrBaseY = cardPadY + 468;
  const addrGap = 86;
  for (let i = 0; i < 3; i++) {
    const ly = addrBaseY + i * addrGap;
    ctx.strokeStyle = theme.backLine;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rx, ly);
    ctx.lineTo(rx + rw, ly);
    ctx.stroke();
  }
  ctx.fillStyle = theme.backAccent;
  ctx.font = 'italic 600 20px Georgia, serif';
  ctx.fillText('Pour / 致', rx, addrBaseY - 46);

  ctx.fillStyle = theme.backInk;
  ctx.font = '700 38px "Noto Serif SC", Georgia, serif';
  ctx.fillText(cleanRecipient, rx + 6, addrBaseY - 12);

  ctx.fillStyle = theme.backSub;
  ctx.font = '500 23px "Noto Serif SC", serif';
  ctx.fillText(`赠《${box.boxTitle || 'Nymphéas'}》 · ${analysis.stemCount} 枝手选花礼`, rx + 6, addrBaseY + addrGap - 14);

  ctx.fillStyle = theme.backLine.replace('0.26', '0.82');
  ctx.font = 'italic 500 20px Georgia, serif';
  ctx.fillText('Atelier Papier Flora · Handcrafted Bouquet', rx + 6, addrBaseY + addrGap * 2 - 14);

  // 右下角：纸花匣雕塑火漆印章落款
  drawWaxSeal(ctx, waxSealImg, rx + rw - 64, cardPadY + cardH - 154, 56, theme.waxFill, theme.waxRing);

  ctx.restore();

  // 波浪外缘微弱压边线
  traceScallopedCardPath(ctx, cardPadX, cardPadY, cardW, cardH, 12, 19, 13);
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  return canvas;
}

let cachedPreviewCanvas: HTMLCanvasElement | null = null;

/** 生成 3:2 波浪明信片正面或背面 DataURL（preview=true 时采用 840×560 WebP 极速预览，导出下载仍为 1680×1120 原图 PNG） */
export async function generateMonetPostcardDataUrl(
  box: BoxConfig,
  stems: FlowerStemPlacement[],
  preview3DDataUrl: string | null,
  options: {
    pureBloomMode?: boolean;
    atmosphere?: AtmosphereMode;
    style?: PostcardStyleId;
    side?: PostcardSide;
    preview?: boolean;
  } = {}
): Promise<string> {
  const canvas = await renderMonetPostcardCanvas(box, stems, preview3DDataUrl, options);
  if (options.preview) {
    const pw = 840;
    const ph = 560;
    if (!cachedPreviewCanvas) {
      cachedPreviewCanvas = document.createElement('canvas');
      cachedPreviewCanvas.width = pw;
      cachedPreviewCanvas.height = ph;
    }
    const pctx = cachedPreviewCanvas.getContext('2d');
    if (pctx) {
      pctx.clearRect(0, 0, pw, ph);
      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = 'high';
      pctx.drawImage(canvas, 0, 0, pw, ph);
      const webp = cachedPreviewCanvas.toDataURL('image/webp', 0.86);
      if (webp.startsWith('data:image/webp')) {
        return webp;
      }
      return cachedPreviewCanvas.toDataURL('image/png');
    }
  }
  return canvas.toDataURL('image/png');
}

/** 一键下载 1680×1120 高清波浪明信片（支持单面或正反双面一并保存！） */
export async function downloadMonetPostcardPng(
  box: BoxConfig,
  stems: FlowerStemPlacement[],
  preview3DDataUrl: string | null,
  options: {
    pureBloomMode?: boolean;
    atmosphere?: AtmosphereMode;
    style?: PostcardStyleId;
    side?: PostcardSide | 'both';
  } = {}
): Promise<void> {
  const styleTag = options.style || 'giverny_atelier';
  const mode = options.side || 'both';
  const sidesToSave: PostcardSide[] = mode === 'both' ? ['front', 'back'] : [mode];

  for (let idx = 0; idx < sidesToSave.length; idx++) {
    const s = sidesToSave[idx];
    const canvas = await renderMonetPostcardCanvas(box, stems, preview3DDataUrl, {
      ...options,
      side: s,
    });
    await new Promise<void>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error('生成明信片失败'));
        const sideLabel = s === 'front' ? '正面画片' : '背面寄语';
        triggerDownload(blob, `纸花匣_明信片_${styleTag}_${sideLabel}_${safeSlug(box.boxTitle)}.png`);
        resolve();
      }, 'image/png');
    });
    if (idx === 0 && sidesToSave.length > 1) {
      await new Promise((r) => setTimeout(r, 260));
    }
  }
}

/** 6. 可分享拆礼仪式 URL 编解码（无需后端鉴权，完整保留器型、单枝去叶与纯花无叶模式！） */
export function encodeGiftShareUrl(snapshot: DesignSnapshot): string {
  const compact = {
    b: snapshot.box,
    p: snapshot.pureBloomMode ? 1 : 0,
    a: snapshot.atmosphere || 'morning',
    s: snapshot.stems.map((st) => [
      st.botanicalId,
      Number(st.x.toFixed(2)),
      Number(st.y.toFixed(2)),
      st.layer,
      Math.round(st.angleDeg),
      Number(st.scale.toFixed(2)),
      st.flipX ? 1 : 0,
      st.withLeaves === false ? 0 : 1,
    ]),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#gift=${b64}`;
}

export function decodeGiftHash(hash: string): DesignSnapshot | null {
  try {
    const match = hash.match(/gift=([A-Za-z0-9_-]+)/);
    if (!match) return null;
    let b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed?.b || !Array.isArray(parsed?.s)) return null;
    const stems: FlowerStemPlacement[] = parsed.s.map(
      (row: [string, number, number, 0 | 1 | 2, number, number, number, number?], idx: number) => ({
        uid: `gift_${idx}_${row[0]}`,
        botanicalId: String(row[0]),
        x: Number(row[1]) || 0,
        y: Number(row[2]) || 0.5,
        layer: (row[3] === 0 || row[3] === 1 || row[3] === 2 ? row[3] : 1) as 0 | 1 | 2,
        angleDeg: Number(row[4]) || 0,
        scale: Number(row[5]) || 1,
        flipX: Boolean(row[6]),
        withLeaves: row[7] === undefined ? true : Boolean(row[7]),
      })
    );
    const atm =
      parsed.a === 'golden' || parsed.a === 'dusk' || parsed.a === 'christmas'
        ? parsed.a
        : 'morning';
    return {
      box: parsed.b as BoxConfig,
      stems,
      pureBloomMode: Boolean(parsed.p),
      atmosphere: atm,
    };
  } catch {
    return null;
  }
}
