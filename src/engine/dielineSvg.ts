import type { BoxConfig, FlowerStemPlacement } from '../types';
import { BOTANICAL_MAP, PALETTE_MAP, STRUCTURE_MAP, getBotanicalSvgInner } from './botanicals';

export interface DielineResult {
  svgString: string;
  sheetWidthMm: number;
  sheetHeightMm: number;
  paperFitLabel: string;
  fitsA4: boolean;
  partNotes: string[];
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function glueTabPolygon(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  depth: number,
  outwardSign = 1
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Normal vector pointing outward
  const nx = -uy * outwardSign;
  const ny = ux * outwardSign;
  const inset = Math.min(depth * 0.72, len * 0.16);
  const p3x = x2 - ux * inset + nx * depth;
  const p3y = y2 - uy * inset + ny * depth;
  const p4x = x1 + ux * inset + nx * depth;
  const p4y = y1 + uy * inset + ny * depth;
  return `${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)} ${p3x.toFixed(
    1
  )},${p3y.toFixed(1)} ${p4x.toFixed(1)},${p4y.toFixed(1)}`;
}

/**
 * 1:1 真实毫米参数化工程刀版图 SVG 生成器
 * 所有坐标均以真实毫米 (mm) 绘制，打印时选择 100% 实际大小即可直接用 50mm 校准标尺核对并裁切折叠。
 */
export function generateDielineSvg(
  box: BoxConfig,
  options: { theme?: 'dark' | 'print'; watermarked?: boolean } = {}
): DielineResult {
  const theme = options.theme || 'dark';
  const watermarked = options.watermarked ?? false;

  const isPrint = theme === 'print';
  const bg = isPrint ? '#FFFDF9' : '#1E2631';
  const cutStroke = isPrint ? '#8B1E38' : '#F3DFC3';
  const foldStroke = isPrint ? '#2D624C' : '#C8A56A';
  const valleyStroke = isPrint ? '#22658A' : '#79B6A2';
  const dimStroke = isPrint ? '#7D6F66' : '#A9998A';
  const tabFill = isPrint ? 'url(#hatchPrint)' : 'url(#hatchDark)';
  const panelFill = isPrint ? 'rgba(245, 239, 230, 0.55)' : 'rgba(245, 239, 230, 0.045)';
  const textMain = isPrint ? '#231F1D' : '#F5ECE0';
  const textSub = isPrint ? '#6D6159' : '#B9AA9B';

  const W = Math.max(90, Math.min(220, Math.round(box.widthMm)));
  const D = Math.max(24, Math.min(160, Math.round(box.depthMm)));
  const H = Math.max(90, Math.min(220, Math.round(box.heightMm)));
  const tab = 13;
  const pad = 26;

  let bodySvg = '';
  let contentW = 0;
  let contentH = 0;
  let partNotes: string[] = [];

  if (box.structure === 'arch_window') {
    // 传统法式手捧花纸束（Cornet Plissé）1:1 真实毫米扇折展开刀版：
    // 顶部高耸五瓣护花扇翼 + 中部束腰折褶线 + 底部自站立百褶裙摆（完全遮住花枝！）
    const skirtH = Math.round(H * 0.36);
    const wingH = Math.round(H * 0.92);
    const fanHalfW = Math.round(W * 1.18);
    const waistHalfW = Math.round(W * 0.42);
    const skirtHalfW = Math.round(W * 0.68);
    contentW = pad * 2 + fanHalfW * 2 + 24;
    contentH = pad * 2 + wingH + skirtH + 34;

    const cx = contentW / 2;
    const waistY = pad + wingH + 10;
    const topY = waistY - wingH;
    const botY = waistY + skirtH;

    // 扇折主纸外轮廓（高耸中心背翼 + 左右斜折护翼 + 束腰丝带切口 + 底部百褶裙摆）
    const pLeftPeakX = cx - fanHalfW;
    const pLeftPeakY = topY + Math.round(wingH * 0.24);
    const pMidLeftX = cx - Math.round(fanHalfW * 0.46);
    const pMidLeftY = topY + Math.round(wingH * 0.06);
    const pMidRightX = cx + Math.round(fanHalfW * 0.46);
    const pMidRightY = pMidLeftY;
    const pRightPeakX = cx + fanHalfW;
    const pRightPeakY = pLeftPeakY;

    bodySvg = `
      <!-- 主包装纸整张扇形折面底纹 -->
      <path d="
        M ${cx - skirtHalfW} ${botY}
        L ${cx - waistHalfW} ${waistY}
        L ${pLeftPeakX} ${pLeftPeakY}
        L ${pMidLeftX} ${pMidLeftY}
        L ${cx} ${topY}
        L ${pMidRightX} ${pMidRightY}
        L ${pRightPeakX} ${pRightPeakY}
        L ${cx + waistHalfW} ${waistY}
        L ${cx + skirtHalfW} ${botY}
        Q ${cx} ${(botY + 12).toFixed(1)} ${cx - skirtHalfW} ${botY}
        Z" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1.1"/>

      <!-- 左侧前襟粘合重叠耳 -->
      <polygon points="${glueTabPolygon(cx - waistHalfW, waistY, pLeftPeakX, pLeftPeakY, tab, 1)}" fill="${tabFill}" stroke="${cutStroke}" stroke-width="0.7"/>

      <!-- 束腰丝带系口定位槽（左右对称 V 口） -->
      <path d="M ${cx - waistHalfW} ${waistY - 5} L ${cx - waistHalfW + 8} ${waistY} L ${cx - waistHalfW} ${waistY + 5}" fill="${bg}" stroke="${cutStroke}" stroke-width="0.9"/>
      <path d="M ${cx + waistHalfW} ${waistY - 5} L ${cx + waistHalfW - 8} ${waistY} L ${cx + waistHalfW} ${waistY + 5}" fill="${bg}" stroke="${cutStroke}" stroke-width="0.9"/>

      <!-- 放射状山折线（护花折扇褶痕） -->
      <g stroke="${foldStroke}" stroke-width="0.85" stroke-dasharray="3.2 2.2">
        <line x1="${cx - waistHalfW + 8}" y1="${waistY}" x2="${cx + waistHalfW - 8}" y2="${waistY}"/>
        <line x1="${cx - Math.round(waistHalfW * 0.48)}" y1="${waistY}" x2="${pMidLeftX}" y2="${pMidLeftY}"/>
        <line x1="${cx + Math.round(waistHalfW * 0.48)}" y1="${waistY}" x2="${pMidRightX}" y2="${pMidRightY}"/>
        <line x1="${cx - Math.round(waistHalfW * 0.82)}" y1="${waistY}" x2="${cx - Math.round(fanHalfW * 0.78)}" y2="${pLeftPeakY + 18}"/>
        <line x1="${cx + Math.round(waistHalfW * 0.82)}" y1="${waistY}" x2="${cx + Math.round(fanHalfW * 0.78)}" y2="${pRightPeakY + 18}"/>
      </g>

      <!-- 谷折褶痕（裙摆百褶与前襟反折线） -->
      <g stroke="${valleyStroke}" stroke-width="0.75" stroke-dasharray="2.2 2.2">
        <line x1="${cx}" y1="${topY + 8}" x2="${cx}" y2="${botY + 5}"/>
        <line x1="${cx - Math.round(waistHalfW * 0.5)}" y1="${waistY}" x2="${cx - Math.round(skirtHalfW * 0.54)}" y2="${botY + 3}"/>
        <line x1="${cx + Math.round(waistHalfW * 0.5)}" y1="${waistY}" x2="${cx + Math.round(skirtHalfW * 0.54)}" y2="${botY + 3}"/>
      </g>

      <!-- 部件编号与文字标注 -->
      <g font-family="serif" fill="${textMain}" text-anchor="middle">
        <text x="${cx}" y="${topY + Math.round(wingH * 0.24)}" font-size="6.4">① 中央弧顶背衬纸 BACK SHEET</text>
        <text x="${cx - Math.round(fanHalfW * 0.56)}" y="${topY + Math.round(wingH * 0.42)}" font-size="5.6">② 左圆弧护花瓣 L</text>
        <text x="${cx + Math.round(fanHalfW * 0.56)}" y="${topY + Math.round(wingH * 0.42)}" font-size="5.6">③ 右圆弧护花瓣 R</text>
        <text x="${cx}" y="${waistY - 4.5}" font-size="5.2" fill="${cutStroke}">── 丝带绑扎位 RIBBON TIE ──</text>
        <text x="${cx}" y="${waistY + Math.round(skirtH * 0.62)}" font-size="5.8" fill="${textSub}">④ 直筒包裹花柄 HANDLE SLEEVE</text>
      </g>

      <!-- 真实毫米尺寸标注 -->
      <g stroke="${dimStroke}" stroke-width="0.5" fill="${dimStroke}" font-size="5.4" text-anchor="middle">
        <line x1="${pLeftPeakX}" y1="${botY + 16}" x2="${pRightPeakX}" y2="${botY + 16}"/>
        <line x1="${pLeftPeakX}" y1="${botY + 13}" x2="${pLeftPeakX}" y2="${botY + 19}"/>
        <line x1="${pRightPeakX}" y1="${botY + 13}" x2="${pRightPeakX}" y2="${botY + 19}"/>
        <text x="${cx}" y="${botY + 23}" stroke="none">展开全宽 ${(fanHalfW * 2)} mm · 成品高度 ${Math.round(H * 1.24)} mm</text>
      </g>
    `;
    partNotes = [
      '沿外围实线裁切韩式双色雾面纸，内搭 2 张奶白色雪梨纸轻捏 S 形云朵波浪褶',
      '将左右两片圆弧外瓣顺花束弧度叠包于前胸，100% 严实藏住花茎且边缘自然卷翘',
      '在束腰 V 形定位槽处用宽缎带系双耳蝴蝶结，下半段直筒卷收花柄并留长飘带垂落',
    ];
  } else if (box.structure === 'tote') {
    // 法式丝带手提鲜花袋（Sac à Fleurs）1:1 真实毫米四面风琴折连续展开刀版：
    // 前壁 + 右侧风琴折壁 + 后壁 + 左侧风琴折壁 + 26mm 顶部反折加厚袋口 + 4 枚 Ø6mm 黄铜鸡眼扣打孔位
    const cuffH = 26;
    const botH = Math.round(D * 0.56);
    const totalW = W * 2 + D * 2 + tab;
    const totalH = cuffH + H + botH;
    contentW = pad * 2 + totalW + 10;
    contentH = pad * 2 + totalH + 34;

    const x0 = pad + 4;
    const x1 = x0 + W;        // 前壁结束 / 右侧风琴壁开始
    const x2 = x1 + D;        // 右侧风琴壁结束 / 后壁开始
    const x3 = x2 + W;        // 后壁结束 / 左侧风琴壁开始
    const x4 = x3 + D;        // 左侧风琴壁结束 / 粘合耳开始

    const yCuff = pad + 6;
    const yBody = yCuff + cuffH;
    const yBot = yBody + H;
    const yEnd = yBot + botH;

    const g1Mid = x1 + D / 2;
    const g2Mid = x3 + D / 2;
    const eyeletOff = Math.round(W * 0.25);
    const eyeletY = yCuff + cuffH / 2;
    const eyeletPts = [
      [x0 + eyeletOff, eyeletY],
      [x1 - eyeletOff, eyeletY],
      [x2 + eyeletOff, eyeletY],
      [x3 - eyeletOff, eyeletY],
    ];
    const eyeletsSvg = eyeletPts
      .map(
        ([ex, ey]) => `
        <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.4" fill="${bg}" stroke="${cutStroke}" stroke-width="0.95"/>
        <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5.4" fill="none" stroke="${foldStroke}" stroke-width="0.55" stroke-dasharray="1.6 1.2"/>
      `
      )
      .join('');

    bodySvg = `
      <!-- 主体四面连续展开轮廓（含顶部反折加厚翻边） -->
      <rect x="${x0}" y="${yCuff}" width="${W * 2 + D * 2}" height="${cuffH + H}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1.05"/>

      <!-- 右端侧边粘合耳 -->
      <polygon points="${glueTabPolygon(x4, yCuff, x4, yBot, tab, -1)}" fill="${tabFill}" stroke="${cutStroke}" stroke-width="0.75"/>

      <!-- 底部四向锁底折舌（留 1.5mm 裁切缝） -->
      <path d="M ${x0} ${yBot} L ${x0 + 4} ${yEnd} L ${x1 - 4} ${yEnd} L ${x1} ${yBot}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="0.95"/>
      <path d="M ${x1 + 1.5} ${yBot} L ${x1 + 6} ${yEnd - 4} L ${x2 - 6} ${yEnd - 4} L ${x2 - 1.5} ${yBot}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="0.95"/>
      <path d="M ${x2} ${yBot} L ${x2 + 4} ${yEnd} L ${x3 - 4} ${yEnd} L ${x3} ${yBot}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="0.95"/>
      <path d="M ${x3 + 1.5} ${yBot} L ${x3 + 6} ${yEnd - 4} L ${x4 - 6} ${yEnd - 4} L ${x4 - 1.5} ${yBot}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="0.95"/>

      <!-- 4 枚 Ø6mm 黄铜鸡眼扣打孔位 -->
      ${eyeletsSvg}

      <!-- 折痕山折线（四壁垂直棱线 + 顶部翻边折线 + 袋底折线） -->
      <g stroke="${foldStroke}" stroke-width="0.85" stroke-dasharray="3.2 2.2">
        <line x1="${x0}" y1="${yBody}" x2="${x4}" y2="${yBody}"/>
        <line x1="${x0}" y1="${yBot}" x2="${x4}" y2="${yBot}"/>
        <line x1="${x1}" y1="${yCuff}" x2="${x1}" y2="${yBot}"/>
        <line x1="${x2}" y1="${yCuff}" x2="${x2}" y2="${yBot}"/>
        <line x1="${x3}" y1="${yCuff}" x2="${x3}" y2="${yBot}"/>
      </g>

      <!-- 谷折线（左右风琴侧壁中缝内折 + 底部 45° 三角收折线） -->
      <g stroke="${valleyStroke}" stroke-width="0.8" stroke-dasharray="2.4 2">
        <line x1="${g1Mid.toFixed(1)}" y1="${yCuff}" x2="${g1Mid.toFixed(1)}" y2="${yBot}"/>
        <line x1="${x1}" y1="${yBot}" x2="${g1Mid.toFixed(1)}" y2="${(yBot - D * 0.45).toFixed(1)}"/>
        <line x1="${x2}" y1="${yBot}" x2="${g1Mid.toFixed(1)}" y2="${(yBot - D * 0.45).toFixed(1)}"/>
        <line x1="${g2Mid.toFixed(1)}" y1="${yCuff}" x2="${g2Mid.toFixed(1)}" y2="${yBot}"/>
        <line x1="${x3}" y1="${yBot}" x2="${g2Mid.toFixed(1)}" y2="${(yBot - D * 0.45).toFixed(1)}"/>
        <line x1="${x4}" y1="${yBot}" x2="${g2Mid.toFixed(1)}" y2="${(yBot - D * 0.45).toFixed(1)}"/>
      </g>

      <!-- 正面椭圆铭牌参考居中虚框 -->
      <ellipse cx="${(x0 + W / 2).toFixed(1)}" cy="${(yBody + H * 0.54).toFixed(1)}" rx="${Math.round(W * 0.24)}" ry="14" fill="none" stroke="${dimStroke}" stroke-width="0.5" stroke-dasharray="2 2"/>

      <g font-family="serif" fill="${textMain}" text-anchor="middle">
        <text x="${(x0 + W / 2).toFixed(1)}" y="${(yCuff + cuffH / 2 + 1.8).toFixed(1)}" font-size="4.8" fill="${cutStroke}">顶部反折袋口 ${cuffH}mm · Ø6mm 鸡眼扣孔</text>
        <text x="${(x2 + W / 2).toFixed(1)}" y="${(yCuff + cuffH / 2 + 1.8).toFixed(1)}" font-size="4.8" fill="${cutStroke}">后壁反折袋口 · Ø6mm 鸡眼扣孔</text>
        <text x="${(x0 + W / 2).toFixed(1)}" y="${(yBody + H * 0.34).toFixed(1)}" font-size="6.4">① 前壁 FRONT (${W}×${H})</text>
        <text x="${g1Mid.toFixed(1)}" y="${(yBody + H * 0.46).toFixed(1)}" font-size="5.2" fill="${valleyStroke}">② 右风琴折</text>
        <text x="${(x2 + W / 2).toFixed(1)}" y="${(yBody + H * 0.34).toFixed(1)}" font-size="6.4">③ 后壁 BACK (${W}×${H})</text>
        <text x="${g2Mid.toFixed(1)}" y="${(yBody + H * 0.46).toFixed(1)}" font-size="5.2" fill="${valleyStroke}">④ 左风琴折</text>
        <text x="${(x0 + W / 2).toFixed(1)}" y="${(yBot + botH * 0.56).toFixed(1)}" font-size="5" fill="${textSub}">锁底折舌 BOTTOM FLAP</text>
      </g>

      <g stroke="${dimStroke}" stroke-width="0.5" fill="${dimStroke}" font-size="5.4" text-anchor="middle">
        <line x1="${x0}" y1="${yEnd + 9}" x2="${x4}" y2="${yEnd + 9}"/>
        <line x1="${x0}" y1="${yEnd + 6}" x2="${x0}" y2="${yEnd + 12}"/>
        <line x1="${x4}" y1="${yEnd + 6}" x2="${x4}" y2="${yEnd + 12}"/>
        <text x="${(x0 + x4) / 2}" y="${yEnd + 16}" stroke="none">四壁展宽 ${W * 2 + D * 2} mm · 成品袋高 ${H} mm（含 ${cuffH}mm 反折加厚边）</text>
      </g>
    `;
    partNotes = [
      '沿实线裁出四面风琴礼袋，将顶部 26mm 加厚袋口向内反折贴合，并在 4 处圆点打 Ø6mm 鸡眼扣孔',
      '沿蓝绿谷折线将左右风琴侧壁向内收折、粘合右侧边耳并交叉锁合四向袋底，成型立挺不塌边',
      '穿入两根 25mm 宽双面缎带作拱形手提带，并在右上角鸡眼扣处系一只娇俏丝绸蝴蝶结即成',
    ];
  } else if (box.structure === 'hex_hatbox') {
    // 法式圆形高定抱抱桶（Boîte Ronde）1:1 真实毫米工程刀版：
    // ① 2πR 完整圆筒环绕桶壁（含底部锯齿粘合瓣 + 丝带定位线） + ② 圆形桶底片 ØD + ③ 配套圆盒盖 Ø(D+4)
    const diam = Math.round(W * 0.88);
    const R = Math.round(diam / 2);
    const lidR = R + 3;
    const circ = Math.round(Math.PI * diam);
    const toothH = 11;
    const lidRimH = 16;

    contentW = pad * 2 + Math.max(circ + tab + 12, (R + lidR) * 2 + 46);
    const wallX = (contentW - (circ + tab)) / 2;
    const wallY = pad + 8;
    const circlesTopY = wallY + H + toothH + 22;
    contentH = circlesTopY + lidR * 2 + lidRimH + 34;

    // 锯齿状圆底粘合瓣（18 枚等宽梯形小齿，方便手折平滑贴合圆形桶底！）
    const teethCount = 18;
    const toothW = circ / teethCount;
    let teethSvg = '';
    for (let i = 0; i < teethCount; i++) {
      const tx1 = wallX + i * toothW;
      const tx2 = wallX + (i + 1) * toothW;
      const ins = Math.min(3.5, toothW * 0.2);
      teethSvg += `<polygon points="${tx1.toFixed(1)},${(wallY + H).toFixed(1)} ${tx2.toFixed(1)},${(
        wallY + H
      ).toFixed(1)} ${(tx2 - ins).toFixed(1)},${(wallY + H + toothH).toFixed(1)} ${(tx1 + ins).toFixed(1)},${(
        wallY + H + toothH
      ).toFixed(1)}" fill="${tabFill}" stroke="${cutStroke}" stroke-width="0.65"/>`;
    }

    const baseCx = contentW * 0.30;
    const baseCy = circlesTopY + lidR;
    const lidCx = contentW * 0.70;
    const lidCy = circlesTopY + lidR;
    const ribbonGuideY = wallY + Math.round(H * 0.62);
    const crestCenterX = wallX + circ * 0.5;
    const crestCenterY = wallY + Math.round(H * 0.34);

    bodySvg = `
      <!-- ① 圆筒桶壁展开主体（周长 2πR × 桶高 H） -->
      <rect x="${wallX.toFixed(1)}" y="${wallY}" width="${circ}" height="${H}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1.08"/>
      <!-- 右侧接口粘合耳 -->
      <polygon points="${glueTabPolygon(wallX + circ, wallY, wallX + circ, wallY + H, tab, -1)}" fill="${tabFill}" stroke="${cutStroke}" stroke-width="0.75"/>
      <!-- 底部 18 枚圆弧锯齿粘合瓣 -->
      ${teethSvg}

      <!-- 桶壁底部折痕、丝带中线与铭牌居中十字 -->
      <g stroke="${foldStroke}" stroke-width="0.85" stroke-dasharray="3.2 2.2">
        <line x1="${wallX.toFixed(1)}" y1="${wallY + H}" x2="${(wallX + circ).toFixed(1)}" y2="${wallY + H}"/>
        <line x1="${wallX.toFixed(1)}" y1="${ribbonGuideY}" x2="${(wallX + circ).toFixed(1)}" y2="${ribbonGuideY}"/>
      </g>
      <ellipse cx="${crestCenterX.toFixed(1)}" cy="${crestCenterY}" rx="28" ry="15" fill="none" stroke="${valleyStroke}" stroke-width="0.65" stroke-dasharray="2.2 2"/>

      <!-- ② 圆形桶底片 ØD -->
      <circle cx="${baseCx.toFixed(1)}" cy="${baseCy.toFixed(1)}" r="${R}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1.08"/>
      <circle cx="${baseCx.toFixed(1)}" cy="${baseCy.toFixed(1)}" r="${R - 6}" fill="none" stroke="${foldStroke}" stroke-width="0.65" stroke-dasharray="2.4 2"/>
      <line x1="${(baseCx - R).toFixed(1)}" y1="${baseCy.toFixed(1)}" x2="${(baseCx + R).toFixed(1)}" y2="${baseCy.toFixed(1)}" stroke="${dimStroke}" stroke-width="0.45" stroke-dasharray="2 2"/>

      <!-- ③ 配套斜倚圆盒盖面 Ø(D+6mm) + 外翻围边折痕 -->
      <circle cx="${lidCx.toFixed(1)}" cy="${lidCy.toFixed(1)}" r="${lidR + lidRimH * 0.55}" fill="${tabFill}" stroke="${cutStroke}" stroke-width="0.8" stroke-dasharray="3 1.5"/>
      <circle cx="${lidCx.toFixed(1)}" cy="${lidCy.toFixed(1)}" r="${lidR}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1.08"/>
      <circle cx="${lidCx.toFixed(1)}" cy="${lidCy.toFixed(1)}" r="${lidR - 3}" fill="none" stroke="${foldStroke}" stroke-width="0.7"/>

      <!-- 标注与尺寸 -->
      <g font-family="serif" fill="${textMain}" text-anchor="middle">
        <text x="${crestCenterX.toFixed(1)}" y="${wallY + 18}" font-size="6.4">① 法式圆筒抱抱桶展开壁 CYLINDER WALL（展开周长 ${circ} × 桶高 ${H} mm）</text>
        <text x="${crestCenterX.toFixed(1)}" y="${crestCenterY + 2}" font-size="5" fill="${valleyStroke}">正面椭圆铭牌居中贴位</text>
        <text x="${crestCenterX.toFixed(1)}" y="${ribbonGuideY - 3.5}" font-size="4.8" fill="${cutStroke}">── 宽幅丝带与蝴蝶结缠绕基准线 ──</text>
        <text x="${baseCx.toFixed(1)}" y="${(baseCy - 4).toFixed(1)}" font-size="6.2">② 圆形桶底片</text>
        <text x="${baseCx.toFixed(1)}" y="${(baseCy + 7).toFixed(1)}" font-size="5.2" fill="${textSub}">直径 Ø${diam} mm（内圈贴锯齿瓣）</text>
        <text x="${lidCx.toFixed(1)}" y="${(lidCy - 4).toFixed(1)}" font-size="6.2">③ 配套圆盒盖</text>
        <text x="${lidCx.toFixed(1)}" y="${(lidCy + 7).toFixed(1)}" font-size="5.2" fill="${textSub}">盖径 Ø${lidR * 2} mm（外环折边 + 拉丝金边）</text>
      </g>

      <g stroke="${dimStroke}" stroke-width="0.5" fill="${dimStroke}" font-size="5.4" text-anchor="middle">
        <line x1="${wallX.toFixed(1)}" y1="${wallY + H + toothH + 9}" x2="${(wallX + circ).toFixed(1)}" y2="${wallY + H + toothH + 9}"/>
        <line x1="${wallX.toFixed(1)}" y1="${wallY + H + toothH + 6}" x2="${wallX.toFixed(1)}" y2="${wallY + H + toothH + 12}"/>
        <line x1="${(wallX + circ).toFixed(1)}" y1="${wallY + H + toothH + 6}" x2="${(wallX + circ).toFixed(1)}" y2="${wallY + H + toothH + 12}"/>
        <text x="${crestCenterX.toFixed(1)}" y="${wallY + H + toothH + 16}" stroke="none">桶壁周长 ${circ} mm · 成品直径 Ø${diam} mm × 桶高 ${H} mm</text>
      </g>
    `;
    partNotes = [
      '用 350g 哑光厚磅卡纸裁出①号圆筒壁、②号圆底片与③号圆盒盖，桶壁轻轻滚压出圆弧避免硬折痕',
      '将桶壁右侧粘合耳收圆粘成圆筒，把底部 18 枚锯齿粘合瓣向内折起 90° 后稳稳贴牢②号圆底片',
      '沿丝带基准线环绕宽缎带并系双耳蝴蝶结，③号盒盖可扣合赠礼或斜倚在花桶一侧作巴黎陈列',
    ];
  } else {
    // popup_card: 立体弹跳花卡（双折对开卡片 + 外封舌 + 内部 V 折弹跳机关槽位）
    const flapH = 34;
    const cardW = W;
    const cardH = H;
    const spineX = pad + cardW;
    const topY = pad + flapH;
    contentW = pad * 2 + cardW * 2;
    contentH = pad * 2 + cardH + flapH + 28;

    const popW = cardW * 0.56;
    const popY = topY + cardH * 0.56;
    const popH = 34;

    bodySvg = `
      <!-- 左右卡面与上封盖舌 -->
      <rect x="${pad}" y="${topY}" width="${cardW}" height="${cardH}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1.05"/>
      <rect x="${spineX}" y="${topY}" width="${cardW}" height="${cardH}" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1.05"/>
      <path d="M ${pad} ${topY} L ${pad + 18} ${pad} L ${spineX - 18} ${pad} L ${spineX} ${topY} Z" fill="${panelFill}" stroke="${cutStroke}" stroke-width="1"/>

      <!-- 中缝谷折线（双折主脊） -->
      <line x1="${spineX}" y1="${topY}" x2="${spineX}" y2="${topY + cardH}" stroke="${valleyStroke}" stroke-width="1.15" stroke-dasharray="4 2.2"/>
      <line x1="${pad}" y1="${topY}" x2="${spineX}" y2="${topY}" stroke="${foldStroke}" stroke-width="0.9" stroke-dasharray="3.2 2.2"/>

      <!-- 立体弹跳 V 折花架机关（实线切口 + 虚线山谷折痕） -->
      <rect x="${(spineX - popW / 2).toFixed(1)}" y="${popY.toFixed(1)}" width="${popW.toFixed(
      1
    )}" height="${popH}" fill="none" stroke="${cutStroke}" stroke-width="1.05"/>
      <line x1="${(spineX - popW / 2).toFixed(1)}" y1="${popY.toFixed(1)}" x2="${(spineX - popW / 2).toFixed(
      1
    )}" y2="${(popY + popH).toFixed(1)}" stroke="${foldStroke}" stroke-width="1" stroke-dasharray="2.8 2"/>
      <line x1="${(spineX + popW / 2).toFixed(1)}" y1="${popY.toFixed(1)}" x2="${(spineX + popW / 2).toFixed(
      1
    )}" y2="${(popY + popH).toFixed(1)}" stroke="${foldStroke}" stroke-width="1" stroke-dasharray="2.8 2"/>
      <line x1="${spineX}" y1="${popY.toFixed(1)}" x2="${spineX}" y2="${(popY + popH).toFixed(
      1
    )}" stroke="${cutStroke}" stroke-width="0.95" stroke-dasharray="5 1.8 1.2 1.8"/>

      <!-- 火漆封缄圆位提示 -->
      <circle cx="${(pad + cardW / 2).toFixed(1)}" cy="${(pad + flapH * 0.45).toFixed(
      1
    )}" r="9" fill="none" stroke="${cutStroke}" stroke-width="0.8" stroke-dasharray="2 1.8"/>
      <text x="${(pad + cardW / 2).toFixed(1)}" y="${(pad + flapH * 0.45 + 1.8).toFixed(
      1
    )}" text-anchor="middle" font-size="4.4" fill="${cutStroke}">火漆位</text>

      <g font-family="serif" fill="${textMain}" text-anchor="middle">
        <text x="${pad + cardW / 2}" y="${topY + cardH * 0.34}" font-size="6.8">① 封面页 COVER</text>
        <text x="${pad + cardW / 2}" y="${topY + cardH * 0.41}" font-size="5" fill="${textSub}">${escapeXml(
      box.boxTitle
    )}</text>
        <text x="${spineX + cardW / 2}" y="${topY + cardH * 0.34}" font-size="6.8">② 赠言内页 MESSAGE</text>
        <text x="${spineX}" y="${popY - 4}" font-size="5" fill="${valleyStroke}">③ 弹跳机关（上下实线切开，推向内侧成 V 折）</text>
      </g>
    `;
    partNotes = [
      '沿实线裁出尖顶法式信封背屏与底托，将中央③号 V 折机关向内推折并粘合十棱折纸花瓶口袋',
      '将雪梨纸衬入花瓶口袋并插入花材（可 100% 藏住花茎），瓶颈处系丝绸蝴蝶结并贴上椭圆棉纸铭牌',
      '合上时平整如一封法式情书并滴上粉黛火漆印，展开后立即在桌面立体站立成不凋花信艺术品',
    ];
  }

  const sheetWidthMm = Math.round(contentW);
  const sheetHeightMm = Math.round(contentH);
  const fitsA4 =
    (sheetWidthMm <= 210 && sheetHeightMm <= 297) ||
    (sheetWidthMm <= 297 && sheetHeightMm <= 210);
  const paperFitLabel = fitsA4
    ? `适配标准 A4 单张打印（展幅 ${sheetWidthMm} × ${sheetHeightMm} mm）`
    : `建议 A3 单张打印或 A4 拼接（展幅 ${sheetWidthMm} × ${sheetHeightMm} mm）`;

  const structMeta = STRUCTURE_MAP[box.structure];
  const palette = PALETTE_MAP[box.paperPalette];
  const footerY = sheetHeightMm - 15;

  const watermarkLayer = watermarked
    ? `<g opacity="${isPrint ? '0.16' : '0.13'}" transform="rotate(-24 ${sheetWidthMm / 2} ${
        sheetHeightMm / 2
      })">
        <text x="${sheetWidthMm / 2}" y="${sheetHeightMm / 2 - 14}" text-anchor="middle" font-size="16" font-family="Georgia,serif" fill="${cutStroke}" letter-spacing="2">PAPIER FLORA · 预览水印</text>
        <text x="${sheetWidthMm / 2}" y="${sheetHeightMm / 2 + 8}" text-anchor="middle" font-size="9" font-family="serif" fill="${textMain}">解锁 ¥0.99 获取 1:1 无水印毫米印刷矢量刀版图</text>
      </g>`
    : '';

  const svgString = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${sheetWidthMm}mm" height="${sheetHeightMm}mm" viewBox="0 0 ${sheetWidthMm} ${sheetHeightMm}">
  <defs>
    <pattern id="hatchDark" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="4" stroke="rgba(200,165,106,0.34)" stroke-width="0.9"/>
    </pattern>
    <pattern id="hatchPrint" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="4" stroke="rgba(139,30,56,0.22)" stroke-width="0.8"/>
    </pattern>
    <pattern id="mmGrid" width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M 10 0 L 0 0 0 10" fill="none" stroke="${
        isPrint ? 'rgba(35,31,29,0.045)' : 'rgba(235,221,200,0.05)'
      }" stroke-width="0.35"/>
    </pattern>
  </defs>
  <rect width="${sheetWidthMm}" height="${sheetHeightMm}" fill="${bg}"/>
  <rect width="${sheetWidthMm}" height="${sheetHeightMm}" fill="url(#mmGrid)"/>
  <rect x="6" y="6" width="${sheetWidthMm - 12}" height="${
    sheetHeightMm - 12
  }" fill="none" stroke="${dimStroke}" stroke-width="0.45" opacity="0.5"/>

