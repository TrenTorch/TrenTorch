<script lang="ts">
	import { mount, unmount, type Component } from 'svelte';
	import { resolve } from '$app/paths';
	import '$components/inference/viz.css';
	import SEO from '$components/SEO.svelte';
	import TheoryReader, { type TheoryNavGroup } from '$components/TheoryReader.svelte';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const views = import.meta.glob<{ default: Component<{ title: string }> }>(
		'/platform/components/inference/viz/*.svelte'
	);

	// Chapter Markdown marks each interactive figure with an empty .inf-viz element.
	function mountFigures(root: HTMLElement) {
		const mounted: Record<string, unknown>[] = [];
		let cancelled = false;
		for (const el of root.querySelectorAll<HTMLElement>('.inf-viz[data-viz]')) {
			const load = views[`/platform/components/inference/viz/${el.dataset.viz}.svelte`];
			if (!load) continue;
			void load().then((mod) => {
				if (cancelled) return;
				mounted.push(mount(mod.default, { target: el, props: { title: el.dataset.title ?? '' } }));
			});
		}
		return () => {
			cancelled = true;
			for (const c of mounted) unmount(c);
		};
	}

	const navGroups = $derived<TheoryNavGroup[]>(
		data.partGroups.map((g) => ({
			id: g.id,
			title: g.title,
			open: g.open,
			items: g.items.map((item) => ({
				code: item.code,
				label: item.label,
				current: item.current,
				href: resolve('/modules/inference/theory/[chapter]', { chapter: item.step })
			}))
		}))
	);

	const totalChapters = $derived(data.partGroups.reduce((s, g) => s + g.items.length, 0));

	const chips = $derived([
		...(data.chapter.prereqs.length
			? [{ label: `Prerequisites · ${data.chapter.prereqs.join(', ')}` }]
			: []),
		...(data.chapter.problemCount > 0
			? [
					{
						label: `${data.chapter.problemCount} practice problem${data.chapter.problemCount === 1 ? '' : 's'}`,
						accent: true
					}
				]
			: [{ label: 'Foundation theory' }])
	]);

	const path = $derived(`/modules/inference/theory/${data.chapter.step}`);
</script>

<SEO
	title={withSiteName(`${data.chapter.id} · ${data.chapter.title} · Inference`)}
	description={`${data.chapter.partName}: ${data.chapter.title}.`}
	{path}
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'Inference', path: '/modules/inference' },
			{ name: data.chapter.title, path }
		])
	]}
/>

<TheoryReader
	theory={data.theory}
	enhance={mountFigures}
	backHref={resolve('/modules/inference')}
	backLabel="Inference"
	titlePrefix={data.chapter.id}
	headMeta="{data.chapter.partName}{data.chapter.estMinutes
		? ` · ${data.chapter.estMinutes} min`
		: ''}"
	{chips}
	navLabel="Theory · Inference"
	navCode={data.chapter.id}
	navTitle={data.chapter.title}
	navHeadTitle="Inference"
	navHeadMeta="{totalChapters} chapters · {data.partGroups.length} parts"
	{navGroups}
	miniMeta={[`Part ${data.chapter.part}`, `${data.chapter.partPos} of ${data.chapter.partTotal}`]}
	prereqCards={data.prereqCards}
	prevLink={data.prev
		? {
				code: data.prev.id,
				title: data.prev.title,
				href: resolve('/modules/inference/theory/[chapter]', { chapter: data.prev.step })
			}
		: null}
	nextLink={data.next
		? {
				code: data.next.id,
				title: data.next.title,
				href: resolve('/modules/inference/theory/[chapter]', { chapter: data.next.step })
			}
		: null}
	meta={data.meta}
/>
