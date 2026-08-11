# Photolab

A TanStack-powered storefront configured for Cloudflare Workers deployment.

## Stack

- React + Vite
- TanStack Router
- TanStack Query
- Cloudflare Vite plugin + Wrangler

## Local development

```bash
npm install
npm run dev
```

The app runs on http://localhost:3000.

## Production build

```bash
npm run build
```

## Deploy to Cloudflare Workers

```bash
npm run deploy
```

This project includes a Wrangler configuration for Cloudflare Workers deployment.
