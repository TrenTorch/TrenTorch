import math

import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
softmax = _module.softmax
kl_divergence = _module.kl_divergence
cross_entropy = _module.cross_entropy
solve = _module.solve


def slow_softmax(row, T):
    exps = [math.exp((x - max(row)) / T) for x in row]
    s = sum(exps)
    return [e / s for e in exps]


def slow_loss(student, teacher, labels, T, alpha):
    kl = ce = 0.0
    for s, t, y in zip(student, teacher, labels):
        ps, pt = slow_softmax(s, T), slow_softmax(t, T)
        kl += sum(a * (math.log(a) - math.log(b)) for a, b in zip(pt, ps) if a > 0)
        p1 = slow_softmax(s, 1.0)
        ce += -math.log(p1[y])
    n = len(labels)
    return alpha * T * T * kl / n + (1 - alpha) * ce / n


def rng_logits(seed, n=6, c=5):
    r = np.random.default_rng(seed)
    return r.normal(size=(n, c)) * 2, r.normal(size=(n, c)) * 2, r.integers(0, c, size=n)


def test_softmax_rows_sum_to_one_and_match_the_formula():
    x = np.array([[1.0, 2.0, 3.0], [0.0, 0.0, 0.0]])
    p = softmax(x)
    assert np.allclose(p.sum(axis=1), 1.0)
    assert np.allclose(p[1], 1 / 3)
    assert np.allclose(p[0], slow_softmax(x[0], 1.0))


def test_temperature_softens():
    x = np.array([[1.0, 2.0, 3.0]])
    assert softmax(x, 5.0).max() < softmax(x, 1.0).max()
    assert softmax(x, 0.1).max() > softmax(x, 1.0).max()
    assert np.allclose(softmax(x, 1000.0), 1 / 3, atol=1e-3)


def test_softmax_is_stable_for_huge_logits():
    p = softmax(np.array([[1000.0, 1001.0, 999.0]]))
    assert np.isfinite(p).all() and np.allclose(p.sum(), 1.0)
    assert np.allclose(p[0], slow_softmax([1000.0, 1001.0, 999.0], 1.0))


def test_softmax_does_not_change_its_input():
    x = np.array([[1.0, 2.0]])
    softmax(x, 2.0)
    assert np.array_equal(x, [[1.0, 2.0]])


def test_kl_divergence():
    p = np.array([[0.5, 0.5]])
    q = np.array([[0.25, 0.75]])
    assert kl_divergence(p, q) == pytest.approx(0.5 * math.log(2) + 0.5 * math.log(0.5 / 0.75))
    assert kl_divergence(p, p) == pytest.approx(0.0)


def test_kl_handles_zero_probabilities():
    p = np.array([[1.0, 0.0]])
    q = np.array([[0.5, 0.5]])
    out = kl_divergence(p, q)
    assert np.isfinite(out) and out == pytest.approx(math.log(2))


def test_kl_is_never_negative_and_is_a_batch_mean():
    s, t, _ = rng_logits(0)
    p, q = softmax(t), softmax(s)
    assert kl_divergence(p, q) >= 0
    row = [kl_divergence(p[i:i + 1], q[i:i + 1]) for i in range(len(p))]
    assert kl_divergence(p, q) == pytest.approx(sum(row) / len(row))


def test_cross_entropy():
    logits = np.array([[2.0, 0.0], [0.0, 3.0]])
    labels = np.array([0, 1])
    expected = (math.log(1 + math.exp(-2)) + math.log(1 + math.exp(-3))) / 2
    assert cross_entropy(logits, labels) == pytest.approx(expected)


def test_cross_entropy_is_stable():
    assert np.isfinite(cross_entropy(np.array([[1000.0, 0.0]]), np.array([1])))


def test_equal_logits_leave_only_the_hard_term():
    s, _, y = rng_logits(1)
    assert solve(s, s, y, T=3.0, alpha=0.7) == pytest.approx(0.3 * cross_entropy(s, y))


def test_alpha_zero_is_plain_cross_entropy():
    s, t, y = rng_logits(2)
    assert solve(s, t, y, T=4.0, alpha=0.0) == pytest.approx(cross_entropy(s, y))


def test_alpha_one_is_only_the_soft_term():
    s, t, y = rng_logits(3)
    assert solve(s, t, y, T=2.0, alpha=1.0) == pytest.approx(4.0 * kl_divergence(softmax(t, 2.0), softmax(s, 2.0)))


def test_against_a_plain_python_loop():
    for seed in range(10):
        s, t, y = rng_logits(seed)
        for T, alpha in [(1.0, 0.5), (2.0, 0.5), (4.0, 0.9), (3.0, 0.1)]:
            assert solve(s, t, y, T, alpha) == pytest.approx(slow_loss(s.tolist(), t.tolist(), y.tolist(), T, alpha))


def test_defaults_are_T2_alpha_half():
    s, t, y = rng_logits(4)
    assert solve(s, t, y) == pytest.approx(solve(s, t, y, T=2.0, alpha=0.5))


def test_a_better_student_has_a_lower_loss():
    s, t, y = rng_logits(5)
    assert solve(t, t, y) < solve(s, t, y)
