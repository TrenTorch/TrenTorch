"""
pytest data/app_data/13-research-papers/02-transformers-llms/14-looped-language-models/02-q-exit-gating/tests.py
"""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from _load import load_solution  # noqa: E402

_module = load_solution("research-ouro-q-exit-gating")
compute_exit_distribution = _module.compute_exit_distribution


def test_1_hand_computed_example():
    lambdas = np.array([[0.20, 0.50, 0.60, 0.80]])
    pmf, cdf, steps = compute_exit_distribution(lambdas, q=0.50)
    np.testing.assert_allclose(pmf[0], [0.20, 0.40, 0.24, 0.16], atol=1e-12)
    np.testing.assert_allclose(cdf[0], [0.20, 0.60, 0.84, 1.00], atol=1e-12)
    assert steps[0] == 2


def test_2_pmf_rows_always_sum_to_one():
    rng = np.random.default_rng(2)
    lambdas = rng.uniform(0.01, 0.99, size=(10, 5))
    pmf, cdf, _ = compute_exit_distribution(lambdas, q=0.7)
    np.testing.assert_allclose(pmf.sum(axis=-1), np.ones(10), atol=1e-12)
    np.testing.assert_allclose(cdf[:, -1], np.ones(10), atol=1e-12)


def test_3_q_sweep_selects_monotonic_depths():
    lambdas = np.array([[0.20, 0.50, 0.60, 0.80]])
    _, _, s1 = compute_exit_distribution(lambdas, q=0.20)
    _, _, s2 = compute_exit_distribution(lambdas, q=0.50)
    _, _, s3 = compute_exit_distribution(lambdas, q=0.80)
    _, _, s4 = compute_exit_distribution(lambdas, q=0.95)
    assert (s1[0], s2[0], s3[0], s4[0]) == (1, 2, 3, 4)


def test_4_single_step_tmax_equals_one():
    lambdas = np.array([[0.35], [0.90]])
    pmf, cdf, steps = compute_exit_distribution(lambdas, q=1.0)
    np.testing.assert_allclose(pmf, [[1.0], [1.0]], atol=1e-12)
    np.testing.assert_allclose(cdf, [[1.0], [1.0]], atol=1e-12)
    np.testing.assert_array_equal(steps, [1, 1])


def test_5_zero_early_hazards_pushes_all_mass_to_final_step():
    lambdas = np.array([[0.0, 0.0, 0.0, 0.4]])
    pmf, _, steps = compute_exit_distribution(lambdas, q=0.5)
    np.testing.assert_allclose(pmf[0], [0.0, 0.0, 0.0, 1.0], atol=1e-12)
    assert steps[0] == 4


def test_6_does_not_mutate_inputs():
    lambdas = np.array([[0.1, 0.2, 0.3]])
    copy = lambdas.copy()
    compute_exit_distribution(lambdas, q=0.5)
    np.testing.assert_array_equal(lambdas, copy)
