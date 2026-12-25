import React, { useId } from "react";
import { audioKind, watchKind } from "./device-kind.js";
import "./device-art.css";

// Drawn here, not photographs, so no maker's picture is copied. Watch colours are those of the watch apps.
const rings = ["#f8c46c", "#f2937b", "#8fd8b8", "#b9a5f2", "#86c5ee"];
const face = { ground: "#131629", surface: "#343956", cream: "#f1eefc", muted: "#b3afce", accent: "#f8c46c", ink: "#2a1c05" };

/** Two gradients, light and dark, with ids that are safe on a page with several drawings. */
function useShade() {
  const id = useId();
  const fill = (name) => `url(#${id}${name})`;
  const stops = (name, colours, turn) => (
    <linearGradient id={id + name} gradientTransform={turn ? "rotate(90)" : undefined}>
      {colours.map((colour, i) => <stop key={i} offset={i / (colours.length - 1)} stopColor={colour} />)}
    </linearGradient>
  );
  return { fill, defs: (
    <defs>
      {stops("metal", ["#8d9391", "#e9ecea", "#a4aaa8", "#5e6462"])}
      {stops("band", ["#1b1f38", "#3a4066", "#181b31"])}
      {stops("white", ["#ffffff", "#e9e8e4", "#bdbcb8"], true)}
      {stops("dark", ["#4b5254", "#23282a", "#121516"], true)}
      {stops("lens", ["#2d3b49", "#10171d", "#2a2440"])}
    </defs>
  ) };
}

const arc = (cx, cy, r, from, to) => {
  const at = (degrees) => [cx + r * Math.cos((degrees * Math.PI) / 180), cy + r * Math.sin((degrees * Math.PI) / 180)].map((n) => n.toFixed(2)).join(" ");
  return `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`;
};

/** The watch with IlmShelf open on it, showing the same prayer as the phone. */
export function WatchArt({ name, apple, prayer, time, logged = [] }) {
  const { defs, fill } = useShade();
  const kind = watchKind(name, apple);
  if (kind === "apple") return (
    <svg viewBox="0 0 220 280" aria-hidden="true">
      {defs}
      <path d="M62 78 72 4h76l10 74ZM62 202l10 74h76l10-74Z" fill={fill("band")} />
      <rect x="176" y="108" width="11" height="30" rx="5" fill={fill("metal")} /><rect x="177" y="154" width="5" height="34" rx="2.5" fill={fill("metal")} />
      <rect x="38" y="52" width="142" height="176" rx="44" fill={fill("metal")} /><rect x="43" y="57" width="132" height="166" rx="39" fill="#050707" />
      <rect x="49" y="63" width="120" height="154" rx="33" fill={face.ground} />
      {rings.map((colour, i) => <rect key={colour} x="54" y="68" width="110" height="144" rx="28" pathLength="100" fill="none" strokeLinecap="round" strokeWidth="4.5" stroke={logged[i] ? colour : face.surface} strokeDasharray="15.5 84.5" strokeDashoffset={-(i * 20 + 14)} />)}
      <text x="109" y="110" textAnchor="middle" fontSize="10" fill={face.muted}>{prayer ? "Next" : "Welcome to"}</text>
      <text x="109" y="136" textAnchor="middle" className="artSerif" fontSize="24" fill={face.cream}>{prayer || "IlmShelf"}</text>
      <text x="109" y="152" textAnchor="middle" fontSize="9.5" fill={face.accent}>{time || "Send times from phone"}</text>
      <rect x="72" y="162" width="74" height="28" rx="14" fill={face.accent} /><text x="109" y="180" textAnchor="middle" fontSize="12" fill={face.ink}>Start</text>
    </svg>
  );
  return (
    <svg viewBox="0 0 220 280" aria-hidden="true">
      {defs}
      <path d="M66 86 76 4h68l10 82ZM66 194l10 82h68l10-82Z" fill={fill("band")} />
      <rect x="190" y="108" width="12" height="20" rx="5" fill={kind === "cushion" ? "#df7a3c" : fill("metal")} /><rect x="190" y="150" width="12" height="20" rx="5" fill={fill("metal")} />
      {kind === "cushion" ? <rect x="20" y="50" width="180" height="180" rx="58" fill={fill("metal")} /> : <circle cx="110" cy="140" r="90" fill={fill("metal")} />}
      <circle cx="110" cy="140" r="83" fill="#050707" /><circle cx="110" cy="140" r="77" fill={face.ground} />
      {rings.map((colour, i) => <path key={colour} d={arc(110, 140, 70, -85 + i * 72, -23 + i * 72)} fill="none" strokeLinecap="round" strokeWidth="5" stroke={logged[i] ? colour : face.surface} />)}
      <text x="110" y="105" textAnchor="middle" fontSize="11" fill={face.muted}>{prayer ? "Next" : "Welcome to"}</text>
      <text x="110" y="134" textAnchor="middle" className="artSerif" fontSize="28" fill={face.cream}>{prayer || "IlmShelf"}</text>
      <text x="110" y="151" textAnchor="middle" fontSize="11.5" fill={face.accent}>{time || "Send times from phone"}</text>
      <rect x="69" y="160" width="82" height="31" rx="15.5" fill={face.accent} /><text x="110" y="180" textAnchor="middle" fontSize="13" fill={face.ink}>Start</text>
    </svg>
  );
}

