<script lang="ts">
	import logoMark from '$assets/logo-mark.png';
	import { dotMark } from '../lib/illustrations';

	// The torch mark followed by the dotted wordmark. `.tmark` and `.dotmark`
	// are styled in styles/tt (the torch flips for dark mode there too).
	const wordmark = dotMark({ r: 4.7 });
</script>

<img class="tmark" src={logoMark} alt="" width="18" height="28" />
<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG built by our own library, no user input -->
{@html wordmark}
