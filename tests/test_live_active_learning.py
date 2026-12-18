"""Fast synthetic checks for live-loop split, budget, determinism and fairness."""
import unittest

import numpy as np

from scripts.run_ml_core import FAST_MODEL, LIVE_MODEL, active_learning
from backend.main import split_target_indices


class LiveLoopTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        rng = np.random.default_rng(321)
        cls.targets = [f"G{i}" for i in range(260)]
        cls.genes = [f"E{i}" for i in range(5)]
        cls.x = rng.normal(size=(260, 8)).astype(np.float32)
        cls.y = (cls.x[:, :5] + rng.normal(scale=.1, size=(260, 5))).astype(np.float32)
        cls.test_x = rng.normal(size=(10, 8)).astype(np.float32)
        cls.test_y = rng.normal(size=(10, 5)).astype(np.float32)
        cls.test_targets = [f"T{i}" for i in range(10)]
        cls.degs = {target: np.zeros(5, dtype=bool) for target in cls.test_targets}

    def run_loop(self, seed, policy, events=None):
        return active_learning(self.x, self.y, self.targets, self.test_x, self.test_y,
                               self.test_targets, self.genes, self.degs, seed, policy,
                               FAST_MODEL, progress_callback=(events.append if events is not None else None))

    def test_ten_rounds_twenty_unique_genes_and_retraining(self):
        events = []
        result = self.run_loop(999, "blend", events)
        self.assertEqual(len(result["batches"]), 10)
        genes = [item["gene"] for batch in result["batches"] for item in batch["genes"]]
        self.assertEqual(len(genes), 200)
        self.assertEqual(len(set(genes)), 200)
        stages = [event["stage"] for event in events]
        self.assertEqual(sum(stage in {"training", "retraining"} for stage in stages), 11)
        self.assertEqual(sum(stage == "revealing" for stage in stages), 10)
        reveal_positions = [index for index, stage in enumerate(stages) if stage == "revealing"]
        for index in reveal_positions:
            self.assertEqual(stages[index + 1], "retraining")

    def test_initial_acquisition_and_blind_partitions_are_disjoint(self):
        train, blind = split_target_indices(500, 7)
        self.assertEqual(len(set(train) & set(blind)), 0)
        self.assertEqual(len(blind), 100)
        self.assertEqual(set(train) | set(blind), set(range(500)))
        result = self.run_loop(7, "blend")
        initial = set(result["initial_indices"])
        acquisition = {self.targets.index(gene) for batch in result["batches"] for gene in (item["gene"] for item in batch["genes"])}
        self.assertEqual(len(initial & acquisition), 0)
        self.assertTrue(initial <= set(range(len(self.targets))))
        self.assertTrue(acquisition <= set(range(len(self.targets))))

    def test_seed_reproduces_and_different_seed_changes_batches(self):
        first = self.run_loop(123, "blend")
        repeat = self.run_loop(123, "blend")
        other = self.run_loop(124, "blend")
        names = lambda run: [[gene["gene"] for gene in batch["genes"]] for batch in run["batches"]]
        self.assertEqual(first["initial_indices"], repeat["initial_indices"])
        self.assertEqual(names(first), names(repeat))
        self.assertEqual(first["PDS_curve"], repeat["PDS_curve"])
        self.assertNotEqual(first["initial_indices"], other["initial_indices"])
        self.assertNotEqual(names(first), names(other))

    def test_active_and_random_share_initial_labels_and_budget(self):
        active = self.run_loop(42, "blend")
        random = self.run_loop(42, "uniform")
        self.assertEqual(active["initial_indices"], random["initial_indices"])
        self.assertEqual(len(active["PDS_curve"]), len(random["PDS_curve"]))
        self.assertEqual([len(batch["genes"]) for batch in active["batches"]], [20] * 10)
        self.assertEqual([len(batch["genes"]) for batch in random["batches"]], [20] * 10)

    def test_live_blend_updates_after_each_revealed_batch(self):
        # A simple deterministic calibrator keeps this a fast synthetic test;
        # the real API fits isotonic calibration only on initial-label holdout.
        class IdentityCalibrator:
            def predict(self, values):
                return values

        events = []
        result = active_learning(
            self.x, self.y, self.targets, self.test_x, self.test_y,
            self.test_targets, self.genes, self.degs, 19, "uncertainty",
            LIVE_MODEL, ridge_blend_alpha=.5,
            uncertainty_calibrator=IdentityCalibrator(), bald_noise_variance=.1,
            progress_callback=events.append,
        )
        self.assertEqual(len(result["batches"]), 10)
        self.assertEqual([len(batch["genes"]) for batch in result["batches"]], [20] * 10)
        selected = [item["gene"] for batch in result["batches"] for item in batch["genes"]]
        self.assertEqual(len(selected), 200)
        self.assertEqual(len(set(selected)), 200)
        self.assertEqual(result["incremental_training_updates"], 10)
        self.assertEqual(result["update_epochs_per_batch"], 5)
        stages = [event["stage"] for event in events]
        reveal_positions = [index for index, stage in enumerate(stages) if stage == "revealing"]
        retrain_positions = [index for index, stage in enumerate(stages) if stage == "retraining"]
        self.assertEqual(len(reveal_positions), 10)
        self.assertEqual(len(retrain_positions), 10)
        self.assertTrue(all(stages[reveal + 1] == "retraining" for reveal in reveal_positions))


if __name__ == "__main__":
    unittest.main()
