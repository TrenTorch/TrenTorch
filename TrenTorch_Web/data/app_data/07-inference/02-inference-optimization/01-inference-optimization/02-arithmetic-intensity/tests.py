import pytest

from _load import load_solution

_module = load_solution(__file__)
gemm_intensity = _module.gemm_intensity
elementwise_intensity = _module.elementwise_intensity
solve = _module.solve


def test_statement_examples():
    assert gemm_intensity(4096, 4096, 4096, 2) == pytest.approx(4096 / 3)
    assert gemm_intensity(1, 4096, 4096, 2) == pytest.approx(0.99955, abs=1e-4)
    assert elementwise_intensity(1, 4, 1) == 0.125
    assert solve(1365.3, 156) == "compute"
    assert solve(1.0, 156) == "memory"


def test_small_matmul_by_hand():
    # 2*2*2*2 = 16 flops; (4 + 4 + 4) * 4 = 48 bytes
    assert gemm_intensity(2, 2, 2, 4) == pytest.approx(16 / 48)


def test_square_matmul_grows_with_size():
    values = [gemm_intensity(n, n, n, 2) for n in (16, 64, 256, 1024, 4096)]
    assert values == sorted(values)
    assert gemm_intensity(1024, 1024, 1024, 4) == pytest.approx(1024 / 6)


def test_a_smaller_itemsize_raises_the_intensity():
    assert gemm_intensity(512, 512, 512, 2) == pytest.approx(2 * gemm_intensity(512, 512, 512, 4))
    assert elementwise_intensity(2, 2) == pytest.approx(2 * elementwise_intensity(2, 4))


def test_a_larger_batch_raises_the_intensity_of_a_layer():
    values = [gemm_intensity(b, 4096, 4096, 2) for b in (1, 4, 16, 64, 256)]
    assert values == sorted(values) and values[0] < 1.01 and values[-1] > 100


def test_elementwise_with_several_inputs():
    assert elementwise_intensity(1, 4, 2) == pytest.approx(1 / 12)
    assert elementwise_intensity(10, 2, 3) == pytest.approx(10 / 8)


def test_element_wise_is_always_below_a_realistic_ridge():
    assert solve(elementwise_intensity(8, 2, 1), 156) == "memory"


def test_the_ridge_point_itself_is_compute_bound():
    assert solve(156, 156) == "compute"
    assert solve(155.99, 156) == "memory"


def test_return_types():
    assert isinstance(gemm_intensity(2, 3, 4, 2), float)
    assert isinstance(elementwise_intensity(1, 4), float)
