export function MuchaArchFiligree({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* 穆夏新艺术运动对称植物藤蔓冠饰（精细黄铜单线） */}
      <path
        d="M18 68 C68 62 110 24 210 18 C310 24 352 62 402 68"
        stroke="#A6864C"
        strokeWidth="0.95"
        strokeOpacity="0.65"
      />
      <path
        d="M52 68 C102 52 142 30 210 26 C278 30 318 52 368 68"
        stroke="#7D1D34"
        strokeWidth="0.7"
        strokeOpacity="0.42"
      />
      {/* 左右卷草细枝 */}
      <path
        d="M148 34 C132 22 114 28 118 40 C121 48 134 45 133 37"
        stroke="#A6864C"
        strokeWidth="0.85"
        strokeOpacity="0.7"
      />
      <path
        d="M272 34 C288 22 306 28 302 40 C299 48 286 45 287 37"
        stroke="#A6864C"
        strokeWidth="0.85"
        strokeOpacity="0.7"
      />
      {/* 顶冠三叶花蕾纹章 */}
      <path
        d="M210 8 C204 16 205 24 210 30 C215 24 216 16 210 8 Z"
        fill="#7D1D34"
        fillOpacity="0.78"
      />
      <path
        d="M210 28 C199 22 192 24 190 30 C197 32 204 31 210 28 Z"
        fill="#A6864C"
        fillOpacity="0.75"
      />
      <path
        d="M210 28 C221 22 228 24 230 30 C223 32 216 31 210 28 Z"
        fill="#A6864C"
        fillOpacity="0.75"
      />
      <circle cx="176" cy="24" r="2" fill="#A6864C" fillOpacity="0.65" />
      <circle cx="244" cy="24" r="2" fill="#A6864C" fillOpacity="0.65" />
    </svg>
  );
}

export function MuchaSectionDivider({ numeral }: { numeral: string }) {
  return (
    <div className="flex items-center gap-4 my-2 select-none" aria-hidden="true">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#A6864C]/45 to-[#241E1B]/20" />
      <div className="flex items-center gap-2.5 px-3 py-1 border border-[#A6864C]/45 bg-[#FFFDF9]">
        <span className="w-1.5 h-1.5 rotate-45 bg-[#7D1D34]" />
        <span className="font-serif italic text-xs tracking-[0.22em] text-[#7D1D34]">{numeral}</span>
        <span className="w-1.5 h-1.5 rotate-45 bg-[#7D1D34]" />
      </div>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#A6864C]/45 to-[#241E1B]/20" />
    </div>
  );
}

export function DiptyqueOvalCrest({
  topText = 'PAPIER FLORA',
  bottomText = 'ATELIER · PARIS',
  compact = false,
}: {
  topText?: string;
  bottomText?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`inline-flex flex-col items-center justify-center rounded-[999px] border border-[#241E1B]/75 bg-[#FFFDF9] text-center shadow-2xs ${
        compact ? 'px-4 py-1.5' : 'px-7 py-3'
      }`}
      style={{
        boxShadow: 'inset 0 0 0 2px #fffdf9, inset 0 0 0 3px rgba(166,134,76,0.55)',
      }}
    >
      <span
        className={`font-serif font-semibold tracking-[0.18em] text-[#241E1B] leading-none ${
          compact ? 'text-[10px]' : 'text-xs'
        }`}
      >
        {topText}
      </span>
      <span
        className={`font-serif italic text-[#7D1D34] leading-none ${
          compact ? 'text-[9px] mt-0.5' : 'text-[11px] mt-1'
        }`}
      >
        {bottomText}
      </span>
    </div>
  );
}
