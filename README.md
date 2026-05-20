# zhul-3d

A collection of small 3D sandboxes built with [Three.js](https://threejs.org/). No build step — open any `index.html` in a browser (or serve the folder statically) and it runs.

## Models

| Model | Folder | What it is |
| --- | --- | --- |
| Hero Fretboard | [`hero-fretboard-3d/`](./hero-fretboard-3d/) | Guitar fretboard + headstock for the AuralFret hero section |

## Conventions

- One folder per model. Folders are kebab-case and self-contained.
- Each model has `index.html` (entry), `main.js` (scene), `style.css`, and an `assets/` folder for textures/images.
- Each model has its own `README.md` documenting what it is, controls, and a version log.
- Dependencies load via importmap from [esm.sh](https://esm.sh). No `package.json`, no install.

## Running locally

Any static server works. From the repo root:

```sh
npx serve .
# then open http://localhost:3000/hero-fretboard-3d/
```

Or open `index.html` directly via `file://` — most models work without a server.
