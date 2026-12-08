<script lang="ts">
	import CudaFooter from '$components/cuda/CudaFooter.svelte';
	import { resolve } from '$app/paths';
	import glossary from '$data/cuda/glossary.json';
	const terms = Object.entries(
		glossary as Record<string, { name: string; definition: string }>
	).sort((a, b) => a[1].name.localeCompare(b[1].name));
</script>

<svelte:head><title>CUDA glossary · GPU Programming · TrenTorch</title></svelte:head>

<main id="main" class="mx-auto w-full max-w-[740px] px-4 py-12">
	<header class="doc-head">
		<span class="label">
			<span class="sq" aria-hidden="true"></span>GPU Programming · Reference
		</span>
		<h1>Glossary</h1>
		<p class="lede">
			<a href={resolve('/modules/gpu')}>← Back to GPU curriculum</a>
		</p>
	</header>
	<dl class="mt-8 divide-y divide-rule border-t border-rule">
		{#each terms as [id, t] (id)}
			<div {id} class="scroll-mt-24 py-4">
				<dt class="font-medium text-ink">{t.name}</dt>
				<dd class="mt-1 text-sm text-ink-2">{t.definition}</dd>
			</div>
		{/each}
	</dl>
</main>

<CudaFooter />
