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


if __name__ == "__main__":
    unittest.main()
