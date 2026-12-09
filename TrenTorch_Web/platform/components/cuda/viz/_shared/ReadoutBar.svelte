<script lang="ts">
	import type { Readout } from '$processes/cuda/viz/types';
	let { readouts }: { readouts: Readout[] } = $props();

	// A value like "62.5%" gets a meter, as in the coalescing prototype.
	const pct = (v: string) => {
		const m = /^\s*([\d.,]+)\s*%\s*$/.exec(v);
		if (!m) return null;
		const n = Number(m[1].replace(/,/g, ''));
		return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null;
	};
</script>

<dl class="readouts">
	{#each readouts as r (r.label)}
		{@const p = pct(r.value)}
		<div class="ro {r.tone ?? 'neutral'}" title={r.hint}>
			<dt>{r.label}</dt>
			<dd>{r.value}</dd>
			{#if p !== null}<span class="ro-meter" aria-hidden="true">
					<i style="width:{p}%"></i>
				</span>{/if}
		</div>
	{/each}
</dl>

<style>
	.readouts {
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
		margin: 14px 0 0;
		border-top: 1px solid var(--rule);
	}
	.ro {
		padding: 12px 18px 14px;
		border-right: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
		margin: 0 -1px -1px 0;
		min-width: 0;
		transition: background-color 0.15s;
	}
	.ro:hover {
		background: var(--ivory);
	}
	dt {
		font: 500 11px/1.3 var(--mono);
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	dd {
		margin: 6px 0 0;
		font: 600 22px/1.15 var(--sans);
		letter-spacing: -0.02em;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.bad dd {
		color: var(--ultra-ink);
	}
	.bad dt::before {
		content: '▲ ';
		color: var(--ultra);
	}
	.good dt::before {
		content: '● ';
		color: var(--ok);
	}
	.ro-meter {
		display: block;
		margin-top: 10px;
		height: 8px;
		border-radius: 999px;
		background: var(--stone);
		overflow: hidden;
	}
	.ro-meter i {
		display: block;
		height: 100%;
		background: var(--ultra);
		border-radius: inherit;
		transition: width 0.6s var(--ease);
	}
</style>
