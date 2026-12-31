# The website of Strander

GitHub Pages serves the root of this branch at <https://mohammad-dwairi.github.io/strander/>. The app itself is in `main`.

- `source/` is what the website is made of. Change it there.
- `index.html`, `preview.png` and `assets/` are built from it. Never change them by hand.

```bash
cd source
pnpm install --frozen-lockfile
pnpm dev     # the website, with hot reload
pnpm build   # checks it, and writes it to the root of the branch
```

Commit the built files with the change. A push puts them online.

These are copies from `main`. Copy them again when they change in the app:

| Here | In `main` |
| --- | --- |
| `source/src/styles/tokens.css` | `src/styles/tokens.css` |
| `source/images/icon.svg` | `src-tauri/icons/icon.svg` |
| the pictures in `source/images/` | taken of the app, with made-up content |
