import { cn } from "@/lib/utils";

export type SceneKind = "admin" | "pj" | "mahasiswa" | "profile" | "default";

const COPY: Record<SceneKind, { title: string; items: string[]; colors: [string,string,string] }> = {
  admin: { title: "Control Campus", items: ["Kelola", "Pantau", "Amankan"], colors: ["#cdb7ea", "#b9d7f2", "#f3d9c9"] },
  pj: { title: "PJ Mission Desk", items: ["Catat", "Ingatkan", "Laporkan"], colors: ["#b9d7f2", "#cfe7d6", "#f4e2b8"] },
  mahasiswa: { title: "Study Corner", items: ["Belajar", "Hadir", "Kumpul"], colors: ["#cfe7d6", "#d8c9f0", "#f6dccf"] },
  profile: { title: "My Safe Space", items: ["Profil", "Keamanan", "Tema"], colors: ["#f3d9c9", "#cdb7ea", "#cfe7d6"] },
  default: { title: "Campus Hub", items: ["Ruang", "Kuliah", "Digital"], colors: ["#cdb7ea", "#b9d7f2", "#cfe7d6"] },
};

export function CampusScene({ kind = "default", className }: { kind?: SceneKind; className?: string }) {
  const c = COPY[kind];
  return (
    <div className={cn("campus-scene", className)} aria-hidden="true">
      <div className="scene-orb scene-orb-a" style={{ background: c.colors[0] }} />
      <div className="scene-orb scene-orb-b" style={{ background: c.colors[1] }} />
      <div className="scene-orb scene-orb-c" style={{ background: c.colors[2] }} />
      <svg viewBox="0 0 420 260" className="scene-svg" role="img">
        <defs>
          <linearGradient id={`floor-${kind}`} x1="0" x2="1">
            <stop offset="0%" stopColor={c.colors[1]} stopOpacity="0.55" />
            <stop offset="100%" stopColor={c.colors[0]} stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={`b1-${kind}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#fffaf4" />
            <stop offset="100%" stopColor={c.colors[2]} />
          </linearGradient>
          <linearGradient id={`b2-${kind}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor={c.colors[0]} />
          </linearGradient>
          <filter id={`shadow-${kind}`} x="-10%" y="-10%" width="140%" height="160%">
            <feDropShadow dx="0" dy="14" stdDeviation="8" floodColor="#7a6a8a" floodOpacity="0.18" />
          </filter>
        </defs>

        {/* floating stars */}
        <g className="float-y">
          <circle cx="44" cy="54" r="4" fill="#f2c98a" />
          <path d="M362 38l5 10 10 5-10 5-5 10-5-10-10-5 10-5z" fill="#f2c98a" fillOpacity="0.8" />
          <circle cx="318" cy="72" r="3" fill="#ffffff" />
        </g>

        {/* ground */}
        <ellipse cx="210" cy="205" rx="170" ry="34" fill={`url(#floor-${kind})`} />
        <ellipse cx="210" cy="205" rx="132" ry="22" fill="#ffffff" fillOpacity="0.35" />

        {/* back building */}
        <g filter={`url(#shadow-${kind})`} className="float-y-slow">
          <path d="M78 168V92l58-30 58 30v76z" fill={`url(#b1-${kind})`} stroke="#d9cde8" strokeWidth="2" />
          <path d="M136 62l58 30v18l-58-30-58 30V92z" fill={c.colors[0]} fillOpacity="0.75" />
          {Array.from({length:8}).map((_,i)=>{
            const row=Math.floor(i/4), col=i%4; const x=96+col*20; const y=104+row*26;
            return <rect key={i} x={x} y={y} width="12" height="16" rx="4" fill="#fff" fillOpacity={row===0?0.9:0.65} stroke="#d9cde8" />;
          })}
          <path d="M126 168v-28a10 10 0 0 1 20 0v28z" fill="#fff4df" stroke="#e6d3b0" strokeWidth="2" />
        </g>

        {/* front building */}
        <g filter={`url(#shadow-${kind})`} className="float-y">
          <path d="M214 176V108l62-28 62 28v68z" fill={`url(#b2-${kind})`} stroke="#d9cde8" strokeWidth="2" />
          <path d="M276 80l62 28v14l-62-28-62 28V108z" fill={c.colors[1]} fillOpacity="0.85" />
          {Array.from({length:6}).map((_,i)=>{
            const row=Math.floor(i/3), col=i%3; const x=232+col*24; const y=122+row*24;
            return <rect key={i} x={x} y={y} width="14" height="14" rx="5" fill={row===0?"#fff7e6":"#ffffff"} fillOpacity="0.9" stroke="#d9cde8" />;
          })}
          <path d="M266 176v-24a10 10 0 0 1 20 0v24z" fill="#f6efe6" stroke="#e2d5c8" strokeWidth="2" />
        </g>

        {/* floating book/laptop */}
        <g className="float-y-delayed">
          <rect x="304" y="156" width="54" height="34" rx="8" fill="#fff" stroke="#d9cde8" strokeWidth="2" />
          <rect x="310" y="162" width="42" height="20" rx="4" fill={c.colors[1]} fillOpacity="0.45" />
          <path d="M298 190h66l-6 8h-54z" fill="#efe8f7" stroke="#d9cde8" strokeWidth="2" />
        </g>

        {/* mini chibi */}
        <g className="float-y">
          <circle cx="68" cy="170" r="14" fill="#ffe8d6" stroke="#e7d2c3" strokeWidth="2" />
          <path d="M54 168c2-12 10-18 14-18s12 6 14 18" fill="#6f5a7a" />
          <circle cx="63" cy="172" r="1.8" fill="#5a4a63" />
          <circle cx="73" cy="172" r="1.8" fill="#5a4a63" />
          <path d="M65 178c2 2 4 2 6 0" stroke="#8a6a76" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <path d="M52 198c0-10 7-16 16-16s16 6 16 16v10H52z" fill={c.colors[0]} stroke="#d3c2e6" strokeWidth="2" />
          <path d="M84 194l10-6" stroke="#e7d2c3" strokeWidth="3" strokeLinecap="round" />
          <path d="M52 194l-8-8" stroke="#e7d2c3" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* label pills */}
        <g className="float-y-slow">
          <rect x="18" y="18" rx="12" ry="12" width="112" height="30" fill="#ffffff" fillOpacity="0.82" stroke="#eadff5" />
          <text x="34" y="38" fontSize="12" fontWeight="700" fill="#7a5ea3">{c.title}</text>
        </g>
        {c.items.map((t, i) => (
          <g key={t} className={i===1?"float-y-delayed":"float-y-slow"}>
            <rect x={250 + i*48 - (i===2?24:0)} y={24 + (i===1?14:0)} rx="10" width={i===2?72:44} height="24" fill="#ffffff" fillOpacity="0.78" stroke="#eadff5" />
            <text x={262 + i*48 - (i===2?24:0)} y={40 + (i===1?14:0)} fontSize="10" fontWeight="700" fill="#7a6d8f">{t}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
