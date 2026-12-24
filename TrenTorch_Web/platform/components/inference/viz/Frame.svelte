<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, children }: { title: string; children: Snippet } = $props();
</script>

<div class="iv-head">Interactive · {title}</div>
<div class="iv-body">{@render children()}</div>
