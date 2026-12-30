import unittest

import corrections


class Corrections(unittest.TestCase):
    def test_only_listed_translations_are_hidden(self):
        listed = corrections.LIST["hide"]["english"]["bukhari"]
        rows = corrections.hide_wrong("english", "bukhari", [{"hadithnumber": n, "text": "words"} for n in ["1", *listed]])
        self.assertEqual([row["text"] for row in rows], ["words", *[""] * len(listed)])

    def test_stray_code_goes_and_words_stay(self):
        def clean(text):
            return corrections.STRAY.sub("", text)
        self.assertEqual(clean("کفر ہے ۔ <ہیڈنگ 2> </ہیڈنگ 2>"), "کفر ہے ۔")
        self.assertEqual(clean("إِذَا يَغْشَىٰ ﴿<http : //tanzil.net/>﴾ وَالنَّهَارِ"), "إِذَا يَغْشَىٰ وَالنَّهَارِ")
        self.assertEqual(clean("Mu'adh>br> Was"), "Mu'adh Was")
        # Empty ayah brackets show that the source lost something, so they stay.
        self.assertEqual(clean("نے : ﴿﴾ سے لے کر﴿﴾ تک"), "نے : ﴿﴾ سے لے کر﴿﴾ تک")

    def test_a_listed_hadith_that_is_missing_stops_the_build(self):
        with self.assertRaises(AssertionError):
            corrections.hide_wrong("english", "bukhari", [{"hadithnumber": "1", "text": "words"}])

    def test_a_wrong_selected_hadith_and_ayah_are_not_shown(self):
        rows = [{"id": n, "title": "title", "hadith_text": "words"} for n in ["1", *corrections.LIST["selected"]["es"]]]
        self.assertEqual([(row["title"], row["hadith_text"]) for row in corrections.hide_selected("es", rows)],
                         [("title", "words"), ("title", ""), ("", "")])
        chapters = corrections.hide_ayahs("hausa_gummi", [["words"] * 60 for _ in range(35)])
        self.assertEqual([f"{i}:{j}" for i, c in enumerate(chapters, 1) for j, text in enumerate(c, 1) if text != "words"], corrections.LIST["ayahs"]["hausa_gummi"])


if __name__ == "__main__":
    unittest.main()
