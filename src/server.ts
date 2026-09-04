// Cloudflare Worker entry point.
//
// `@tanstack/react-start/server-entry` is TanStack Start's own default
// server entry — a ready-made `{ fetch }` object wired up correctly against
// whichever build environment produced it. Importing it directly here
// (rather than hand-rolling a wrapper around our own entry-server.tsx) is
// the pattern TanStack Start's own Cloudflare template uses, and it avoids
// a real bug we hit with a hand-rolled entry: if the Worker gets built in a
// Vite environment other than the one TanStack Start's manifest plugin
// manages, the client hydration script silently falls back to a dev-only
// path that 404s in production. Using the framework's own server entry
// sidesteps that class of bug entirely rather than requiring us to manually
// pin `viteEnvironment: { name: 'ssr' }` in vite.config.ts.
export { default } from '@tanstack/react-start/server-entry'
