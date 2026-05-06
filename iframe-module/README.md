# Three.js CSS3D Iframe Module

This folder contains an **extracted, self-contained copy** of the iframe-in-3D-scene logic from the portfolio project.

It uses Three.js **CSS3DRenderer** to embed a real, interactive `<iframe>` inside a WebGL scene — making it appear as if a website is playing on an in-world monitor screen.

---

## How it works

| File | Role |
|---|---|
| `MonitorScreen.ts` | Core logic: creates the iframe, CSS3D plane, occlusion mesh, texture overlays, and perspective dimmer |
| `Renderer.ts` | Sets up both the `WebGLRenderer` and `CSS3DRenderer`, renders them both every frame |
| `EventEmitter.ts` | Tiny utility for custom events (used for `enterMonitor` / `leftMonitor` camera triggers) |
| `index.html` | Minimal HTML shell showing the required `#webgl` and `#css` div anchors |

---

## Key concepts

### Dual renderer setup
Two renderers run in parallel:
- `WebGLRenderer` → renders the 3D scene into `#webgl`
- `CSS3DRenderer` → renders HTML elements (including the iframe) into `#css`

The `#css` div sits **behind** `#webgl` in the DOM (`z-index: -1`), but the WebGL renderer "punches a transparent hole" in the depth buffer so the iframe shows through.

### The occlusion trick
In `createCssPlane()`, a `THREE.Mesh` with `colorWrite: false` is added to the GL scene at the same position as the CSS3D object. This mesh writes to the depth buffer but not the color buffer — effectively masking out everything behind the screen plane so the iframe peeks through correctly.

### Texture overlays
`createTextureLayers()` stacks semi-transparent planes (smudge, inner shadow) over the iframe to give it a physical monitor feel.

### Perspective dimmer
`createPerspectiveDimmer()` adds a black `AdditiveBlending` plane whose opacity is calculated each frame based on camera distance and view angle — dimming the screen when viewed at an angle.

---

## Minimum HTML structure required

```html
<div id="css"></div>   <!-- CSS3DRenderer target — must be behind #webgl -->
<div id="webgl"></div> <!-- WebGLRenderer target -->
```

And in CSS:
```css
#css  { position: absolute; top: 0; left: 0; z-index: -1; pointer-events: auto; }
#webgl { position: absolute; top: 0; left: 0; z-index: 1;  pointer-events: none; }
```

---

## Required npm packages

```
three
```

TypeScript types are included in `three`'s package (`@types/three` is bundled).

---

## Customisation

| What to change | Where |
|---|---|
| iframe URL | `MonitorScreen.ts` → `createIframe()` → `iframe.src` |
| Screen position in 3D space | `MonitorScreen.ts` → `this.position` (Vector3) |
| Screen tilt | `MonitorScreen.ts` → `this.rotation` (Euler, in degrees × DEG2RAD) |
| Screen resolution | `MonitorScreen.ts` → `SCREEN_SIZE` constant |
| Texture overlays | `MonitorScreen.ts` → `createTextureLayers()` |
