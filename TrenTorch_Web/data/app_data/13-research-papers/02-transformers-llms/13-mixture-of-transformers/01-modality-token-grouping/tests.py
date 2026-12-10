"""
pytest data/app_data/13-research-papers/02-transformers-llms/13-mixture-of-transformers/01-modality-token-grouping/tests.py
"""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from _load import load_solution  # noqa: E402

_module = load_solution("research-mot-modality-token-grouping")
mot_grouped_swiglu = _module.mot_grouped_swiglu


def _make_params(seed=0, D=4, D_ff=8):
    rng = np.random.default_rng(seed)
    return {
        m: {
            "w_gate": rng.normal(scale=0.5, size=(D, D_ff)),
            "w_up": rng.normal(scale=0.5, size=(D, D_ff)),
            "w_down": rng.normal(scale=0.5, size=(D_ff, D)),
        }
        for m in (0, 1, 2)
    }


def test_1_output_shape_preserved():
    rng = np.random.default_rng(1)
    x = rng.normal(size=(2, 5, 4))
    m_ids = np.array([[0, 1, 2, 0, 1], [2, 2, 0, 1, 0]])
    out = mot_grouped_swiglu(x, m_ids, _make_params())
    assert out.shape == (2, 5, 4)


def test_2_matches_per_modality_manual_swiglu():
    x = np.array([[[1.0, -2.0], [0.5, 1.5]]])
    m_ids = np.array([[0, 1]])
    params = {
        0: {
            "w_gate": np.array([[1.0, 0.0], [0.0, 1.0]]),
            "w_up": np.array([[2.0, 1.0], [0.0, -1.0]]),
            "w_down": np.array([[1.0, 0.0], [0.0, 1.0]]),
        },
        1: {
            "w_gate": np.array([[0.0, 1.0], [1.0, 0.0]]),
            "w_up": np.array([[1.0, 1.0], [1.0, 1.0]]),
            "w_down": np.array([[1.0, -1.0], [0.5, 0.5]]),
        },
    }
    out = mot_grouped_swiglu(x, m_ids, params)

    def ref(vec, w):
        z = vec @ w["w_gate"]
        silu = z / (1.0 + np.exp(-z))
        return (silu * (vec @ w["w_up"])) @ w["w_down"]

    np.testing.assert_allclose(out[0, 0], ref(x[0, 0], params[0]), atol=1e-12)
    np.testing.assert_allclose(out[0, 1], ref(x[0, 1], params[1]), atol=1e-12)


def test_3_handles_missing_modality_in_batch():
    rng = np.random.default_rng(3)
    x = rng.normal(size=(1, 4, 4))
    m_ids = np.array([[0, 0, 2, 2]])  # modality 1 absent
    params = _make_params()
    out = mot_grouped_swiglu(x, m_ids, params)
    assert np.all(np.isfinite(out))
    assert out.shape == (1, 4, 4)


def test_4_permutation_invariance_across_positions():
    rng = np.random.default_rng(4)
    x = rng.normal(size=(1, 6, 4))
    m_ids = np.array([[2, 0, 1, 2, 1, 0]])
    perm = np.array([3, 5, 0, 2, 1, 4])
    params = _make_params()
    out1 = mot_grouped_swiglu(x, m_ids, params)
    out2 = mot_grouped_swiglu(x[:, perm, :], m_ids[:, perm], params)
    np.testing.assert_allclose(out1[:, perm, :], out2, atol=1e-12)


def test_5_different_ffn_widths_per_modality():
    rng = np.random.default_rng(5)
    x = rng.normal(size=(1, 3, 4))
    m_ids = np.array([[0, 1, 0]])
    params = {
        0: {
            "w_gate": rng.normal(size=(4, 6)),
            "w_up": rng.normal(size=(4, 6)),
            "w_down": rng.normal(size=(6, 4)),
        },
        1: {
            "w_gate": rng.normal(size=(4, 10)),
            "w_up": rng.normal(size=(4, 10)),
            "w_down": rng.normal(size=(10, 4)),
        },
    }
    out = mot_grouped_swiglu(x, m_ids, params)
    assert out.shape == (1, 3, 4)


def test_6_does_not_mutate_inputs():
    x = np.array([[[1.0, 2.0, 3.0, 4.0]]])
    m_ids = np.array([[0]])
    params = _make_params()
    x_copy = x.copy()
    m_copy = m_ids.copy()
    mot_grouped_swiglu(x, m_ids, params)
    np.testing.assert_array_equal(x, x_copy)
    np.testing.assert_array_equal(m_ids, m_copy)
