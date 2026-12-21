---
name: verify
description: Try a change for real before you commit it. Run after any change to content, overrides, theme config or build config. The tests are a different check and do not replace this one.
---

# Verify

`npm test` builds the site once and reads the files in `_site/`. It never serves the site and never fetches a page. Run these steps as well. They need only `npm ci`, `curl` and the repo. No browser and no AWS keys.

1. `npm ci`. Skip it when `node_modules/` is there.
2. `npm run build`. It must exit 0 and print `Finished Vite build`. The output goes to `_site/`, which git ignores.
3. Serve it on a spare port and keep the process id:

   ```bash
   npx serve _site -l 5055 > /dev/null 2>&1 &
   SERVE_PID=$!
   ```

4. Fetch a page that uses the part you changed. Pick it from the table.
5. Fetch a path that does not exist. It must fail:

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' localhost:5055/nope-xyz   # 404
   curl -s -o /dev/null -w '%{http_code}\n' localhost:5055/           # 200
   ```

6. `kill $SERVE_PID`. Stop it before you commit, and when a step fails.

The `serve` process runs as a child of `npx`. If `kill $SERVE_PID` leaves the port busy, find the leftover with `pgrep -af 'serve _site'` and kill that process id.

## Which page to fetch

| You changed | Fetch | Look for |
| --- | --- | --- |
| A layout in `overrides/layouts/` | A page that uses it, such as `/posts/firstpost/` | The markup you edited |
| A style in `overrides/styles/` | `/` | The `assets/css/main.*.css` link, then fetch it and look for your rule |
| A feature in `overrides/features/<name>/` | A page with `<name>` under `features:` in its front matter | A `<script>` for `assets/scripts/<name>.*.js` |
| Content in `content/` | Its own URL | The text you wrote |

`/shortcodes-demo/` and `/posts/firstpost/` declare `code-highlighting`, so each links `assets/scripts/code-highlighting.*.js`. No page declares `example`, so `_site/assets/scripts/example.*.js` exists but nothing links it. To check a feature, add `features: - <name>` to a page first.

Fetch the linked file too and expect `200`. A page that links a script the server lacks is a bug the tests miss.
