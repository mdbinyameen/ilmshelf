// QuranEnc puts footnote markers such as [1] in the text, but the notes are not
// shown here. Hide the markers on display and keep the packaged text verbatim.
export const withoutNoteMarks = (text) => text.replace(/\s*\[\d+\]/g, "");
