# Retícula Studio

**Halftone pattern tool** — generates precise manga screen tones, halftone dot grids and editorial compositions.

🔗 **[mariogogh.com/reticula.studio](https://mariogogh.com/reticula.studio)**  
🎨 **[Open Web App](https://mariogogh.com/reticula.studio/app.html)**

---

## What it does

- **14 pattern types** — dot, hex, hachure, line, cross, diamond, speed lines, radial, zigzag, gradient dot, brick, gradient line, square, ellipse
- **8 shape masks** — circle, ellipse, rect, rounded rect, wave blob, crescent, teardrop, arch
- **Drag-and-drop layer panel** with visibility toggle, duplicate, delete
- **Figma plugin** — generate fully editable vector nodes directly in Figma
- **PNG export** from the web app
- Live canvas preview with blend modes, opacity, gradient controls

---

## Repository structure

```
/
├── index.html          ← Landing page (GitHub Pages root)
├── app.html            ← Web application
├── figma-plugin/
│   ├── manifest.json   ← Figma plugin manifest
│   ├── code.js         ← Plugin backend (Figma sandbox)
│   └── ui.html         ← Plugin UI (runs in iframe)
└── README.md
```

---

## Install — Web App

No install required. Open:

```
https://mariogogh.com/reticula.studio/app.html
```

---

## Install — Figma Plugin

Requires **Figma Desktop** (not the browser version).

1. Clone or download this repository
2. In Figma Desktop: **Plugins → Development → Import plugin from manifest…**
3. Navigate to `figma-plugin/manifest.json`
4. Run via **Plugins → Development → Retícula Studio**

The plugin generates real vector nodes — every dot, line and masked shape is individually selectable, resizable and recolorable in Figma.

---

## Deploy to GitHub Pages

This repo is configured for GitHub Pages with a custom subdomain.

### Steps

1. Fork or push to your GitHub account as `reticula.studio`
2. In repo **Settings → Pages**, set source to `main` branch, `/ (root)`
3. In **Settings → Pages → Custom domain**, enter `mariogogh.com/reticula.studio`
4. In your DNS provider, add:
   ```
   CNAME  reticula.studio  mariogogh.github.io
   ```
   Or if using a subpath (not subdomain), configure via your main site's reverse proxy / hosting.

> **Note:** `mariogogh.com/reticula.studio` is a **subpath**, not a subdomain. For a subpath deployment, set the repo name to `reticula.studio` — GitHub Pages will serve it at `mariogogh.github.io/reticula.studio`, and your host can proxy that.

---

## Color palette

| Token    | Hex       | Usage               |
|----------|-----------|---------------------|
| Cream    | `#FFF5F2` | Background          |
| Rose     | `#F5BABB` | Accent shapes       |
| Teal     | `#568F87` | Mid-tone patterns   |
| Forest   | `#064232` | Primary dark        |
| White    | `#FFFFFF` | Highlights          |
| Black    | `#000000` | Accents             |

---

## License

MIT — free to use, modify, distribute.
