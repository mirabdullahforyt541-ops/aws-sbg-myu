# AWS Student Builder Group · Muslim Youth University

The chapter website: a single self-contained `index.html` (images and Three.js r186 are embedded), so it deploys to any static host as one file.

## Deploy on Vercel

1. Import this repository in Vercel (Add New → Project → pick this repo).
2. Framework preset: **Other**. No build command and no output directory are needed.
3. Deploy. Every push to `main` redeploys.

`vercel.json` adds basic security headers and makes browsers fetch the latest page. Routing uses `#/` links, so no rewrites are needed.

## Editing

The page is generated from the files in `source/build/`:

- `hero_shatter.js`: the WebGL shatter hero
- `pages3d.js` / `pages3d.css`: the 3D scenes on each page
- `features.js` / `features.css`: transitions, boot screen, events tools, FAQ search, join steps and the other UI features
- `patch.py`: applies everything to the original page and writes `site/index.html` (folder build) and `site-single/index.html` (single file)

Chapter settings (application deadline, "labs this month" ring, event times) are at the top of `source/build/features.js`.