export function AudioArt({ name }) {
  const { defs, fill } = useShade();
  const kind = audioKind(name);
  if (kind === "headphones") return (
    <svg viewBox="0 0 260 220" aria-hidden="true">
      {defs}
      <path d="M52 130C44 6 216 6 208 130" fill="none" stroke={fill("dark")} strokeWidth="15" strokeLinecap="round" /><path d="M70 92C84 22 176 22 190 92" fill="none" stroke="#596164" strokeWidth="5" />
      {[1, -1].map((side) => (
        <g key={side} transform={side < 0 ? "matrix(-1 0 0 1 260 0)" : undefined}>
          <rect x="70" y="104" width="27" height="84" rx="13" fill="#3c4447" /><rect x="34" y="98" width="46" height="96" rx="23" fill={fill("dark")} /><path d="M43 122v46" stroke="#69757a" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
  const bud = kind === "buds" ? (
    <><ellipse cx="96" cy="87" rx="15" ry="18" fill="#7d8588" transform="rotate(-24 96 87)" /><circle cx="68" cy="78" r="32" fill={fill("dark")} /><circle cx="61" cy="70" r="16" fill="none" stroke="#7a8589" strokeWidth="2" /></>
  ) : (
    <><ellipse cx="98" cy="66" rx="14" ry="17" fill="#c9c8c4" transform="rotate(-22 98 66)" /><rect x="55" y="58" width="22" height="88" rx="11" fill={fill("white")} /><circle cx="72" cy="58" r="28" fill={fill("white")} /><ellipse cx="62" cy="48" rx="4" ry="9" fill="#3b4244" transform="rotate(28 62 48)" /><path d="M59 138h14" stroke="#9ba09e" strokeWidth="4" strokeLinecap="round" /></>
  );
  return (
    <svg viewBox="0 0 260 220" aria-hidden="true">
      {defs}
      <rect x="62" y="126" width="136" height="84" rx="34" fill={fill(kind === "buds" ? "dark" : "white")} /><path d="M64 153h132" stroke="#0003" strokeWidth="2" /><circle cx="130" cy="174" r="3" fill="#6fcf97" />
      <g transform="translate(8 -8)">{bud}</g><g transform="matrix(-1 0 0 1 252 -8)">{bud}</g>
    </svg>
  );
}

/** The words sit in the lens, as they do in the glasses view. */
export function GlassesArt({ kind, verse }) {
  const { defs, fill } = useShade();
  if (kind === "headset") return (
    <svg viewBox="0 0 320 180" aria-hidden="true">
      {defs}
      <path d="M40 92C20 58 60 18 160 18s140 40 120 74" fill="none" stroke={fill("dark")} strokeWidth="16" />
      <path d="M36 82c0-22 18-32 42-34 54-5 110-5 164 0 24 2 42 12 42 34 0 44-14 80-58 80-30 0-40-30-66-30s-36 30-66 30c-44 0-58-36-58-80Z" fill={fill("metal")} />
      <path d="M44 84c0-18 14-26 36-28 54-5 106-5 160 0 22 2 36 10 36 28 0 38-12 70-50 70-26 0-38-30-66-30s-40 30-66 30c-38 0-50-32-50-70Z" fill={fill("lens")} />
      <text x="160" y="92" textAnchor="middle" className="artArabic" fontSize="24" fill="#fff" direction="rtl">{verse?.arabic}</text>
      <text x="160" y="112" textAnchor="middle" fontSize="10" fill="#ffe9b0">{verse?.english}</text>
    </svg>
  );
  return (
    <svg viewBox="0 0 320 180" aria-hidden="true">
      {defs}
      <path d="M34 62 8 40M286 62l26-22" stroke="#23282a" strokeWidth="10" strokeLinecap="round" />
      <path d="M26 52c44-14 94-12 118 0 10 4 22 4 32 0 24-12 74-14 118 0 8 3 8 14 5 26-9 44-24 68-66 68-34 0-50-20-56-46-3-13-31-13-34 0-6 26-22 46-56 46-42 0-57-24-66-68-3-12-3-23 5-26Z" fill={fill("dark")} />
      <path d="M36 62c34-9 74-9 98 0 6 3 4 14 1 26-5 28-19 46-48 46-34 0-46-20-53-56-2-9-2-15 2-16ZM284 62c-34-9-74-9-98 0-6 3-4 14-1 26 5 28 19 46 48 46 34 0 46-20 53-56 2-9 2-15-2-16Z" fill={fill("lens")} />
      <path d="m48 72 26-6-22 40ZM200 72l26-6-22 40Z" fill="#ffffff14" />
      {[85, 235].map((x) => <text key={x} x={x} y="99" textAnchor="middle" className="artArabic" fontSize="16" fill="#fff" direction="rtl">{verse?.arabic}</text>)}
      {[85, 235].map((x) => <text key={x} x={x} y="114" textAnchor="middle" fontSize="5.6" fill="#ffe9b0">{verse?.english}</text>)}
    </svg>
  );
}

/** A picture of the device with its state under it. It is faint until the device is there. */
export default function DeviceCard({ on, title, children, art }) {
  return (
    <div className="deviceCard" data-on={Boolean(on)}>
      {art}
      <b>{title}</b>
      <span>{children}</span>
    </div>
  );
}
