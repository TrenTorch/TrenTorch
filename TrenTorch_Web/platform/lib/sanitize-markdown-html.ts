import DOMPurify from 'isomorphic-dompurify';

/**
 * Sanitizes rendered markdown and makes links that leave the site open in a new tab, so a reader who clicks a
 * source does not lose the editor they were working in. Site links (starting with "/") are left alone.
 */
export function sanitizeMarkdownHtml(html: string): string {
	const openExternalInNewTab = (node: Element) => {
		if (node.tagName !== 'A') return;
		if (!/^https?:\/\//i.test(node.getAttribute('href') ?? '')) return;
		node.setAttribute('target', '_blank');
		node.setAttribute('rel', 'noopener noreferrer');
	};
	DOMPurify.addHook('afterSanitizeAttributes', openExternalInNewTab);
	try {
		return DOMPurify.sanitize(html);
	} finally {
		DOMPurify.removeHook('afterSanitizeAttributes', openExternalInNewTab);
	}
}
