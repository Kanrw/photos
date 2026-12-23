# London & Beyond

[Browse the photographs](https://kanrw.github.io/photos/) by Kanrw, 2025–2026.

This static gallery runs on GitHub Pages from the root of the main branch. Open `index.html` directly to preview it offline. The site uses local fonts and images, with no database, analytics, or external scripts.

## Editing the collection

The order in `photos.js` controls the gallery. Use one record per photograph with a unique lowercase slug, a title, descriptive alt text, and a group (`city`, `coast`, or `nature`). The width and height describe the large image. Dates use YYYY-MM-DD. Leave the lens field empty if unknown.

Export two sRGB WebP files with the same proportions. Use `images/slug-s.webp` for the thumbnail (860 px maximum edge) and `images/slug.webp` for the larger version (up to 2400 px). Strip embedded metadata before publishing. Only add images intended for public viewing. Removing a record from the gallery does not remove files from Git history.

Photographs © Kanrw. All rights reserved.
