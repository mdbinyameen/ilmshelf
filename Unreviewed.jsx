import React from "react";

/** Marks words or choices made for IlmShelf. docs/content-review.md lists them. Remove it only when the review is recorded there. */
export default function Unreviewed({ what = "Written for IlmShelf." }) {
  return <small className="unreviewed">{what} No scholar has reviewed this yet.</small>;
}
