# Build Your Coffee Blend

A premium interactive coffee blending experience with a dark luxury theme, gold & bronze accents, and realistic falling-bean animation powered by Three.js.

## Run locally

Serve the project over HTTP (required for loading images and scripts):

```bash
cd "E:\coffe shop"
python -m http.server 3782
```

Then open **http://localhost:3782** in your browser.

Alternatively, use `npx serve -p 3782` or any static file server from the project root.

## Structure

- `index.html` — Layout (hero, blending station, beans & roasts, checkout)
- `css/style.css` — Dark theme, gold/bronze, animations
- `js/main.js` — Three.js beans, scale, summary, checkout logic
- `images/` — Your assets (containers, beans, scale+bowl, +/- buttons, etc.)

## Features

- **Blending station:** +/- per bean, grams displayed, beans fall from containers into bowl (Three.js).
- **Live scale:** Total weight updates with animated number transition.
- **Summary:** Selected beans, grams, flavor profile, total weight, price.
- **Checkout:** Grind options, delivery address, payment, order summary, place order.

All images are loaded from `images/` only.
