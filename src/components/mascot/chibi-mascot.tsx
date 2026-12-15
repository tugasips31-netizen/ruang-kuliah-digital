import { cn } from "@/lib/utils";

export type MascotPose = "welcome" | "login" | "signup";

type PoseConfig = {
  accent: string;
  soft: string;
  prop: "book" | "sparkle" | "pencil";
  bubble: string;
};

const POSES: Record<MascotPose, PoseConfig> = {
  welcome: { accent: "var(--primary)", soft: "var(--primary-soft)", prop: "book", bubble: "var(--warning-soft)" },
  login: { accent: "#8fb3d9", soft: "#eef5fb", prop: "sparkle", bubble: "#f3eef9" },
  signup: { accent: "#d79ab2", soft: "#fbf0f4", prop: "pencil", bubble: "#f0f7f2" },
};

function BookProp({ accent }: { accent: string }) {
  return (
    <g className="mascot-float-delayed">
      <path d="M58 150c18-10 38-10 56 0v34c-18-8-38-8-56 0z" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2.2" />
      <path d="M114 150c18-10 38-10 56 0v34c-18-8-38-8-56 0z" fill={accent} fillOpacity="0.12" stroke={accent} strokeWidth="2.2" />
      <path d="M114 150v34" stroke={accent} strokeWidth="2.2" />
      <path d="M72 162h28M72 170h22" stroke={accent} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M128 162h28M128 170h20" stroke={accent} strokeWidth="2" strokeLinecap="round" opacity="0.55" />
    </g>
  );
}

function SparkleProp({ accent }: { accent: string }) {
  return (
    <g className="mascot-twinkle">
      <path d="M170 58l5 11 11 5-11 5-5 11-5-11-11-5 11-5z" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.6" />
      <path d="M46 64l4 8 8 4-8 4-4 8-4-8-8-4 8-4z" fill="#f2c98a" fillOpacity="0.5" stroke="#e8b86f" strokeWidth="1.4" />
      <circle cx="188" cy="128" r="4" fill="#f2c98a" />
      <circle cx="38" cy="126" r="3" fill={accent} fillOpacity="0.45" />
    </g>
  );
}

function PencilProp() {
  return (
    <g className="mascot-float-delayed">
      <g transform="rotate(18 160 146)">
        <rect x="150" y="118" width="16" height="52" rx="4" fill="#f6d7a8" stroke="#d8b07a" strokeWidth="1.8" />
        <rect x="150" y="118" width="16" height="10" rx="3" fill="#f2a7b8" />
        <path d="M150 170l8 16 8-16z" fill="#f7ead8" stroke="#d8b07a" strokeWidth="1.8" />
        <path d="M155 180l3 6 3-6z" fill="#7a6a86" />
      </g>
      <g className="mascot-twinkle">
        <path d="M54 132l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f2c98a" fillOpacity="0.55" />
      </g>
    </g>
  );
}

/**
 * Original chibi mascot for Ruang Kuliah Digital.
 * Pure SVG + CSS animation (no external assets, no copyrighted character).
 */
