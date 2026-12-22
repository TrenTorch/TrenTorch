import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
max_params = _module.max_params

GB = 10 ** 9
P = 7_500_000_000


def test_paper_numbers():
    assert solve(P, 0, 64) == pytest.approx(120 * GB)
    assert solve(P, 1, 64) == pytest.approx(31.40625 * GB)
    assert solve(P, 2, 64) == pytest.approx(16.640625 * GB)
    assert solve(P, 3, 64) == pytest.approx(1.875 * GB)


def test_a_single_gpu_shards_nothing():
    for stage in range(4):
        assert solve(1000, stage, 1) == 16000


def test_stage_zero_ignores_the_gpu_count():
    assert solve(1000, 0, 1) == solve(1000, 0, 512) == 16000


def test_stages_use_less_and_less():
    for n in (2, 4, 8, 64):
        sizes = [solve(P, s, n) for s in range(4)]
        assert sizes == sorted(sizes, reverse=True)
        assert len(set(sizes)) == 4


def test_stage_three_is_inversely_proportional():
    assert solve(P, 3, 8) == pytest.approx(P * 16 / 8)
    assert solve(P, 3, 16) == pytest.approx(solve(P, 3, 8) / 2)


def test_zero_parameters():
    assert solve(0, 2, 8) == 0


def test_float_result():
    assert isinstance(solve(10, 1, 3), float)
    assert solve(3, 1, 3) == pytest.approx(3 * (4 + 12 / 3))


def test_invalid_arguments():
    for stage in (-1, 4):
        with pytest.raises(ValueError):
            solve(100, stage, 4)
        with pytest.raises(ValueError):
            max_params(100, stage, 4)
    with pytest.raises(ValueError):
        solve(100, 1, 0)
    with pytest.raises(ValueError):
        max_params(100, 1, 0)


def test_max_params_example():
    assert max_params(80 * GB, 0, 8) == 5 * GB


def test_max_params_is_exact_and_maximal():
    for stage in range(4):
        for n in (1, 3, 7, 64, 1000):
            for memory in (0, 15, 16, 17, 10 ** 6 + 7, 80 * GB + 13):
                p = max_params(memory, stage, n)
                assert isinstance(p, int)
                # exact check with fractions: p * bytes_per_param <= memory < (p + 1) * bytes_per_param
                num = {0: 16 * n, 1: 4 * n + 12, 2: 2 * n + 14, 3: 16}[stage]
                assert p * num <= memory * n < (p + 1) * num


def test_huge_values_stay_exact():
    memory = 80 * GB
    assert max_params(memory, 3, 10 ** 5) == memory * 10 ** 5 // 16
    big = max_params(10 ** 30 + 1, 0, 1)
    assert big == (10 ** 30 + 1) // 16


def test_more_gpus_fit_bigger_models():
    sizes = [max_params(40 * GB, 3, n) for n in (1, 2, 4, 8)]
    assert sizes == sorted(sizes)
    assert sizes[-1] == 8 * sizes[0]
