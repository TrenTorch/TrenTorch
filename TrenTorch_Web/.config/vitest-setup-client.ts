import '@testing-library/jest-dom/vitest';

// SvelteKit's generated `$app/env/public` module (dev) reads its values from a
// runtime global that only exists inside a running app. The values themselves
// are inlined, so an empty env is all the specs need.
(globalThis as { __sveltekit_dev?: unknown }).__sveltekit_dev ??= { env: {} };