export function ChibiMascot({
  pose = "welcome",
  className,
  size = 280,
  showNote = true,
}: {
  pose?: MascotPose;
  className?: string;
  size?: number;
  showNote?: boolean;
}) {
  const cfg = POSES[pose];
  const bodyBob = pose === "welcome" ? "mascot-bob" : pose === "login" ? "mascot-bob-slow" : "mascot-bob";
  const leftArm = pose === "welcome" ? "mascot-wave" : "mascot-arm-rest";
  const rightArm = pose === "signup" ? "mascot-wave-small" : "mascot-arm-rest-right";

  return (
    <div
      className={cn("mascot-root relative mx-auto select-none", className)}
      style={{ width: size, maxWidth: "100%" }}
      aria-hidden="true"
    >
      {/* soft blob backdrop */}
      <div className="absolute inset-0 -z-10">
        <div className="mascot-blob absolute left-[8%] top-[10%] h-[78%] w-[84%] rounded-[46%_54%_52%_48%/52%_44%_56%_48%]" style={{ background: "var(--glow-1)" }} />
        <div className="mascot-blob-alt absolute right-[6%] top-[18%] h-[38%] w-[38%] rounded-full" style={{ background: "var(--glow-2)" }} />
      </div>

      <svg viewBox="0 0 220 240" className="h-auto w-full overflow-visible" role="img">
        <defs>
          <linearGradient id={`hair-${pose}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6f5a7a" />
            <stop offset="100%" stopColor="#584765" />
          </linearGradient>
          <linearGradient id={`shirt-${pose}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={cfg.accent} stopOpacity="0.95" />
            <stop offset="100%" stopColor={cfg.accent} stopOpacity="0.72" />
          </linearGradient>
        </defs>

        {/* floating sparkles around */}
        <g className="mascot-twinkle">
          <circle cx="28" cy="58" r="3.5" fill="#f2c98a" />
          <circle cx="196" cy="86" r="2.8" fill={cfg.accent} fillOpacity="0.55" />
        </g>
        <g className="mascot-float-delayed">
          <path d="M192 42c0-6 4-10 10-10-2 5 0 9 5 11-5 2-8 6-9 11-1-5-3-9-6-12z" fill="#f2c98a" fillOpacity="0.75" />
        </g>

        {/* shadow */}
        <ellipse cx="110" cy="214" rx="54" ry="10" fill="#6a5878" fillOpacity="0.12" className="mascot-shadow" />

        <g className={bodyBob}>
          {/* legs */}
          <g>
            <path d="M92 182l-6 22" stroke="#d8cfc8" strokeWidth="10" strokeLinecap="round" />
            <path d="M128 182l6 22" stroke="#d8cfc8" strokeWidth="10" strokeLinecap="round" />
            <ellipse cx="84" cy="206" rx="14" ry="7" fill="#7a6b86" />
            <ellipse cx="136" cy="206" rx="14" ry="7" fill="#7a6b86" />
            <ellipse cx="84" cy="204" rx="8" ry="3" fill="#fff" fillOpacity="0.28" />
            <ellipse cx="136" cy="204" rx="8" ry="3" fill="#fff" fillOpacity="0.28" />
          </g>

          {/* body / uniform */}
          <path d="M72 132c4-18 18-28 38-28s34 10 38 28l4 34c1 10-6 18-16 18H84c-10 0-17-8-16-18z" fill={`url(#shirt-${pose})`} />
          <path d="M95 108l15 18 15-18" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />
          <path d="M110 126v28" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <circle cx="110" cy="140" r="2.2" fill="#fff" fillOpacity="0.85" />
          <path d="M86 160h48" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.25" />
          {/* collar */}
          <path d="M96 112l14 10 14-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />

          {/* left arm (wave) */}
          <g className={leftArm} style={{ transformOrigin: "76px 136px" }}>
            <path d="M78 136c-14 2-24 10-30 24" fill="none" stroke={cfg.accent} strokeWidth="11" strokeLinecap="round" />
            <circle cx="46" cy="162" r="7" fill="#f6dccf" />
            {/* tiny waving lines */}
            {pose === "welcome" ? (
              <g className="mascot-wave-lines">
                <path d="M34 146c-4-2-6-5-6-8" fill="none" stroke={cfg.accent} strokeWidth="1.8" strokeLinecap="round" />
                <path d="M28 154c-4-1-7-4-8-7" fill="none" stroke={cfg.accent} strokeWidth="1.6" strokeLinecap="round" />
              </g>
            ) : null}
          </g>

          {/* right arm */}
          <g className={rightArm} style={{ transformOrigin: "144px 136px" }}>
            <path d="M142 136c14 4 24 14 30 28" fill="none" stroke={cfg.accent} strokeWidth="11" strokeLinecap="round" />
            <circle cx="174" cy="166" r="7" fill="#f6dccf" />
          </g>

          {/* neck */}
          <rect x="103" y="100" width="14" height="12" rx="5" fill="#f6dccf" />

          {/* head */}
          <g className="mascot-head" style={{ transformOrigin: "110px 84px" }}>
            {/* hair back */}
            <path d="M58 86c0-34 22-56 52-56s52 22 52 56c0 10-2 20-6 28-4-10-10-16-18-18-10 12-24 18-40 18-10 0-20-2-28-6-6 2-10 6-12 12-2-10-2-22 0-34z" fill="url(#hair-welcome)" />
            {/* face */}
            <ellipse cx="110" cy="86" rx="38" ry="34" fill="#fbe8dd" />
            {/* blush */}
            <ellipse cx="86" cy="96" rx="7" ry="4.5" fill="#f2aebb" fillOpacity="0.55" />
            <ellipse cx="134" cy="96" rx="7" ry="4.5" fill="#f2aebb" fillOpacity="0.55" />
            {/* eyes */}
            <g className="mascot-blink">
              <ellipse cx="96" cy="86" rx="3.6" ry="4.4" fill="#4a3f52" />
              <ellipse cx="124" cy="86" rx="3.6" ry="4.4" fill="#4a3f52" />
              <circle cx="97.5" cy="84.2" r="1.3" fill="#fff" />
              <circle cx="125.5" cy="84.2" r="1.3" fill="#fff" />
            </g>
            {/* brows & smile */}
            <path d="M89 76c4-3 9-3 13 0" fill="none" stroke="#6a5a72" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M118 76c4-3 9-3 13 0" fill="none" stroke="#6a5a72" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M103 101c4 4 10 4 14 0" fill="none" stroke="#6a5a72" strokeWidth="2" strokeLinecap="round" />
            {/* hair front/bangs */}
            <path d="M72 82c2-24 16-38 38-38s36 14 38 38c-8-10-18-14-30-10-6-8-14-10-24-6-10-2-17 2-22 10-2 2-2 4 0 6z" fill={`url(#hair-${pose})`} />
            {/* ahoge */}
            <path d="M118 34c6-8 14-10 22-6-6 2-9 6-8 12" fill="none" stroke="#6f5a7a" strokeWidth="2.4" strokeLinecap="round" />
            {/* star hair clip */}
            <path d="M146 70l3.2 6.6 7.2 1-5.2 5.1 1.2 7.1-6.4-3.4-6.4 3.4 1.2-7.1-5.2-5.1 7.2-1z" fill="#f2c98a" stroke="#eab86f" strokeWidth="1" />
          </g>
        </g>

        {/* prop */}
        {cfg.prop === "book" ? <BookProp accent={cfg.accent} /> : null}
        {cfg.prop === "sparkle" ? <SparkleProp accent={cfg.accent} /> : null}
        {cfg.prop === "pencil" ? <PencilProp /> : null}
      </svg>

      {/* tiny floating note badge */}
      {showNote ? (
        <div className="mascot-float absolute -right-1 top-6 hidden rounded-2xl border border-line bg-surface/90 px-3 py-1.5 text-[0.62rem] font-semibold text-primary shadow-sm backdrop-blur sm:block">
          {pose === "welcome" ? "halo! ✨" : pose === "login" ? "welcome back ♡" : "yuk gabung!"}
        </div>
      ) : null}
    </div>
  );
}

export function MascotDecor({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden="true">
      <span className="mascot-float absolute left-[6%] top-[12%] text-xl text-primary/25">✦</span>
      <span className="mascot-float-delayed absolute right-[10%] top-[16%] text-lg text-warning/35">✧</span>
      <span className="mascot-float absolute bottom-[18%] left-[10%] text-base text-primary/20">♡</span>
      <span className="mascot-twinkle absolute right-[14%] bottom-[22%] h-3 w-3 rounded-full bg-primary/15" />
      <span className="mascot-float-delayed absolute left-[18%] bottom-[30%] h-2 w-2 rounded-full bg-warning/30" />
    </div>
  );
}
