import { buildLlmsTxt } from '$processes/seo/build-llms-txt';
import { collectLlmsData } from '$processes/seo/collect-llms-data';
import type { RequestHandler } from './$types';

export const prerender = true;

// The short llms.txt (https://llmstxt.org), written at build time so its counts and links always match the content.
export const GET: RequestHandler = () =>
	new Response(buildLlmsTxt(collectLlmsData()), {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' }
	});
