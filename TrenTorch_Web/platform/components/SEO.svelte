<script lang="ts">
	import { absoluteUrl } from '$processes/seo/absolute-url';
	import { OG_IMAGE_HEIGHT, OG_IMAGE_PATH, OG_IMAGE_WIDTH, SITE_NAME } from '$processes/seo/site';
	import { toJsonLdScript } from '$processes/seo/to-json-ld-script';

	interface Props {
		// The complete <title>. Callers add the site name via withSiteName().
		title: string;
		description: string;
		path: string;
		type?: 'website' | 'article';
		noindex?: boolean;
		jsonLd?: object | object[];
		// Alt text of the share image. Defaults to the site-wide image's own description.
		imageAlt?: string;
		// Emitted as <meta name="keywords"> when non-empty.
		keywords?: string[];
		// Extra tags such as Google Scholar's citation_* (name) or article:* (property).
		metaTags?: MetaTag[];
	}

	interface MetaTag {
		name?: string;
		property?: string;
		content: string;
	}

	const DEFAULT_IMAGE_ALT = 'TrenTorch: build PyTorch by hand, in your browser';
	// Already emitted below; a caller cannot add a second copy through metaTags.
	const RESERVED = /^(description|robots|keywords|og:.*|twitter:.*)$/;

	let {
		title,
		description,
		path,
		type = 'website',
		noindex = false,
		jsonLd,
		imageAlt = DEFAULT_IMAGE_ALT,
		keywords = [],
		metaTags = []
	}: Props = $props();

	const canonical = $derived(absoluteUrl(path));
	const image = absoluteUrl(OG_IMAGE_PATH);
	const scripts = $derived([jsonLd ?? []].flat().map(toJsonLdScript));
	const extraTags = $derived(
		metaTags.filter((tag) => {
			const key = tag.name ?? tag.property;
			return key !== undefined && tag.content !== '' && !RESERVED.test(key);
		})
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if keywords.length > 0}
		<meta name="keywords" content={keywords.join(', ')} />
	{/if}
	<link rel="canonical" href={canonical} />
	{#if noindex}
		<meta name="robots" content="noindex, follow" />
	{/if}

	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:type" content={type} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content={String(OG_IMAGE_WIDTH)} />
	<meta property="og:image:height" content={String(OG_IMAGE_HEIGHT)} />
	<meta property="og:image:alt" content={imageAlt} />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />

	{#each extraTags as tag (`${tag.name ?? ''}|${tag.property ?? ''}|${tag.content}`)}
		<meta name={tag.name} property={tag.property} content={tag.content} />
	{/each}

	{#each scripts as script (script)}
		<!-- Safe: the payload is our own JSON, and toJsonLdScript escapes every `<`
		     so nothing in it can close the script element. -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html script}
	{/each}
</svelte:head>
