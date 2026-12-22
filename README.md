# Liris Classical

A free, installable classical music player. Browse by composer, period, form and performer; works are modelled separately from the recordings of them. No backend, no accounts.

Live at **https://pinardy.github.io/liris/**

## Music sources

Public-domain recordings from the Internet Archive, indexed into a catalog at runtime (about 240 works by 39 composers):

| Collection | Licence |
|---|---|
| [Musopen Collection](https://archive.org/details/MusopenCollectionAsFlac) | Public Domain Mark 1.0 |
| [The Complete Chopin Collection](https://archive.org/details/musopen-chopin) | CC0 1.0 |
| [Open Goldberg Variations](https://archive.org/details/OpenGoldbergVariations) | CC0 1.0 |
| [100 Classical Music Masterpieces](https://archive.org/details/100ClassicalMusicMasterpieces) | ⚠️ unverified |

The *100 Masterpieces* upload carries no licence statement; the app labels it as unverified. To drop it, remove it from `classicalCollections` in `src/services/archive/api.ts`.

Also: a *Contemporary* section (Creative Commons tracks via Jamendo), composer portraits from Wikimedia Commons, and your own imported files (MP3/FLAC/M4A/OGG), stored in the browser. The *Essentials* and *Start here* picks follow the popular and recommended flags of [Open Opus](https://openopus.org) (public-domain data); the mapping lives in `src/lib/essentials.ts`.

## Features

- Work pages with movements, recordings, program notes, and links to the score (IMSLP) and sung text (Wikisource)
- Essentials shelf and a *Start here* list on each composer's page
- Queue grouped by work; shuffle and skip by whole work; gapless movements
- Radio, daily mix, smart playlists, favorites, bookmarks, listening stats
- Offline downloads, sleep timer, playback speed, equalizer
- Optional lossless (FLAC) streaming and downloads where the source has it (Musopen Collection, Open Goldberg Variations)
- Lock-screen controls and background playback
- JSON backup and restore

## Setup

```bash
npm install
npm run dev       # dev server at /liris/
npm run build     # type-check + production build
npm run preview   # serve the build — use this to test offline/PWA behaviour
npm test
```

The classical catalog needs no API key. The Contemporary section and radio need a free Jamendo `client_id` from <https://devportal.jamendo.com/>, in `.env.local`:

```
VITE_JAMENDO_CLIENT_ID=your_client_id_here
```

It is a public usage identifier, not a secret.

## How the catalog is built

Each collection labels its files differently, so each has its own reader in `src/services/archive/parse.ts`. `classicalIndex.ts` groups the parsed rows into works and recordings; `src/lib/composers.ts` supplies dates, periods and name aliases the source data lacks.

## Deployment

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`). The app is served from `/liris/`, so `vite.config.ts` sets `base` and the workflow copies `index.html` to `404.html` for deep links.

## On a phone

Install to the home screen (Chrome: install prompt; iOS Safari: Share → Add to Home Screen).

- Music keeps playing when the phone is locked, with controls on the lock screen. iOS is stricter than Android about suspending web apps, so it is less reliable there.
- Leave the equalizer off for locked listening: it uses Web Audio, which phones suspend in the background.
- iOS ignores programmatic volume, so the volume slider is hidden there.
- Safari may clear storage after 7 days of non-use unless the app is installed.
