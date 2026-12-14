"""
Regression test: Profiler.count_flops must work on a real Conv2d.

Bug: count_flops did kernel_h = kernel_w = model.kernel_size, but Conv2d
stores kernel_size as a (kh, kw) tuple, so profiling any CNN raised
TypeError: can't multiply sequence by non-int of type 'tuple'. The inline
test only passed because its mock conv used an int kernel.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "../.."))

from trentorch.core.spatial import Conv2d
from trentorch.perf.profiling import Profiler


def test_count_flops_real_conv2d_square_kernel():
    conv = Conv2d(3, 8, kernel_size=3)
    assert conv.kernel_size == (3, 3)
    flops = Profiler().count_flops(conv, (1, 3, 32, 32))
    # output 32x32 (current simplification: input // stride), 3x3 kernel,
    # 3 in, 8 out, 2 FLOPs per multiply-accumulate
    assert flops == 32 * 32 * 3 * 3 * 3 * 8 * 2


def test_count_flops_real_conv2d_rectangular_kernel():
    conv = Conv2d(2, 4, kernel_size=(3, 5))
    flops = Profiler().count_flops(conv, (1, 2, 16, 16))
    assert flops == 16 * 16 * 3 * 5 * 2 * 4 * 2


def test_count_flops_int_kernel_still_supported():
    # count_flops dispatches on the class name, so the stand-in is named Conv2d
    class Conv2d:  # noqa: F811
        in_channels, out_channels, kernel_size, stride = 3, 8, 3, 1

    assert Profiler().count_flops(Conv2d(), (1, 3, 32, 32)) == 32 * 32 * 3 * 3 * 3 * 8 * 2
