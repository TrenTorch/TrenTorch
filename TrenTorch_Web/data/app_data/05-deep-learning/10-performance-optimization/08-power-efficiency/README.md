---
name: perf-power-efficiency
title: 'Power Efficiency'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

Training and serving a model costs **energy**, and energy is money and carbon. A GPU draws more power at a higher clock, but speed does not grow in step with power: halving the power cap often costs only a few percent of speed. So the fastest setting is rarely the most efficient one.

Implement four functions. The signatures are already in the editor.

- `energy_joules(power_watts, seconds)` returns `power_watts * seconds`.
- `inferences_per_joule(throughput, power_watts)` returns `throughput / power_watts` (inferences per second divided by watts is inferences per joule).
- `best_power_cap(options)` takes a list of `(power_watts, throughput)` pairs and returns the pair with the highest `inferences_per_joule`. On a tie, the pair with the lower power. Raise `ValueError` for an empty list.
- `kwh_cost(joules, price_per_kwh)` returns the money cost of the energy: `joules / 3_600_000 * price_per_kwh` (one kilowatt-hour is 3.6 million joules).

### Example

```python
energy_joules(300, 10)                  # 3000
inferences_per_joule(900, 300)          # 3.0
options = [(300, 900), (200, 800), (150, 570)]    # 3.0, 4.0 and 3.8 per joule
best_power_cap(options)                 # (200, 800)
kwh_cost(3_600_000, 0.2)                # 0.2
```

### Constraints

- Power and throughput are positive numbers. Return floats (except `best_power_cap`, which returns one of the given pairs).

### Hints

<details>
<summary>Hint 1</summary>

`max(options, key=lambda o: (o[1] / o[0], -o[0]))` ranks by efficiency first and by lower power second.

</details>

<details>
<summary>Hint 2</summary>

Compare efficiencies with the same formula you use in `inferences_per_joule`, so that ties are decided by identical floating point values.

</details>

## Theory

### The simple version

Driving a car. The fastest you can go uses a lot of fuel, but at a moderate speed the same trip costs much less. The best fuel economy is somewhere in the middle, and a slower, steadier speed gets you to the same place for less.

### Key principles

- Dynamic power rises faster than linearly with the clock (roughly with voltage squared times frequency), while performance rises at most linearly, so efficiency drops at the top of the range.
- Below a point, efficiency falls again: the idle power of the chip, memory and fans is paid for a longer time. The best setting is in between.
- `nvidia-smi -pl <watts>` sets a power cap. Data centres are limited by **power** as much as by space, so more work per watt means more work per rack.
- Energy per task is what matters for cost, not power. A slower run at lower power can use _more_ energy if it takes much longer, hence the efficiency metric.
- Other levers: lower precision, batching so the GPU is busy while powered, turning off idle devices, and running in regions or at times with cleaner or cheaper power.

## Explanation

`energy_joules` and `kwh_cost` are unit conversions. `inferences_per_joule` divides the throughput by the power. `best_power_cap` takes the option with the largest efficiency, using the lower power to break ties, and raises `ValueError` if there is no option.
