# Stardust Quest (first clickable test version)

Gamified self-help quest app built on the Stardust Method. Static site: Vite + React + TypeScript, no backend, no accounts, no payments. Progress is saved in the browser (localStorage).

## Run it
```
npm install
npm run dev        # local dev server
npm test           # unit tests for the game rules (src/core)
npm run build      # static site in dist/
npm run preview    # serve dist/ locally (open the printed URL on your phone's browser or at 390x844)
npm run screenshots   # needs Chrome; clicks through every feature (with checks) and writes 390x844 screenshots to ../screenshots-v2
python3 scripts/contact_sheet.py   # combines them into contact-sheet.png
```

## How it is organised
| Folder | What it is |
| --- | --- |
| `src/core/` | **Game rules, no UI.** Steps and level-gated versions, stardust, 2x wand multiplier, joules, levels, envelope/chest rewards, never-the-same-reward-twice picker, toolbox (pin every day / add to today / Spell of the Day tools), day-or-night rule, music-link parsing. All numbers live in `rules.ts` and are marked placeholder where the spec says TBD. Tests: `engine.test.ts`. |
| `src/skins/<id>/` | **Look and words.** All quest copy, the day and night colour sets, fonts, icons and the SVG art (envelope, chest, jar, wand, sun/moon backdrop). `magic/` is the only skin. |
| `src/skins/types.ts` | The contract a skin must fill in. |
| `src/storage/` | `StorageAdapter` interface + localStorage version. A Supabase version can implement the same 3 methods later. |
| `src/ui/` | Screens and components. They read text/art from the active skin and call core functions. |

### Day and night
`resolveThemeMode` (core) picks day or night from the local hour (`DAY_STARTS_HOUR` / `NIGHT_STARTS_HOUR` in `rules.ts`). A skin supplies `themes.day`, `themes.night` (CSS variables) and a `Scene` backdrop. Me > Settings has a tester switch (Auto / Day / Night).

### Step versions
`VERSIONS` in `rules.ts` lists the versions and the level each unlocks at (placeholders). Earlier versions stay selectable.

### Add a second skin
Copy `src/skins/magic/` to `src/skins/<new-id>/`, change `id`, `name`, `theme`, `labels`, `copy` and `visuals`. It is picked up automatically (no other file changes); a skin picker then appears in Me > Settings.

### Replace placeholder art
Each visual is one component in `src/skins/magic/visuals.tsx` (`Envelope`, `Chest`, `Jar`, `Wand`, `WandBadge`, `Scene`). Swap its body for an `<img>` of your own art; keep the `open` / `count` / `charge` / `lit` / `mode` props. Emoji icons are in `skin.icons`, step icons in `copy.ts`.

### Combined Momentum + Movement (later)
`settings.combineMomentumMovement` exists in the saved data and shows as a disabled switch in Settings. The flow is not built yet.

## Deploy to GitHub Pages
The build uses relative asset paths, so it works under `https://<user>.github.io/<repo>/`.

1. On github.com (Katja's account) create an empty repo, e.g. `stardust-quest` (no README/licence).
2. In this folder: `git remote add origin https://github.com/<user>/stardust-quest.git`, `git branch -M main`, `git push -u origin main`.
3. In the repo: Settings > Pages > Build and deployment > Source: **GitHub Actions**. The included workflow (`.github/workflows/pages.yml`) then runs tests, builds and publishes on every push to `main` (watch it under the Actions tab).
4. The site appears at `https://<user>.github.io/stardust-quest/` after the first run (about 1 minute).

No-Actions alternative: `npm run build`, then drag the contents of `dist/` onto https://app.netlify.com/drop, or push `dist/` to a `gh-pages` branch and set Settings > Pages > Source: Deploy from a branch.
