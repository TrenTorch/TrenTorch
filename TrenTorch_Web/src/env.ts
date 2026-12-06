import { defineEnvVars } from '@sveltejs/kit/env';

// Public values baked into the static bundle at build time (the anon key is meant to ship in client code, see
// .env.example). Each one must be set when building; CI falls back to .env.test's fake values.
export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: { public: true, static: true },
	PUBLIC_SUPABASE_ANON_KEY: { public: true, static: true },
	PUBLIC_BUG_REPORT_TURNSTILE_SITE_KEY: { public: true, static: true }
});
