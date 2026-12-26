"""
pytest data/app_data/13-research-papers/02-transformers-llms/13-mixture-of-transformers/03-mot-transformer-block/tests.py
"""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from _load import load_solution  # noqa: E402

_module = load_solution("research-mot-transformer-block")
mot_block_forward = _module.mot_block_forward


def _make_block_params(seed=0, D=4, D_ff=8):
    rng = np.random.default_rng(seed)
    return {
        m: {
            "attn_norm": rng.uniform(0.5, 1.5, size=(D,)),
            "ffn_norm": rng.uniform(0.5, 1.5, size=(D,)),
            "w_q": rng.normal(scale=0.5, size=(D, D)),
            "w_k": rng.normal(scale=0.5, size=(D, D)),
            "w_v": rng.normal(scale=0.5, size=(D, D)),
            "w_o": rng.normal(scale=0.5, size=(D, D)),
            "w_gate": rng.normal(scale=0.5, size=(D, D_ff)),
            "w_up": rng.normal(scale=0.5, size=(D, D_ff)),
            "w_down": rng.normal(scale=0.5, size=(D_ff, D)),
        }
        for m in (0, 1, 2)
    }


def test_1_output_shape_and_finiteness():
    rng = np.random.default_rng(1)
    x = rng.normal(size=(6, 4))
    m_ids = np.array([0, 1, 2, 0, 2, 1])
    out = mot_block_forward(x, m_ids, _make_block_params(1), num_heads=2)
    assert out.shape == (6, 4)
    assert np.all(np.isfinite(out))


def test_2_zero_weights_preserves_residual():
    x = np.array([[1.0, -2.0, 0.5, 3.0], [0.2, 0.4, -0.6, 0.8]])
    m_ids = np.array([0, 1])
    params = {
        m: {
            "attn_norm": np.ones(4),
            "ffn_norm": np.ones(4),
            "w_q": np.zeros((4, 4)),
            "w_k": np.zeros((4, 4)),
            "w_v": np.zeros((4, 4)),
            "w_o": np.zeros((4, 4)),
            "w_gate": np.zeros((4, 6)),
            "w_up": np.zeros((4, 6)),
            "w_down": np.zeros((6, 4)),
        }
        for m in (0, 1)
    }
    out = mot_block_forward(x, m_ids, params, num_heads=2)
    np.testing.assert_allclose(out, x, atol=1e-12)


def test_3_matches_dense_when_modalities_share_weights():
    rng = np.random.default_rng(3)
    x = rng.normal(size=(5, 4))
    base = _make_block_params(3)[0]
    shared = {0: base, 1: base}
    out_mixed = mot_block_forward(x, np.array([0, 1, 0, 1, 0]), shared, num_heads=2)
    out_single = mot_block_forward(x, np.array([0, 0, 0, 0, 0]), shared, num_heads=2)
    np.testing.assert_allclose(out_mixed, out_single, atol=1e-12)


def test_4_modality_specific_norm_changes_output():
    rng = np.random.default_rng(4)
    x = rng.normal(size=(4, 4))
    m_ids = np.array([0, 1, 0, 1])
    params_a = _make_block_params(4)
    params_b = {
        m: {k: v.copy() for k, v in d.items()} for m, d in params_a.items()
    }
    params_b[1]["ffn_norm"] = params_b[1]["ffn_norm"] * 3.0
    out_a = mot_block_forward(x, m_ids, params_a, num_heads=2)
    out_b = mot_block_forward(x, m_ids, params_b, num_heads=2)
    # Token 0 (mod 0) still unaffected by token 1's ffn_norm due to causality and per-token FFN
    np.testing.assert_allclose(out_a[0], out_b[0], atol=1e-12)
    assert not np.allclose(out_a[1], out_b[1])


def test_5_causal_property_holds():
    rng = np.random.default_rng(5)
    x = rng.normal(size=(5, 4))
    x_fut = x.copy()
    x_fut[-1] -= 5.0
    m_ids = np.array([0, 1, 2, 0, 1])
    params = _make_block_params(5)
    out1 = mot_block_forward(x, m_ids, params, num_heads=2)
    out2 = mot_block_forward(x_fut, m_ids, params, num_heads=2)
    np.testing.assert_allclose(out1[:-1], out2[:-1], atol=1e-12)


def test_6_does_not_mutate_inputs():
    rng = np.random.default_rng(6)
    x = rng.normal(size=(3, 4))
    m_ids = np.array([0, 2, 1])
    x_copy = x.copy()
    m_copy = m_ids.copy()
    mot_block_forward(x, m_ids, _make_block_params(6), num_heads=2)
    np.testing.assert_array_equal(x, x_copy)
    np.testing.assert_array_equal(m_ids, m_copy)
