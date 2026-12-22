import React from "react";

export default function ReportReading({ reference, source, label = "Report a mistake" }) {
  const body = [
    "Reading: " + reference,
    source && "Source: " + source,
    "",
    "What needs correcting?",
    "",
    "What should it say? Please include a reference or edition if you have one.",
    "",
    "This is a public issue. Leave out personal information.",
  ].filter((line) => line !== undefined && line !== false).join("\n");
  const params = new URLSearchParams({ title: "Reading correction: " + reference, body });
  return (
    <a className="readingCorrection" href={"https://github.com/mdbinyameen/ilmshelf/issues/new?" + params}
      target="_blank" rel="noreferrer">
      {label} ↗
    </a>
  );
}
