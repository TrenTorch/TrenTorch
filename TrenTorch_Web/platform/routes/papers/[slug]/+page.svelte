<script lang="ts">
	import PaperWorkspace from '$components/papers/PaperWorkspace.svelte';
	import TopicPage from '$components/papers/TopicPage.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#if data.kind === 'topic'}
	<TopicPage topic={data.topic} seo={data.seo} />
{:else}
	{#key data.paper.slug}
		<PaperWorkspace paper={data.paper} topic={data.topic} rendered={data.rendered} seo={data.seo} />
	{/key}
{/if}
