import unittest

from build_study import study_rows


class JoinTests(unittest.TestCase):
    def setUp(self):
        self.suspension = [
            {"cds": "00100010010001", "count": "2", "rate": "1.0", "enrollment": "200"},
            {"cds": "00100010010002", "count": "*", "rate": "*", "enrollment": "40"},
        ]
        self.frpm = [{"cds": "00100010010001", "frpmShare": 0.5}, {"cds": "00100010010002", "frpmShare": 0.6}]
        self.race = {"00100010010001": {"enrollment": 200, "asian": 20, "black": 40, "hispanic": 100}}
        self.schools = {"00100010010001": {"low": 0, "high": 5}, "00100010010002": {"low": 0, "high": 5}}

    def test_cds_join_and_unique_student_rate(self):
        rows = study_rows([{"cds": "00100010010001", "clear": True}], self.suspension, self.frpm, self.race, self.schools)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["cds"], "00100010010001")
        self.assertEqual(rows[0]["flag"], 1)
        self.assertEqual(rows[0]["rate"], 1.0)
        self.assertEqual(rows[0]["district"], "0010001")

    def test_suppressed_defiance_count_is_missing_not_zero(self):
        rows = study_rows([{"cds": "00100010010002", "clear": False}], self.suspension, self.frpm, self.race, self.schools)
        self.assertEqual(rows, [])

    def test_nonmatching_cds_does_not_join(self):
        rows = study_rows([{"cds": "00100010010003", "clear": False}], self.suspension, self.frpm, self.race, self.schools)
        self.assertEqual(rows, [])

    def test_missing_frpm_does_not_remove_observed_outcome(self):
        rows = study_rows([{"cds": "00100010010001", "clear": False}], self.suspension, [], self.race, self.schools)
        self.assertEqual(len(rows), 1)
        self.assertIsNone(rows[0]["frpmShare"])

    def test_clustered_inference_requires_two_mixed_districts(self):
        rows = [{"cds": "00100010010001", "district": "0010001", "flag": 1, "rate": 0.0, "enrollment": 200, "gradeSpan": 5, "frpmShare": .5,
                 "raceShares": {"asian": .1, "black": .2, "americanIndian": 0, "filipino": 0, "hispanic": .5, "pacificIslander": 0, "twoOrMore": 0, "notReported": 0}},
                {"cds": "00100010010002", "district": "0020002", "flag": 0, "rate": 0.1, "enrollment": 200, "gradeSpan": 5, "frpmShare": .5,
                 "raceShares": {"asian": .1, "black": .2, "americanIndian": 0, "filipino": 0, "hispanic": .5, "pacificIslander": 0, "twoOrMore": 0, "notReported": 0}}]
        from build_study import regression
        self.assertFalse(regression(rows, district_fixed_effects=True, clustered=True)["estimable"])


if __name__ == "__main__":
    unittest.main()
