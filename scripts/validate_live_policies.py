#!/usr/bin/env python3
"""Paired offline policy comparison on validation seeds (separate from judge seeds)."""
import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.main import split_target_indices
from scripts import run_ml_core as ml


def prepare(oracle):
    data_dir = Path(__import__("os").environ.get("CELL_DATA_DIR", ROOT / "data" / "replogle_2022"))
    dataset = "K562_essential" if oracle == "K562" else "RPE1_essential"
    screen = ml.load_screen(dataset, data_dir / ml.FILES[dataset])
    hvg = ml.control_hvgs(screen.control_profiles, len(screen.genes))
    genes = [screen.genes[index] for index in hvg]
    prior = ml.coexpression_prior(screen, hvg, seed=42)
    feature_by_gene = {gene: prior[index] for index, gene in enumerate(screen.genes)}
    x = np.stack([feature_by_gene.get(target.upper(), np.zeros(prior.shape[1])) for target in screen.targets])
    y = np.stack([screen.delta_by_target[target][hvg] for target in screen.targets])
    return screen, genes, x, y


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--oracle", choices=("K562", "RPE1", "both"), default="both")
    parser.add_argument("--seeds", type=int, default=20)
    parser.add_argument("--start-seed", type=int, default=1001)
    parser.add_argument("--output", default="public/ml_core_policy_validation.json")
    parser.add_argument("--resume", action="store_true", help="Resume matching completed seed rows from --output.")
    args = parser.parse_args()
    policies = {
        "uncertainty_only": ("uncertainty", 1.0),
        "diversity_only": ("diversity", 0.0),
        "bald_plus_diversity": ("bald", 0.7),
    }
    output_path = Path(args.output)
    if args.resume and output_path.exists():
        result = json.loads(output_path.read_text(encoding="utf-8"))
        if result.get("validation_seed_values") != list(range(args.start_seed, args.start_seed + args.seeds)):
            raise ValueError("Cannot resume: validation seed schedule differs from saved artifact")
    else:
        result = {
            "status": "running", "validation_seed_values": list(range(args.start_seed, args.start_seed + args.seeds)),
            "live_test_seeds_excluded": [1, 7, 42, 123, 999],
            "model_config": {"members": ml.LIVE_MODEL.ensemble_members, "hidden_layers": list(ml.LIVE_MODEL.hidden_layer_sizes), "max_iter": ml.LIVE_MODEL.max_iter},
            "selection_rule": "Choose the policy with highest mean paired ALC-AUC margin over unchanged Uniform Random; break exact mean-margin ties by higher win rate.",
            "datasets": {},
        }
    for oracle in (("K562", "RPE1") if args.oracle == "both" else (args.oracle,)):
        screen, genes, all_x, all_y = prepare(oracle)
        rows = result.get("datasets", {}).get(oracle, {}).get("runs", [])
        completed_seeds = {row["seed"] for row in rows}
        for seed in result["validation_seed_values"]:
            if seed in completed_seeds:
                continue
            started = time.perf_counter()
            train_idx, test_idx = split_target_indices(len(screen.targets), seed, ml.TEST_FRACTION)
            train_targets = [screen.targets[index] for index in train_idx]
            test_targets = [screen.targets[index] for index in test_idx]
            x, y, test_x, test_y = all_x[train_idx], all_y[train_idx], all_x[test_idx], all_y[test_idx]
            degs = ml.true_deg_sets(screen, test_targets, ml.control_hvgs(screen.control_profiles, len(screen.genes)))
            initial = ml.initial_label_indices(len(x), seed)
            tuning = ml.tune_live_blend(x[initial], y[initial], [train_targets[index] for index in initial], genes, seed, ml.LIVE_MODEL)
            random = ml.active_learning(
                x, y, train_targets, test_x, test_y, test_targets, genes, degs, seed, "uniform", ml.LIVE_MODEL,
                ridge_blend_alpha=tuning["alpha"], uncertainty_calibrator=tuning["calibrator"],
                bald_noise_variance=tuning["bald_noise_variance"],
            )
            run = {"seed": seed, "alpha": tuning["alpha"], "random_ALC_AUC": random["ALC_AUC"], "policies": {}}
            for name, (acquisition, weight) in policies.items():
                active = ml.active_learning(
                    x, y, train_targets, test_x, test_y, test_targets, genes, degs, seed,
                    acquisition, ml.LIVE_MODEL, uncertainty_weight=weight,
                    ridge_blend_alpha=tuning["alpha"], uncertainty_calibrator=tuning["calibrator"],
                    bald_noise_variance=tuning["bald_noise_variance"],
                )
                run["policies"][name] = {
                    "ALC_AUC": active["ALC_AUC"],
                    "margin": active["ALC_AUC"] - random["ALC_AUC"],
                    "final_PDS": active["final_metrics"]["PDS"],
                }
            run["runtime_seconds"] = time.perf_counter() - started
            rows.append(run)
            print(json.dumps({"oracle": oracle, **run}, separators=(",", ":")), flush=True)
            result["datasets"][oracle] = {"runs": rows}
            output_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        summaries = {}
        for policy in policies:
            margins = np.asarray([row["policies"][policy]["margin"] for row in rows])
            summaries[policy] = {
                "mean_margin": float(margins.mean()), "sd_margin": float(margins.std(ddof=1)),
                "win_rate": float(np.mean(margins > 0)),
                "mean_active_ALC_AUC": float(np.mean([row["policies"][policy]["ALC_AUC"] for row in rows])),
                "sd_active_ALC_AUC": float(np.std([row["policies"][policy]["ALC_AUC"] for row in rows], ddof=1)),
                "mean_random_ALC_AUC": float(np.mean([row["random_ALC_AUC"] for row in rows])),
                "sd_random_ALC_AUC": float(np.std([row["random_ALC_AUC"] for row in rows], ddof=1)),
            }
        selected = max(summaries, key=lambda name: (summaries[name]["mean_margin"], summaries[name]["win_rate"]))
        result["datasets"][oracle].update({"summaries": summaries, "selected_policy": selected})
        output_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    result["status"] = "complete"
    output_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
