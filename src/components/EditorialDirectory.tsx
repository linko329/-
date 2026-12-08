import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { AtelierPreset } from '../types';
import {
  ATELIER_PRESETS,
  PALETTE_MAP,
  STRUCTURE_MAP,
  getBotanicalSvgInner,
} from '../engine/botanicals';
import { MuchaSectionDivider } from './MuchaOrnaments';

interface EditorialDirectoryProps {
  activePresetId: string;
  onJumpToSection: (sectionId: string) => void;
  onSelectPreset: (preset: AtelierPreset) => void;
}

const CHAPTERS = [
  {
    roman: 'I',
    id: 'section-box-3d',
    title: '择匣定尺 · 3D 立体折叠展台',
    french: 'Architecture & Pliage',
    summary: '4 款法式盒型 · 毫米级长宽高 · 平面刀版 0% ↔ 立体花匣 100% 实时折叠',
  },
  {
    roman: 'II',
    id: 'section-flora',
    title: '采花入匣 · 雷杜德植物标本画案',
    french: 'Herbier & Composition',
    summary: '27 种手绘水彩花材亲手拖拽造型 · 盒口饱满度与花市真实成本同步测算',
  },
  {
    roman: 'III',
    id: 'section-dieline',
    title: '工程刀版 · 1:1 真实毫米铜版图纸',
    french: 'Patron 1:1 & Gabarit',
    summary: '随尺寸滑块数学重绘矢量展开图 · 50mm 实物校准标尺 · 配套 A4 剪贴纸花页',
  },
  {
    roman: 'IV',
    id: 'section-delivery',
    title: '礼赠交付 · 火漆拆礼与花店处方笺',
    french: 'Cérémonie & Ordonnance',
    summary: '可转发微信亲手启封的 3D 火漆礼匣链接 · 线下花店鲜花配方单 · 3:4 画报海报',
  },
];

