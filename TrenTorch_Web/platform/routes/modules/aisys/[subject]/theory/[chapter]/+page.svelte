<script lang="ts">
	import { resolve } from '$app/paths';
	import SEO from '$components/SEO.svelte';
	import TheoryReader, { type TheoryNavGroup } from '$components/TheoryReader.svelte';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const hrefFor = (step: string) =>
		resolve('/modules/aisys/[subject]/theory/[chapter]', {
			subject: data.subject.slug,
			chapter: step
		});

	const navGroups = $derived<TheoryNavGroup[]>(
		data.partGroups.map((g) => ({
			id: g.id,
			title: g.title,
			open: g.open,
			items: g.items.map((item) => ({
				code: item.code,
				label: item.label,
				current: item.current,
				href: hrefFor(item.step)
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
			: [])
	]);

	const path = $derived(`/modules/aisys/${data.subject.slug}/theory/${data.chapter.step}`);
	const subjectPath = $derived(`/modules/aisys/${data.subject.slug}`);
</script>

<SEO
	title={withSiteName(`${data.chapter.id} · ${data.chapter.title} · ${data.subject.title}`)}
	description={`${data.subject.title}, ${data.chapter.section}: ${data.chapter.title}.`}
	{path}
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'ML', path: '/modules/aisys' },
			{ name: data.subject.title, path: subjectPath },
			{ name: data.chapter.title, path }
		])
	]}
/>

<TheoryReader
	theory={data.theory}
	backHref={resolve('/modules/aisys/[subject]', { subject: data.subject.slug })}
	backLabel={data.subject.title}
	titlePrefix={data.chapter.id}
	headMeta="{data.chapter.section}{data.chapter.estMinutes
		? ` · ${data.chapter.estMinutes} min`
		: ''}"
	{chips}
	navLabel="Theory · {data.subject.title}"
	navCode={data.chapter.id}
	navTitle={data.chapter.title}
	navHeadTitle={data.subject.title}
	navHeadMeta="{totalChapters} chapters · {data.partGroups.length} sections"
	{navGroups}
	miniMeta={[data.chapter.section, `${data.chapter.sectionPos} of ${data.chapter.sectionTotal}`]}
	prereqCards={data.prereqCards}
	prevLink={data.prev
		? { code: data.prev.id, title: data.prev.title, href: hrefFor(data.prev.step) }
		: null}
	nextLink={data.next
		? { code: data.next.id, title: data.next.title, href: hrefFor(data.next.step) }
		: null}
	meta={data.meta}
/>
