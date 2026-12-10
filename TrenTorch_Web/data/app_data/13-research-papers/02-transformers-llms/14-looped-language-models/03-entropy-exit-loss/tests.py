"""
pytest data/app_data/13-research-papers/02-transformers-llms/14-looped-language-models/03-entropy-exit-loss/tests.py
"""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from _load import load_solution  # noqa: E402

_module = load_solution("research-ouro-entropy-exit-loss")
stage1_entropy_loss = _module.stage1_entropy_loss
stage2_adaptive_loss = _module.stage2_adaptive_loss


def test_1_stage1_matches_hand_calculation():
    losses = np.array([[2.40, 1.90, 1.50, 1.35]])
    lambdas = np.array([[0.20, 0.50, 0.60, 0.80]])
    val = stage1_entropy_loss(losses, lambdas, beta=0.05)
    assert abs(val - 1.7497937486) < 1e-6


def test_2_stage1_kl_uniform_equivalence():
    losses = np.array([[2.0, 1.7, 1.4, 1.3]])
    lambdas = np.array([[0.25, 0.30, 0.45, 0.70]])
    beta = 0.1
    obj_entropy = stage1_entropy_loss(losses, lambdas, beta=beta)
    # Uniform entropy for T_max=4 is ln(4)
    pmf = np.array([0.25, 0.75 * 0.30, 0.75 * 0.70 * 0.45, 0.75 * 0.70 * 0.55])
    kl_unif = np.sum(pmf * np.log(pmf / 0.25))
    obj_kl = np.sum(pmf * losses[0]) + beta * kl_unif - beta * np.log(4.0)
    assert abs(obj_entropy - obj_kl) < 1e-10


def test_3_stage1_handles_deterministic_exit_without_nan():
    losses = np.array([[2.0, 1.5, 1.2]])
    lambdas = np.array([[1.0, 0.0, 0.0]])  # pmf = [1, 0, 0]
    val = stage1_entropy_loss(losses, lambdas, beta=0.05)
    assert np.isfinite(val) and abs(val - 2.0) < 1e-10


def test_4_stage2_large_improvement_favors_small_stop_hazard():
    losses = np.array([[2.0, 1.2]])  # I = 0.8 >> gamma=0.005 -> w ~= 1 -> stop_target ~= 0
    low_stop = stage2_adaptive_loss(losses, np.array([[0.1, 0.05]]))
    high_stop = stage2_adaptive_loss(losses, np.array([[0.1, 0.95]]))
    assert low_stop < high_stop


def test_5_stage2_no_improvement_favors_high_stop_hazard():
    losses = np.array([[1.50, 1.50]])  # I = 0.0 -> w = sigmoid(-50*0.005) ~= 0.4378 -> stop_target ~= 0.562
    high_stop = stage2_adaptive_loss(losses, np.array([[0.1, 0.56]]))
    wrong_stop = stage2_adaptive_loss(losses, np.array([[0.1, 0.01]]))
    assert high_stop < wrong_stop


def test_6_does_not_mutate_inputs():
    losses = np.array([[2.0, 1.5, 1.3]])
    lambdas = np.array([[0.2, 0.5, 0.7]])
    l_copy = losses.copy()
    lam_copy = lambdas.copy()
    stage1_entropy_loss(losses, lambdas)
    stage2_adaptive_loss(losses, lambdas)
    np.testing.assert_array_equal(losses, l_copy)
    np.testing.assert_array_equal(lambdas, lam_copy)
