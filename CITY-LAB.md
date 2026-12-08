# Interactive City Lab

Experimental real-time rendering of the existing city geometry, independent of the painted tile viewer.

## Run locally

Requires Node 24+ and the upstream pipeline dependencies. From the repository root:

```sh
npm install
npm run fetch -- azrieli-lab
npm run ground -- azrieli-lab
npm run scene -- azrieli-lab
npm run city-lab -- azrieli-lab --lat 32.074 --lon 34.792 --radius 350
```

Open http://localhost:4174. Alternatively use the existing rothschild area instead of azrieli-lab, with its default center.

The local server reads generated ground and scene data; it does not require the upstream private archive or AI-painted imagery. Missing data causes a clear error rather than substituting fictional buildings. The server binds to localhost only.

## Controls

Drag to orbit, scroll/pinch to zoom, choose camera presets, switch projection, adjust field of view and sun angle. Compare the original procedural façade shader with an experimental physically lit concrete material. The latter currently removes the façade window pattern; it is a lighting study, not a photorealistic texture solution. The sun slider changes physical lighting only, not the original shader's baked/procedural lighting.

## Limitations

- Prototype, not tested in a browser yet. Upstream data downloads and TypeScript/build checks must be run in a workspace with dependencies and network access.
- Fixed bounded geographic patch, no streaming or LOD, no railway integration yet.
- Geometry is based on open GIS data; façade appearance is procedural, not photographic.
- Keep the MIT copyright notice and upstream ATTRIBUTION.md. Verify source-specific data terms and ODbL obligations before distributing derived geometry or deploying publicly.
- Original tile rendering stays unchanged outside explicit interactive mode.
