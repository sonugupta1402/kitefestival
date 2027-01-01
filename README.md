# Snip the Sky (असली पेंच)

A nostalgic first-person 3D Indian rooftop kite-fighting (*pech*) game built with **React**, **Vite**, and **Three.js**, ready to deploy on **Vercel**. Plays in English and Hindi.

## Features

- **4 Iconic City Rooftops**: Jaipur (Pink City chhatris), Old Delhi (domes & minarets), Ahmedabad (colorful pol houses), and Varanasi (ghat shikharas) with golden-hour sky domes, drifting clouds, flapping pigeons, and fluttering rooftop bunting.
- **Sky Traffic Options & Player Name**: Choose between *Calm Sky*, *Festival*, or *Mayhem* kite density and enter your name before launching.
- **Real String-Crossing (*Pech*) Fighting**: Cross your curved manjha string against rival strings to spark a live *pech* duel.
  - **Pull / Kheench** (Click / `Space` / `W` / `↑` / button): Tightens the line and triggers whip-pulls (*thumka*) to slice drifting rivals.
  - **Slack / Dheel** (Right-click / `Shift` / `S` / `↓` / button): Gives slack to out-cut pulling rivals and flies deeper into the sky.
  - **Catch *Kati Patang***: Sweep over or tap tumbling cut kites to loot bonus coins (`+8` each)!
- **Kite Shop**: 6 hand-drawn patang designs with distinct painted motifs and balanced flight stats (*Cut*, *Speed*, *Dheel*).
- **Procedural Web Audio**: Ambient wind, spinning wooden charkhi ratchet clicks, *pech* friction sizzle, string snaps, and celebratory *Kai Po Che!* chimes — zero external audio files.
- **Bilingual**: Full English and Hindi (`हिंदी`) interface and sky callouts.

## Run Locally

Needs Node.js 22.12 or newer.

```bash
cd snip-the-sky
npm install
npm run dev
```

Build and preview:

```bash
npm run build
npm run preview
```

## Deploy on Vercel

1. Push this project to GitHub.
2. On [vercel.com](https://vercel.com), click **Add New → Project** and import your repository.
3. If your repo root is the parent folder, set **Root Directory** to `snip-the-sky`. Otherwise leave defaults (`vite`, `npm run build`, `dist`).
4. Click **Deploy**!

Or via CLI from inside `snip-the-sky`:

```bash
npx vercel --prod
```

## Project Structure

| Path | Purpose |
| --- | --- |
| `src/game/engine.js` | Three.js 3D scene, curved strings, *pech* physics, particles, falling kites |
| `src/game/cities.js` | Jaipur, Old Delhi, Ahmedabad, and Varanasi palettes & sky traffic presets |
| `src/game/kites.js` | Patang catalog, stats, and Canvas art generator |
| `src/game/textures.js` | Procedural sky domes, facades, clouds, sparks, charkhi thread |
| `src/game/audio.js` | Procedural Web Audio synthesizer |
| `src/components/` | Menu, HUD, Shop, PatangCanvas, Paused, GameOver, Loading |
| `src/i18n.js` | English and Hindi text & sky callouts |
| `src/useGame.js` | React hook bridging the 60fps engine to UI screens |
