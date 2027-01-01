# Deploying

Every page is prerendered, so any host that runs Next.js works. Vercel's free plan is the simplest.

1. Push this repository to GitHub.
2. In Vercel, import it. The defaults are right; there are no secrets to add.
3. Open the deployed address and check `/sitemap.xml`. The links should use your domain.

## With a custom domain

Set `NEXT_PUBLIC_SITE_URL` to the full address, such as `https://example.com`, then redeploy. It feeds canonical links, the sitemap and social previews.

## On your own server

```bash
npm ci && npm run build
PORT=3000 npm start
```

Put it behind a proxy that provides HTTPS and compression. Security headers are set in `next.config.ts`.

## Before sharing the link

- `npm run check` and `npm run test:e2e` both pass
- The email in `site.ts` is one you want to be public
- Every source link opens in a private window, so no repository is private by accident
- The preview looks right when the link is pasted into a chat
