"""
pytest data/app_data/13-research-papers/02-transformers-llms/13-mixture-of-transformers/02-decoupled-global-attention/tests.py
"""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from _load import load_solution  # noqa: E402

_module = load_solution("research-mot-decoupled-global-attention")
mot_decoupled_global_attention = _module.mot_decoupled_global_attention


def _make_attn_params(seed=0, D=4):
    rng = np.random.default_rng(seed)
    return {
        m: {
            "w_q": rng.normal(scale=0.5, size=(D, D)),
            "w_k": rng.normal(scale=0.5, size=(D, D)),
            "w_v": rng.normal(scale=0.5, size=(D, D)),
            "w_o": rng.normal(scale=0.5, size=(D, D)),
        }
        for m in (0, 1)
    }


def test_1_output_shape():
    rng = np.random.default_rng(1)
    x = rng.normal(size=(6, 4))
    m_ids = np.array([0, 1, 1, 0, 1, 0])
    out = mot_decoupled_global_attention(x, m_ids, _make_attn_params(), num_heads=2)
    assert out.shape == (6, 4)


def test_2_reduces_to_dense_causal_mha_when_weights_shared():
    rng = np.random.default_rng(2)
    x = rng.normal(size=(5, 4))
    w = _make_attn_params(2)[0]
    shared = {0: w, 1: w}
    out_mixed = mot_decoupled_global_attention(
        x, np.array([0, 1, 0, 1, 1]), shared, num_heads=2
    )
    out_pure = mot_decoupled_global_attention(
        x, np.array([0, 0, 0, 0, 0]), shared, num_heads=2
    )
    np.testing.assert_allclose(out_mixed, out_pure, atol=1e-12)


def test_3_respects_causality_across_modalities():
    rng = np.random.default_rng(3)
    x = rng.normal(size=(5, 4))
    x_mod = x.copy()
    x_mod[4] += 10.0  # alter future token
    m_ids = np.array([0, 1, 0, 1, 0])
    params = _make_attn_params(3)
    out1 = mot_decoupled_global_attention(x, m_ids, params, num_heads=2)
    out2 = mot_decoupled_global_attention(x_mod, m_ids, params, num_heads=2)
    np.testing.assert_allclose(out1[:4], out2[:4], atol=1e-12)
    assert not np.allclose(out1[4], out2[4])


def test_4_cross_modal_attention_occurs_globally():
    # Position 0 is image (mod 1), Position 1 is text (mod 0).
    # Verify changing image position 0 affects text position 1.
    x = np.array([[1.0, 0.0], [0.0, 1.0]])
    m_ids = np.array([1, 0])
    params = {
        0: {
            "w_q": np.eye(2),
            "w_k": np.eye(2),
            "w_v": np.eye(2),
            "w_o": np.eye(2),
        },
        1: {
            "w_q": np.eye(2),
            "w_k": np.eye(2),
            "w_v": 2.0 * np.eye(2),
            "w_o": np.eye(2),
        },
    }
    out = mot_decoupled_global_attention(x, m_ids, params, num_heads=1)
    # Scores for query at pos 1 ([0,1]): dot with key0 ([1,0]) is 0, key1 ([0,1]) is 1/sqrt(2)
    w0 = np.exp(0.0)
    w1 = np.exp(1.0 / np.sqrt(2.0))
    expected_pos1 = (w0 * np.array([2.0, 0.0]) + w1 * np.array([0.0, 1.0])) / (w0 + w1)
    np.testing.assert_allclose(out[1], expected_pos1, atol=1e-12)


def test_5_handles_empty_modality():
    rng = np.random.default_rng(5)
    x = rng.normal(size=(4, 4))
    m_ids = np.array([0, 0, 0, 0])
    out = mot_decoupled_global_attention(x, m_ids, _make_attn_params(5), num_heads=2)
    assert np.all(np.isfinite(out))


def test_6_does_not_mutate_inputs():
    rng = np.random.default_rng(6)
    x = rng.normal(size=(3, 4))
    m_ids = np.array([0, 1, 0])
    x_copy = x.copy()
    m_copy = m_ids.copy()
    mot_decoupled_global_attention(x, m_ids, _make_attn_params(6), num_heads=2)
    np.testing.assert_array_equal(x, x_copy)
    np.testing.assert_array_equal(m_ids, m_copy)
