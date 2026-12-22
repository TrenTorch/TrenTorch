"""Guard: no question may ship a placeholder that accepts any answer.

Two placeholder shapes have shipped:

  1. The reference solution is only `return True` (the starter is
     `def solve() -> bool`). Its tests cannot fail, so Submit passes for any
     code, including an empty `return True`.
  2. The tests are a single `test_placeholder` that is just `assert True`, and the
     solution is `pass`. Nothing is checked at all.

This file is collected like every question's tests.py (see pytest.ini). It fails when

  - a question has one of these shapes and is not in KNOWN_RETURN_TRUE or
    KNOWN_ASSERT_TRUE below, or
  - a question in one of those lists has been fixed (remove it from the list).

The list can only shrink. Those questions still need real content.
"""

import re
from pathlib import Path

DATA = Path(__file__).resolve().parent

KNOWN_RETURN_TRUE = {
    "07-inference/02-inference-optimization/01-inference-optimization/01-roofline",
    "07-inference/02-inference-optimization/01-inference-optimization/02-arithmetic-intensity",
    "07-inference/02-inference-optimization/01-inference-optimization/03-kv-cache-size",
    "07-inference/02-inference-optimization/01-inference-optimization/04-cost-per-token",
    "07-inference/02-inference-optimization/01-inference-optimization/05-prefill-vs-decode",
    "07-inference/02-inference-optimization/01-inference-optimization/06-kernel-fusion",
    "07-inference/02-inference-optimization/01-inference-optimization/07-batch-throughput",
    "07-inference/02-inference-optimization/01-inference-optimization/08-sla-cost",
}

KNOWN_ASSERT_TRUE = {
    "05-deep-learning/07-ml-compilers/02-memory-fusion/01-kernel-fusion",
    "05-deep-learning/07-ml-compilers/02-memory-fusion/02-memory-bandwidth",
    "05-deep-learning/07-ml-compilers/02-memory-fusion/03-cache-oblivious",
    "05-deep-learning/07-ml-compilers/02-memory-fusion/04-nvfuser",
    "05-deep-learning/07-ml-compilers/03-quantization/01-int8-quantization",
    "05-deep-learning/07-ml-compilers/03-quantization/02-mixed-precision",
    "05-deep-learning/07-ml-compilers/03-quantization/03-activation-quantization",
    "05-deep-learning/07-ml-compilers/03-quantization/04-post-training-quantization",
    "05-deep-learning/07-ml-compilers/04-sparsity/01-structured-sparsity",
    "05-deep-learning/07-ml-compilers/04-sparsity/02-unstructured-sparsity",
    "05-deep-learning/07-ml-compilers/04-sparsity/03-pruning",
    "05-deep-learning/07-ml-compilers/04-sparsity/04-sparse-kernels",
    "05-deep-learning/07-ml-compilers/05-auto-differentiation/01-symbolic-diff",
    "05-deep-learning/07-ml-compilers/05-auto-differentiation/02-checkpointing",
    "05-deep-learning/08-inference-optimization/01-batching",
    "05-deep-learning/08-inference-optimization/02-model-serving",
    "05-deep-learning/08-inference-optimization/03-latency-slo",
    "05-deep-learning/08-inference-optimization/04-early-exit",
    "05-deep-learning/08-inference-optimization/05-distillation",
    "05-deep-learning/08-inference-optimization/06-onnx-export",
    "05-deep-learning/08-inference-optimization/07-trt-optimization",
    "05-deep-learning/08-inference-optimization/08-cost-per-inference",
    "05-deep-learning/09-distributed-training/01-data-parallelism",
    "05-deep-learning/09-distributed-training/02-model-parallelism",
    "05-deep-learning/09-distributed-training/03-pipeline-parallelism",
    "05-deep-learning/09-distributed-training/04-all-reduce",
    "05-deep-learning/09-distributed-training/05-gradient-accumulation",
    "05-deep-learning/09-distributed-training/06-communication-overlap",
    "05-deep-learning/09-distributed-training/07-mixed-precision-dist",
    "05-deep-learning/09-distributed-training/08-distributed-checkpoint",
    "05-deep-learning/09-distributed-training/09-fault-tolerance",
    "05-deep-learning/09-distributed-training/10-training-efficiency",
    "05-deep-learning/10-performance-optimization/01-profiling",
    "05-deep-learning/10-performance-optimization/02-roofline-model",
    "05-deep-learning/10-performance-optimization/03-gpu-utilization",
    "05-deep-learning/10-performance-optimization/04-memory-optimization",
    "05-deep-learning/10-performance-optimization/05-i-o-bottleneck",
    "05-deep-learning/10-performance-optimization/06-loop-unrolling",
    "05-deep-learning/10-performance-optimization/07-vectorization",
    "05-deep-learning/10-performance-optimization/08-power-efficiency",
}


def _is_return_true(solution: Path) -> bool:
    text = re.sub(r"\"\"\"[\s\S]*?\"\"\"", "", solution.read_text())
    lines = [ln.strip() for ln in text.splitlines() if ln.strip() and not ln.strip().startswith("#")]
    return len(lines) == 2 and lines[0].startswith("def solve(") and lines[1] == "return True"


def _folders():
    for tests in DATA.rglob("tests.py"):
        if tests.parent != DATA and (tests.parent / "solution.py").exists():
            yield tests.parent


def _return_true_questions() -> set[str]:
    return {f.relative_to(DATA).as_posix() for f in _folders() if _is_return_true(f / "solution.py")}


def _assert_true_questions() -> set[str]:
    return {f.relative_to(DATA).as_posix() for f in _folders() if "def test_placeholder" in (f / "tests.py").read_text()}


def test_no_new_solution_that_is_only_return_true():
    found = sorted(_return_true_questions() - KNOWN_RETURN_TRUE)
    assert not found, f"these questions have a placeholder solution (`return True`): {found}"


def test_no_new_placeholder_tests():
    new = sorted(_assert_true_questions() - KNOWN_ASSERT_TRUE)
    assert not new, f"these questions have a placeholder test (`assert True`): {new}"


def test_fixed_questions_are_removed_from_the_known_lists():
    fixed = sorted((KNOWN_ASSERT_TRUE - _assert_true_questions()) | (KNOWN_RETURN_TRUE - _return_true_questions()))
    assert not fixed, f"these are fixed now, remove them from the KNOWN lists: {fixed}"
