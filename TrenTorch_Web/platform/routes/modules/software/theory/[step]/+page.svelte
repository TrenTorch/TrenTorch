<script lang="ts">
	import { resolve } from '$app/paths';
	import DsaSummit from '$components/DsaSummit.svelte';
	import TheoryReader, { type TheoryNavGroup } from '$components/TheoryReader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const navGroups = $derived<TheoryNavGroup[]>([
		{
			id: 'dsa-steps',
			title: 'DSA Sheet chapters',
			open: true,
			items: data.steps.map((s) => ({
				code: s.code,
				label: s.title,
				current: s.current,
				href: resolve('/modules/software/theory/[step]', { step: s.step })
			}))
		}
	]);
</script>

<TheoryReader
	theory={data.theory}
	backHref={resolve('/modules/software')}
	backLabel="DSA Sheet"
	titlePrefix={String(data.index + 1).padStart(2, '0')}
	headMeta="DSA Sheet"
	navLabel="Theory · DSA Sheet"
	navCode={String(data.index + 1).padStart(2, '0')}
	navTitle={data.theory.title}
	navHeadTitle="DSA Sheet"
	navHeadMeta="{data.steps.length} chapters"
	{navGroups}
	miniMeta={[`Chapter ${data.index + 1} of ${data.steps.length}`]}
	prevLink={data.prev
		? {
				code: data.prev.code,
				title: data.prev.title,
				href: resolve('/modules/software/theory/[step]', { step: data.prev.step })
			}
		: null}
	nextLink={data.next
		? {
				code: data.next.code,
				title: data.next.title,
				href: resolve('/modules/software/theory/[step]', { step: data.next.step })
			}
		: null}
/>

<DsaSummit />
