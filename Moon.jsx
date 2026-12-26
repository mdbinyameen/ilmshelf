import React, { useId } from "react";
import { moonShape } from "./moon.js";

/** The near side of the moon, lit as it is now. `part` is its age. South of the equator it stands upside down. */
export default function Moon({ part, south = false, ...rest }) {
  const id = useId();
  const { path, waning } = moonShape(part);
  const face = <image href="/moon.webp" x="-10" y="-10" width="20" height="20" />;
  return (
    <svg viewBox="-10 -10 20 20" aria-hidden="true" {...rest}>
      <mask id={id} maskUnits="userSpaceOnUse" x="-11" y="-11" width="22" height="22">
        <path d={path} fill="#fff" stroke="#fff" strokeWidth=".3" transform={waning ? "scale(-1 1)" : undefined} style={{ filter: "blur(.25px)" }} />
      </mask>
      <g transform={south ? "rotate(180)" : undefined}>
        <g opacity=".14">{face}</g>
        <g mask={`url(#${id})`} style={{ filter: "brightness(1.3)" }}>{face}</g>
      </g>
    </svg>
  );
}