export function EditorialDirectory({
  activePresetId,
  onJumpToSection,
  onSelectPreset,
}: EditorialDirectoryProps) {
  return (
    <section
      id="section-directory"
      className="relative max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-20 scroll-mt-20"
    >
      <MuchaSectionDivider numeral="SOMMAIRE" />

      {/* Officine Buly 1803 古籍印刷风格目录账册 */}
      <div className="mt-8 mb-12 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#241E1B] tracking-tight">
            本期目录
          </h2>
          <p className="text-sm text-[#5C5149] mt-2">
            循着工坊四章，从一张棉纸折出整束永不凋谢的花礼；或从下方四幅植物图谱样匣直接入座。
          </p>
        </div>
        <span className="font-serif italic text-sm text-[#7D1D34]">
          Catalogue d’Hiver · N° 12
        </span>
      </div>

      {/* 极简书册点线目录行（淘汰臃肿 SaaS 圆角卡片） */}
      <div className="buly-folio px-6 sm:px-10 py-4 divide-y divide-[#241E1B]/12">
        {CHAPTERS.map((ch, idx) => (
          <motion.button
            key={ch.id}
            type="button"
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ delay: idx * 0.05, duration: 0.42 }}
            onClick={() => onJumpToSection(ch.id)}
            className="group w-full py-5 sm:py-6 text-left flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-4 cursor-pointer transition-colors hover:bg-[#FAF5EB]/70 -mx-3 px-3"
          >
            <div className="flex items-baseline gap-4 shrink-0">
              <span className="font-serif italic text-xl font-semibold text-[#A6864C] w-7">
                {ch.roman}.
              </span>
              <span className="font-serif text-lg sm:text-xl font-bold text-[#241E1B] group-hover:text-[#7D1D34] transition-colors">
                {ch.title}
              </span>
            </div>

            <span className="hidden lg:block flex-1 h-3 ledger-dots mx-2" />

            <div className="sm:ml-auto lg:ml-0 flex items-center justify-between sm:justify-end gap-4 pl-11 sm:pl-0">
              <span className="font-serif italic text-xs text-[#8B7F75] hidden sm:inline">
                {ch.french}
              </span>
              <span className="w-7 h-7 rounded-full border border-[#241E1B]/20 flex items-center justify-center text-[#5C5149] group-hover:border-[#7D1D34] group-hover:bg-[#7D1D34] group-hover:text-[#FFFDF9] transition-colors shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>

            <p className="w-full text-xs text-[#6E6158] pl-11 sm:pl-11 -mt-1">
              {ch.summary}
            </p>
          </motion.button>
        ))}
      </div>

      {/* 四幅策展植物图谱样匣（Herbarium Specimen Plates） */}
      <div className="mt-16">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-7">
          <h3 className="font-serif text-2xl font-bold text-[#241E1B]">
            馆藏冬日样匣图谱 · 一键载入改装
          </h3>
          <span className="font-serif italic text-xs text-[#8B7F75]">
            Planches Botaniques N° 01 — 04
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {ATELIER_PRESETS.map((preset, idx) => {
            const palette = PALETTE_MAP[preset.box.paperPalette];
            const struct = STRUCTURE_MAP[preset.box.structure];
            const isActive = activePresetId === preset.id;
            // 取该样匣前 2 枝代表性水彩花材作为版画插图
            const featuredIds = Array.from(new Set(preset.stems.map((s) => s.botanicalId))).slice(
              -2
            );

            return (
              <motion.button
                key={preset.id}
                type="button"
                whileHover={{ y: -4 }}
                transition={{ duration: 0.25 }}
                onClick={() => {
                  onSelectPreset(preset);
                  onJumpToSection('section-box-3d');
                }}
                className={`herbarium-plate group text-left p-5 flex flex-col justify-between transition-all cursor-pointer ${
                  isActive ? 'ring-1 ring-[#7D1D34] ring-offset-4 ring-offset-[#F7F3EC]' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-serif italic text-[#8B7F75] mb-3">
                    <span>Planche N° 0{idx + 1}</span>
                    <span>{preset.occasion}</span>
                  </div>

                  {/* 标本版画窗：真实展示该套花匣的水彩花材与纸色 */}
                  <div className="relative h-36 mb-4 monet-gallery-stage border border-[#A6864C]/30 flex items-end justify-center overflow-hidden">
                    <div
                      className="absolute top-2.5 left-2.5 w-4 h-4 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: palette?.outerHex || '#7D1D34' }}
                      title={palette?.name}
                    />
                    <div className="flex items-end justify-center -space-x-5 pb-1">
                      {featuredIds.map((bid, bIdx) => (
                        <svg
                          key={bid}
                          width="76"
                          height="114"
                          viewBox="0 0 120 180"
                          className={`transition-transform duration-300 group-hover:scale-105 ${
                            bIdx === 0 ? '-rotate-8' : 'rotate-8'
                          }`}
                          dangerouslySetInnerHTML={{ __html: getBotanicalSvgInner(bid) }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="font-serif italic text-xs text-[#7D1D34]">
                    {preset.frenchName}
                  </div>
                  <div className="font-serif text-lg font-bold text-[#241E1B] mt-0.5 group-hover:text-[#7D1D34] transition-colors">
                    {preset.name}
                  </div>
                  <div className="text-[11px] text-[#7D6E64] mt-1">
                    {struct?.name} · {preset.stems.length} 枝手绘花材
                  </div>
                  <p className="mt-2.5 text-xs text-[#5C5149] leading-relaxed line-clamp-2">
                    {preset.story}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#241E1B]/12 flex items-center justify-between text-xs">
                  <span className="tabular-nums text-[#8B7F75]">
                    {preset.box.widthMm}×{preset.box.depthMm}×{preset.box.heightMm}mm
                  </span>
                  <span className="font-serif font-semibold text-[#7D1D34]">
                    {isActive ? '当前陈列' : '载入案台 →'}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
