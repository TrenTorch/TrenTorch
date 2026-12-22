import math


def _level(working_set, levels):
    for level in levels:
        if level[1] >= working_set:
            return level
    return levels[-1]


def level_for(working_set, levels):
    return _level(working_set, levels)[0]


def solve(bytes_to_move, working_set, levels):
    return bytes_to_move / _level(working_set, levels)[2]


def max_tile(cache_bytes, itemsize, arrays=3):
    return math.isqrt(cache_bytes // (arrays * itemsize))
