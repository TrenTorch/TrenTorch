import { buildLlmsFullTxt } from '$processes/seo/build-llms-txt';
import { collectLlmsData } from '$processes/seo/collect-llms-data';
import type { RequestHandler } from './$types';

export const prerender = true;

// Every paper, theory chapter and indexable problem with its canonical URL, written at build time.
export const GET: RequestHandler = () =>
	new Response(buildLlmsFullTxt(collectLlmsData()), {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' }
	});
