# custom-scripts

Public CDN mirror of the front-end JavaScript for the Elevio Group site,
served to Webflow via **jsDelivr**. The full source repo (`elevio-group`)
stays private — only these JS files are public.

## Usage (Webflow custom code)

Pin to a tag so jsDelivr caches immutably:

```html
<!-- Site Settings → Footer -->
<script defer src="https://cdn.jsdelivr.net/gh/The-Branx/custom-scripts@v1/js/main.js"></script>

<!-- Page Settings → Before </body> (per page) -->
<script defer src="https://cdn.jsdelivr.net/gh/The-Branx/custom-scripts@v1/js/about.js"></script>
```

## Updating

1. Copy changed files from `elevio-group/js/` into `js/`.
2. Commit and push.
3. Tag the release (`git tag v2 && git push origin v2`) and bump the `@v2`
   in the Webflow URLs — or purge the jsDelivr cache for the pinned path.

GSAP + ScrollTrigger are loaded natively by Webflow (Site Settings → GSAP),
so these files must **not** re-import GSAP.