  <!-- 顶部图纸标题栏 -->
  <text x="12" y="15" font-family="Georgia,serif" font-size="6.4" font-weight="700" fill="${textMain}" letter-spacing="0.8">PAPIER FLORA · 纸花匣 1:1 工程刀版图</text>
  <text x="${sheetWidthMm - 12}" y="15" text-anchor="end" font-size="5.2" fill="${textSub}">${escapeXml(
    structMeta?.name || ''
  )} · ${W}×${D}×${H}mm · ${box.paperGsm}g ${escapeXml(palette?.name || '')}</text>

  ${bodySvg}

  <!-- 底部 50mm 实物校准标尺与图例 -->
  <g transform="translate(12, ${footerY})">
    <text x="0" y="-2.5" font-size="4.6" fill="${textSub}">实物打印 1:1 校准标尺（打印后用直尺核对满格 = 5.0 cm）</text>
    <rect x="0" y="0" width="50" height="4.2" fill="none" stroke="${textMain}" stroke-width="0.6"/>
    <rect x="0" y="0" width="10" height="4.2" fill="${textMain}"/>
    <rect x="20" y="0" width="10" height="4.2" fill="${textMain}"/>
    <rect x="40" y="0" width="10" height="4.2" fill="${textMain}"/>
    <text x="0" y="9.2" font-size="4.2" fill="${textSub}">0</text>
    <text x="25" y="9.2" text-anchor="middle" font-size="4.2" fill="${textSub}">25</text>
    <text x="50" y="9.2" text-anchor="end" font-size="4.2" fill="${textSub}">50 mm</text>
  </g>

