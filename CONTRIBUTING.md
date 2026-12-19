# Contributing

Thanks for helping. Unmasked is plain HTML, CSS and JavaScript with no build step and no dependencies, so it is easy to get started.

## Run it

```bash
node scripts/serve.mjs      # then open http://localhost:8080
```

## Good first contributions

- **New phones.** Add an iPhone screen size to `IPHONES` or a Samsung model code to `SAMSUNG` in [`web/js/data.js`](web/js/data.js).
- **New graphics chips.** If your GPU name looks messy on the page, add the raw string and the clean name to the GPU test.
- **New fonts and apps.** Fonts that reveal installed software go in `FONT_CANDIDATES` and `fontHints`.
- **Browsers.** If a card says something wrong in your browser, open an issue with the browser name and version and what the card showed.

## Rules

- **Nothing may leave the device** except the IP lookup the user taps. No analytics, no fonts or scripts from other sites, no storage.
- Keep it **dependency-free** and keep the strict Content Security Policy (no inline scripts or styles).
- Write for **everyone**: short, plain English that a non-technical person understands.
- Add or update a **test** for every change.

## Tests

```bash
npm test                                  # unit tests for data.js
pip install playwright
python -m playwright install chromium
node scripts/serve.mjs &
python3 tests/e2e/test_site.py            # BROWSER=firefox or webkit for the others
```

By contributing you agree that your work is released under the [MIT License](LICENSE).
