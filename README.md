# Snip the Sky

A first-person 3D kite-fighting game in React, Vite and three.js. Plays in English and Hindi.

## Run it on your computer

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. `npm run build` makes the finished site in `dist`, and `npm run preview` shows it.

## Put it on Vercel

**From GitHub**

1. Push this folder to a new GitHub repository.
2. On vercel.com choose Add New, then Project, and import the repository.
3. Leave the settings as they are (Vite, `npm run build`, `dist`) and press Deploy.

**From your computer**

```bash
npx vercel          # preview
npx vercel --prod   # live
```

No environment variables or `vercel.json` are needed.

## Make the CrazyGames version

```bash
npm run build:crazygames
```

Upload everything inside `dist-crazygames` (not the folder itself) to their Developer Portal. This version adds the CrazyGames SDK and uses relative paths. Nothing else differs.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/App.jsx` | Chooses which screen to show |
| `src/components/` | Menu, HUD, shop, pause, game over, loading |
| `src/useGame.js` | Connects React to the game engine |
| `src/i18n.js` | English and Hindi words on the screens |
| `src/game/engine.js` | Flight, rivals, string, sound, the 3D city, words drawn on the sky |
| `src/game/cities.js` | The cities: names, colours, water, time of day |
| `src/game/landmarks.js` | The famous buildings, built from simple shapes |
| `src/game/mesh.js` | Shapes shared by the two files above |
| `src/game/portal.js` | Messages to CrazyGames; does nothing elsewhere |
| `src/game/kites.js` | Kite names, colours and prices |
| `src/index.css` | All styles |

React draws the screens. The engine draws the game 60 times a second outside React, and tells React only when a number on the screen changes.

## Easy changes in `engine.js`

- Kites to cut per level: `need = Math.min(3 + lvl, 9)`
- How fast a pull moves the kite: `px * 0.0031`
- How fast string runs out: `19 * a * dt`
- Coins for grabbing a falling kite: `got += 8`

## Add a city

1. Add an entry to `CITIES` in `src/game/cities.js` with a new `id`. The comment at the top explains each setting.
2. Add a function with the same name as the `id` to `SIGHTS` in `src/game/landmarks.js`. Without one, the city has houses only.
3. Put a 320 x 200 picture for the menu in `src/assets/cities/<id>.jpg`.

Coins, best score, language and city are kept in the player's own browser (`localStorage`).

Licences for three.js, the hand models and the font are in `CREDITS.txt`.
