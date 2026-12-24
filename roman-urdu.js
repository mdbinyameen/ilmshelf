const letters = {
  ا: "a", آ: "aa", ب: "b", پ: "p", ت: "t", ٹ: "ṭ", ث: "s", ج: "j", چ: "ch", ح: "h", خ: "kh", د: "d", ڈ: "ḍ", ذ: "z", ر: "r", ڑ: "ṛ", ز: "z", ژ: "zh", س: "s", ش: "sh", ص: "s", ض: "z", ط: "t", ظ: "z", ع: "‘", غ: "gh", ف: "f", ق: "q", ک: "k", گ: "g", ل: "l", م: "m", ن: "n", ں: "n", و: "w", ہ: "h", ھ: "h", ء: "’", ی: "y", ے: "e", ئ: "y", ۓ: "e", "ٰ": "a", "َ": "a", "ِ": "i", "ُ": "u", "ّ": "",
};

export function romanUrdu(text) {
  return String(text || "")
    .split(/([\s،؛,.!?؟]+)/u)
    .map((part) => /[\u0600-\u06ff]/u.test(part) ? [...part].map((char) => letters[char] ?? char).join("") : part)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
