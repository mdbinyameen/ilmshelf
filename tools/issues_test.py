import unittest

from issues import after, released


class ReleasedTest(unittest.TestCase):
    def test_finished_issues_are_told_and_unfinished_ones_move_on(self):
        calls = []

        def api(path, method="GET", **fields):
            if method != "GET":
                calls.append((method, path, fields))
                return {"number": 9}
            if path.startswith("milestones"):
                return [{"number": 4, "title": "2.0.1"}]
            return [
                {"number": 1, "state": "closed", "state_reason": "completed"},
                {"number": 2, "state": "open"},
                {"number": 3, "state": "closed", "state_reason": "not_planned"},
                {"number": 5, "state": "closed", "state_reason": "completed", "pull_request": {}},
            ]

        released("2.1.0", api)
        self.assertEqual([(method, path) for method, path, _ in calls], [
            ("POST", "milestones"), ("POST", "issues/1/comments"), ("PATCH", "issues/2"), ("PATCH", "milestones/4")])
        self.assertEqual(calls[2][2], {"milestone": 9})
        self.assertEqual(calls[3][2], {"title": "2.1.0", "state": "closed"})

    def test_next_version(self):
        self.assertEqual(after("2.0.9"), "2.0.10")


if __name__ == "__main__":
    unittest.main()
