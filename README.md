# Lucky Circuit (Mythbound)

The active game lives at this project root. It is a Phaser 3 tower-defense game with collectible dice, hero upgrades, poker weapons, symbol runes, enemy waves, and push/farm progression.

## Run and deploy

Install dependencies and start the development server:

```powershell
npm.cmd install
npm.cmd run dev
```

Build the deployable static app:

```powershell
npm.cmd run build
```

The build output is `production/`. Vercel is configured to run `npm run build` and publish this directory. For other static hosts, set the publish directory to `production`. To preview the production build locally, run `npm.cmd run preview`.

`map-art-v2/` is an older standalone snapshot and is not the active source or a deployment target. Do not deploy it. The root `package.json` build command is the single supported production build.

## Current map and theme

The root app is the active version. It keeps the existing battlefield presentation. The separate `map-art-v2/` folder is an older standalone snapshot, not a newer replacement for this app.

Key files:

- `src/game/main.js` wires the game systems and active map presentation.
- `src/game/main.js` wires the active game systems and presentation.
- `src/casino/theme.css` defines the red, black, and white UI palette.
- `src/game/config.js` contains enemy, wave, path, and placement configuration.
- `src/casino/equipment.js` and `src/casino/equipmentUI.js` define equipment behavior and controls.

Run `npm.cmd test` to execute the project checks.