  <g transform="translate(${Math.max(82, sheetWidthMm - 118)}, ${footerY + 1})" font-size="4.8" fill="${textSub}">
    <line x1="0" y1="2" x2="12" y2="2" stroke="${cutStroke}" stroke-width="1.1"/>
    <text x="15" y="3.5">实线裁切</text>
    <line x1="42" y1="2" x2="54" y2="2" stroke="${foldStroke}" stroke-width="0.9" stroke-dasharray="2.8 1.8"/>
    <text x="57" y="3.5">虚线折痕</text>
    <rect x="84" y="-0.5" width="9" height="4.5" fill="${tabFill}" stroke="${cutStroke}" stroke-width="0.5"/>
    <text x="96" y="3.5">涂胶粘耳</text>
  </g>

  ${watermarkLayer}
</svg>`;

  return {
    svgString,
    sheetWidthMm,
    sheetHeightMm,
    paperFitLabel,
    fitsA4,
    partNotes,
  };
}

/**
 * 随盒附赠的 A4 可打印剪贴纸花零件页 SVG（按用户实际插的花材自动排布，带虚线剪裁边与插签底舌）
 */
export function generatePaperFlowersCutSheetSvg(
  box: BoxConfig,
  stems: FlowerStemPlacement[],
  pureBloomMode = false
): string {
  const sheetW = 210;
  const sheetH = 297;
  const cols = 4;
  const cellW = 44;
  const cellH = 68;
  const startX = 16;
  const startY = 34;

  const filtered = pureBloomMode
    ? stems.filter((st) => {
        const m = BOTANICAL_MAP[st.botanicalId];
        return !m || m.category !== 'foliage' || st.botanicalId === 'golden_wheat' || st.botanicalId === 'velvet_bow_pick' || st.botanicalId === 'wax_seal_charm';
      })
    : stems;
  const list = filtered.slice(0, 12);
  const itemsSvg = list
    .map((stem, idx) => {
      const meta = BOTANICAL_MAP[stem.botanicalId];
      if (!meta) return '';
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cellW + 2);
      const y = startY + row * (cellH + 4);
      const inner = getBotanicalSvgInner(stem.botanicalId, pureBloomMode ? false : stem.withLeaves !== false);
      return `
        <g transform="translate(${x}, ${y})">
          <rect x="0" y="0" width="${cellW}" height="${cellH}" rx="4" fill="#FCFDFB" stroke="#C9788D" stroke-width="0.48" stroke-dasharray="2.4 1.8"/>
          <svg x="3" y="2" width="${cellW - 6}" height="${cellH - 13}" viewBox="0 0 120 180">
            ${inner}
          </svg>
          <text x="${cellW / 2}" y="${cellH - 3.5}" text-anchor="middle" font-size="3.6" fill="#2A544E">#${
        idx + 1
      } ${escapeXml(meta.name)}</text>
        </g>
      `;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}mm" height="${sheetH}mm" viewBox="0 0 ${sheetW} ${sheetH}">
  <rect width="${sheetW}" height="${sheetH}" fill="#EFF7F4"/>
  <rect x="8" y="8" width="${sheetW - 16}" height="${sheetH - 16}" fill="none" stroke="#6F9C92" stroke-width="0.55"/>
  <rect x="10.5" y="10.5" width="${sheetW - 21}" height="${sheetH - 21}" fill="none" stroke="#D2B676" stroke-width="0.35"/>
  <text x="16" y="20" font-family="Georgia,serif" font-size="7.2" font-weight="700" fill="#1D3A37">PAPIER FLORA · 莫奈可剪贴纸花零件页（A4）</text>
  <text x="16" y="27" font-size="4.4" fill="#4E756E">作品：${escapeXml(box.boxTitle)} · ${
    pureBloomMode ? '纯花无叶高定版' : '带叶自然原枝版'
  } · 共 ${list.length} 枝花材 · 建议 250g 哑光棉纸打印剪下</text>
  ${itemsSvg}
  <text x="${sheetW / 2}" y="${sheetH - 14}" text-anchor="middle" font-size="4.4" fill="#5A837C">纸花匣 Papier Flora · 吉维尼莲池手工纸艺</text>
</svg>`;
}
