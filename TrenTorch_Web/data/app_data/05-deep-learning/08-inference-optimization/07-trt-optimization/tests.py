import numpy as np

from _load import load_solution

_module = load_solution(__file__)
fuse_layers = _module.fuse_layers
fold_batchnorm = _module.fold_batchnorm
PATTERNS = _module.PATTERNS


def test_statement_example():
    layers = ["conv", "bn", "relu", "conv", "relu", "pool", "linear", "relu"]
    assert fuse_layers(layers) == ["conv_bn_relu", "conv_relu", "pool", "linear_relu"]
    assert fuse_layers(["bn", "relu"]) == ["bn", "relu"]


def test_longest_pattern_wins():
    assert fuse_layers(["conv", "bn", "relu"]) == ["conv_bn_relu"]
    assert fuse_layers(["conv", "bn", "pool"]) == ["conv_bn", "pool"]


def test_no_overlap_between_fused_groups():
    assert fuse_layers(["conv", "relu", "relu"]) == ["conv_relu", "relu"]
    assert fuse_layers(["conv", "conv", "relu"]) == ["conv", "conv_relu"]


def test_empty_and_single():
    assert fuse_layers([]) == []
    assert fuse_layers(["conv"]) == ["conv"]
    assert fuse_layers(["relu"]) == ["relu"]


def test_the_end_of_the_list():
    assert fuse_layers(["pool", "conv", "bn"]) == ["pool", "conv_bn"]
    assert fuse_layers(["pool", "conv"]) == ["pool", "conv"]


def test_custom_patterns():
    patterns = {("a", "b"): "ab", ("a", "b", "c"): "abc"}
    assert fuse_layers(["a", "b", "c", "a", "b", "d"], patterns) == ["abc", "ab", "d"]
    assert fuse_layers(["conv", "relu"], {}) == ["conv", "relu"]


def test_input_is_not_modified():
    layers = ["conv", "bn", "relu"]
    out = fuse_layers(layers)
    assert layers == ["conv", "bn", "relu"] and out is not layers


def test_default_patterns_are_given():
    assert PATTERNS[("conv", "bn", "relu")] == "conv_bn_relu"
    assert len(PATTERNS) == 4


def test_fold_batchnorm_is_equivalent():
    rng = np.random.default_rng(0)
    for _ in range(20):
        out_ch, in_ch = int(rng.integers(1, 8)), int(rng.integers(1, 8))
        W, b = rng.normal(size=(out_ch, in_ch)), rng.normal(size=out_ch)
        gamma, beta, mean = rng.normal(size=out_ch), rng.normal(size=out_ch), rng.normal(size=out_ch)
        var = rng.uniform(0.1, 3, size=out_ch)
        x = rng.normal(size=in_ch)
        y = W @ x + b
        expected = gamma * (y - mean) / np.sqrt(var + 1e-5) + beta
        Wf, bf = fold_batchnorm(W, b, gamma, beta, mean, var)
        assert np.allclose(Wf @ x + bf, expected)


def test_fold_batchnorm_on_a_batch():
    rng = np.random.default_rng(1)
    W, b = rng.normal(size=(4, 3)), rng.normal(size=4)
    gamma, beta, mean, var = rng.normal(size=4), rng.normal(size=4), rng.normal(size=4), rng.uniform(0.5, 2, 4)
    X = rng.normal(size=(10, 3))
    expected = gamma * ((X @ W.T + b) - mean) / np.sqrt(var + 1e-5) + beta
    Wf, bf = fold_batchnorm(W, b, gamma, beta, mean, var)
    assert np.allclose(X @ Wf.T + bf, expected)


def test_fold_with_identity_batchnorm():
    W, b = np.arange(6.0).reshape(2, 3), np.array([1.0, 2.0])
    Wf, bf = fold_batchnorm(W, b, np.ones(2), np.zeros(2), np.zeros(2), np.ones(2), eps=0.0)
    assert np.allclose(Wf, W) and np.allclose(bf, b)


def test_each_row_has_its_own_scale_and_eps_matters():
    W = np.ones((2, 2))
    Wf, _ = fold_batchnorm(W, np.zeros(2), np.array([2.0, 4.0]), np.zeros(2), np.zeros(2), np.array([3.0, 3.0]), eps=1.0)
    assert np.allclose(Wf[:, 0], [1.0, 2.0])


def test_inputs_are_not_modified():
    W, b = np.ones((2, 2)), np.zeros(2)
    fold_batchnorm(W, b, np.ones(2) * 2, np.ones(2), np.ones(2), np.ones(2))
    assert np.array_equal(W, np.ones((2, 2))) and np.array_equal(b, np.zeros(2))


def test_many_layers():
    layers = ["conv", "bn", "relu", "pool"] * 25000
    assert len(fuse_layers(layers)) == 50000
