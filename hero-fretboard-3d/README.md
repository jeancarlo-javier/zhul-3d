# hero-fretboard-3d

A live Three.js sandbox of a guitar fretboard + headstock, built for the AuralFret hero section. Custom geometry (no GLTF), PBR materials, lil-gui live controls, and a checkpoint system for snapshotting parameter values.

## Running

```sh
npx serve ..    # from this folder
# then open http://localhost:3000/hero-fretboard-3d/
```

Or open `index.html` directly via `file://`.

## Controls

- **Drag** — orbit
- **Scroll** — zoom
- **Right-drag** — pan
- `W` — toggle wireframe
- `R` — reset view
- `H` — hide GUI panel

The lil-gui panel on the right exposes geometry, materials, lighting, and checkpoint actions.

## Version log

| Version | Notes |
| --- | --- |
| v0.11 | Tapered headstock + subtle AuralFret logo decal (0.3 opacity, 0.46 scale) |
| v0.9  | Initial headstock checkpoint (paddle shape) |
| v0.8.2 | Fixed inverted string winding + parametric `t = i / segments` |
| v0.8  | Custom BufferGeometry strings replace cylinders |

## Files

- `index.html` — entry, importmap, HUD
- `main.js` — scene, geometry, materials, lighting, GUI, checkpoints
- `style.css` — HUD styling
- `assets/logo-white.png` — headstock decal texture
