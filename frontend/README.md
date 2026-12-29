# Frontend (Next.js)

Next.js (App Router), TypeScript, Tailwind CSS 4, Recharts, Motion. The theme is a set of CSS variables in `app/globals.css`, so light and dark share the same components.

```
app/page.tsx            public landing page (server rendered, SEO metadata, structured data)
app/login               sign in, register, one-click demo
app/datasets            overview with sparklines and the live activity feed
app/datasets/[id]       health gauge, batch strip, charts (click to inspect), incidents, simulator, upload
app/incidents, analytics, team, settings
components/             Shell (sidebar, shortcuts), Palette (Ctrl K), Activity, Sparkline, Ask, ui (toasts, gauge, polling)
lib/api.ts              typed API client with readable errors
```

Run: `npm install && npm run dev` (needs the API; set `NEXT_PUBLIC_API_URL`). Build: `npm run build`.
Keyboard: `Ctrl K` or `/` search, then `g d`, `g i`, `g a`, `g s`, `g t` to jump between pages.
