from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from search_format import read_terms, write_terms


class SearchFormatTest(unittest.TestCase):
    def test_reads_back_what_it_wrote(self):
        terms = {"صلاة": [0, 1, 300, 2, 598180, 255], "prayer": [5, 1], "patience": [0, 3, 1, 1, 2, 128], "a": [70000, 1, 70001, 1]}
        with TemporaryDirectory() as folder:
            path = Path(folder) / "terms-0.bin"
            for each in (terms, {}):
                write_terms(path, each)
                self.assertEqual(read_terms(path), each)


if __name__ == "__main__":
    unittest.main()
