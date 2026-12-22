"""
pytest tests.py
"""

import numpy as np

from _load import load_solution

quantize_fp8_blockwise = load_solution(__file__).quantize_fp8_blockwise


def test_single_2x2_block_shape_and_scale():
    result = quantize_fp8_blockwise(np.array([[100.0, 1.0], [0.01, -50.0]]), block_rows=2, block_cols=2)
    assert result["scale"].shape == (1, 1)
    assert np.isclose(result["scale"][0, 0], 100.0 / 448.0)


def test_small_value_not_crushed_to_zero_unlike_int8():
    # 0.01 next to a block max of 100 keeps a nonzero simulated FP8 value
    # -- an INT8 scheme with the same block max would round it to 0.
    result = quantize_fp8_blockwise(np.array([[100.0, 1.0], [0.01, -50.0]]), block_rows=2, block_cols=2)
    assert result["dequantized"][1, 0] != 0.0
    # Relative error should still be small (FP8's whole point).
    rel_error = abs(result["dequantized"][1, 0] - 0.01) / 0.01
    assert rel_error < 0.2


def test_grid_of_1x1_blocks_each_own_scale():
    result = quantize_fp8_blockwise(np.array([[1.0, 100.0], [0.5, -2.0]]), block_rows=1, block_cols=1)
    assert result["scale"].shape == (2, 2)
    # Each 1x1 "block" is exactly its own value scaled to fill 448 -> dequant ~ original.
    assert np.allclose(result["dequantized"], [[1.0, 100.0], [0.5, -2.0]], rtol=0.15)


def test_block_containing_all_zeros():
    result = quantize_fp8_blockwise(np.array([[0.0, 0.0], [0.0, 0.0]]), block_rows=2, block_cols=2)
    assert result["scale"][0, 0] == 0.0
    assert np.array_equal(result["dequantized"], [[0.0, 0.0], [0.0, 0.0]])


def test_relative_error_stays_bounded_across_magnitudes():
    # Unlike linear (INT) quantization, FP8's relative error for values
    # spanning several orders of magnitude within one block should stay
    # roughly similar, not blow up for the smallest value.
    W = np.array([[1000.0, 100.0, 10.0, 1.0]])
    result = quantize_fp8_blockwise(W, block_rows=1, block_cols=4)
    rel_errors = np.abs(W - result["dequantized"]) / np.abs(W)
    assert np.max(rel_errors) < 0.15


def test_three_fraction_bits_gives_eight_levels_per_power_of_two():
    # E4M3 has 3 stored fraction bits, so between 1 and 2 the representable values are
    # 1, 1.125, 1.25, ... 1.875 (steps of 1/8). With a block max of 448 the scale is exactly 1,
    # so the simulated value is the rounded input itself.
    row = [448.0, 1.0, 1.125, 1.25, 1.375, 1.5, 1.625, 1.75, 1.875]
    result = quantize_fp8_blockwise(np.array([row]), block_rows=1, block_cols=len(row))
    assert result["scale"][0, 0] == 1.0
    assert np.array_equal(result["dequantized"][0], row)


def test_a_value_between_two_levels_rounds_to_the_nearer_one():
    # 1.1 lies between 1.0 and 1.125; 1.125 is nearer (distance 0.025 against 0.1).
    result = quantize_fp8_blockwise(np.array([[448.0, 1.1]]), block_rows=1, block_cols=2)
    assert result["dequantized"][0, 1] == 1.125
