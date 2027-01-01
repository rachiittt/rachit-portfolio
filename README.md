# rachit-portfolio

Rachit Singh's engineering portfolio. One dark, moving liquid lies under the whole site: the name stands in it, the projects surface in it, it answers the pointer, and at the end light gathers in it and particles rise to form the RS monogram. Six projects have full case studies with working demos.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run check` | Lint, types, unit tests, production build |
| `npm run test:e2e` | Browser tests against the build (needs Google Chrome and `npm run build` first) |
| `npm run resume` | Rebuild the résumé PDF from `resume/resume.html` |
| `npm run build && npm start` | Production site on port 3000 |

Node 20.9 or newer. There is no database, no API key and no paid service. The one optional setting is in `.env.example`.

## Where things are

```
src/app/          routes: /, /work/[slug], /overview, 404, sitemap, robots
src/content/      every word and link on the site  <- edit here
src/features/     page sections, case studies, demos
src/lib/sim/      the logic behind each demo, no React
src/surface/      the liquid and the pointer's droplets, no React
src/webgl/        the particles of the closing scene, no React
src/styles/       design tokens and CSS
tests/            unit (Vitest) and browser (Playwright, axe)
```

## Guides

- [Editing the content](docs/content.md), including how to add a résumé
- [Deploying](docs/deployment.md)
- [How it works](docs/architecture.md), written to be explained out loud
- [What was tested, and what was not](docs/testing.md)

Built with Next.js, React, TypeScript, Three.js and Tailwind CSS.
