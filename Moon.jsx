import React from "react";
import { moonShape } from "./moon.js";

/** `part` is the age of the moon. South of the equator the lit side is the other way round. */
export default function Moon({ part, south = false, ...rest }) {
  const { path, waning } = moonShape(part);
  return (
    <svg viewBox="-10.5 -10.5 21 21" aria-hidden="true" {...rest}>
      <circle r="10" fill="#fff" opacity=".1" />
      <path d={path} fill="#fff1c9" transform={waning === south ? undefined : "scale(-1 1)"} />
    </svg>
  );
}
