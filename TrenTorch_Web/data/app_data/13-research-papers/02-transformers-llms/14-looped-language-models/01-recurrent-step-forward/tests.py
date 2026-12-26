"""
pytest data/app_data/13-research-papers/02-transformers-llms/14-looped-language-models/01-recurrent-step-forward/tests.py
"""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from _load import load_solution  # noqa: E402

_module = load_solution("research-ouro-recurrent-step-forward")
recurrent_loop_forward = _module.recurrent_loop_forward


def _make_layers(seed=0, num_layers=2, D=4, D_ff=8):
    rng = np.random.default_rng(seed)
    return [
        {
            "norm_in": rng.uniform(0.5, 1.5, size=(D,)),
            "norm_out": rng.uniform(0.5, 1.5, size=(D,)),
            "w_gate": rng.normal(scale=0.5, size=(D, D_ff)),
            "w_up": rng.normal(scale=0.5, size=(D, D_ff)),
            "w_down": rng.normal(scale=0.5, size=(D_ff, D)),
        }
        for _ in range(num_layers)
    ]


def test_1_output_shapes():
    rng = np.random.default_rng(1)
    h0 = rng.normal(size=(3, 4))
    layers = _make_layers(1)
    w_gate = rng.normal(size=(4,))
    states, lambdas = recurrent_loop_forward(h0, layers, w_gate, -0.5, t_max=4)
    assert states.shape == (3, 4, 4)
    assert lambdas.shape == (3, 4)


def test_2_lambdas_in_open_unit_interval():
    rng = np.random.default_rng(2)
    h0 = rng.normal(size=(5, 4))
    states, lambdas = recurrent_loop_forward(
        h0, _make_layers(2), rng.normal(size=(4,)), 0.0, t_max=6
    )
    assert np.all((lambdas > 0.0) & (lambdas < 1.0))
    assert np.all(np.isfinite(states))


def test_3_weight_sharing_consistency():
    # Running t_max=2 forward must match starting step 2 from states[:, 0, :] for t_max=1
    rng = np.random.default_rng(3)
    h0 = rng.normal(size=(2, 4))
    layers = _make_layers(3)
    w_gate = rng.normal(size=(4,))
    states2, lam2 = recurrent_loop_forward(h0, layers, w_gate, 0.2, t_max=2)
    states_tail, lam_tail = recurrent_loop_forward(
        states2[:, 0, :], layers, w_gate, 0.2, t_max=1
    )
    np.testing.assert_allclose(states2[:, 1, :], states_tail[:, 0, :], atol=1e-12)
    np.testing.assert_allclose(lam2[:, 1], lam_tail[:, 0], atol=1e-12)


def test_4_zero_layers_preserves_state_and_matches_bias():
    h0 = np.array([[1.0, -1.0, 2.0, -2.0]])
    states, lambdas = recurrent_loop_forward(h0, [], np.zeros(4), 0.0, t_max=3)
    for t in range(3):
        np.testing.assert_allclose(states[0, t], h0[0], atol=1e-12)
    np.testing.assert_allclose(lambdas, 0.5, atol=1e-12)


def test_5_residual_identity_when_ffn_zero():
    h0 = np.array([[0.3, -0.7, 1.2, 0.5]])
    zero_layers = [
        {
            "norm_in": np.ones(4),
            "norm_out": np.ones(4),
            "w_gate": np.zeros((4, 6)),
            "w_up": np.zeros((4, 6)),
            "w_down": np.zeros((6, 4)),
        }
    ]
    states, _ = recurrent_loop_forward(h0, zero_layers, np.ones(4), 0.0, t_max=2)
    np.testing.assert_allclose(states[0, 0], h0[0], atol=1e-12)
    np.testing.assert_allclose(states[0, 1], h0[0], atol=1e-12)


def test_6_does_not_mutate_inputs():
    h0 = np.array([[1.0, 2.0, 3.0, 4.0]])
    h0_copy = h0.copy()
    w_gate = np.array([0.1, -0.2, 0.3, -0.4])
    w_copy = w_gate.copy()
    recurrent_loop_forward(h0, _make_layers(6), w_gate, 0.1, t_max=3)
    np.testing.assert_array_equal(h0, h0_copy)
    np.testing.assert_array_equal(w_gate, w_copy)
