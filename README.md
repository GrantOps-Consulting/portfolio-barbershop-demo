# portfolio-barbershop-demo

Single-file static portfolio demo for GrantOps Consulting's homepage `ProjectsGrid`. Brand: **Trongate Barber Co.** — fictional modern Glasgow barbershop. Ships a fully custom in-page booker (4-step service → barber → time → details → confirmation), styled to match the cordovan/walnut palette, no third-party booking dependency.

Deployed to `barbershop-demo.grantopsconsulting.com` via GitHub Actions OIDC on push to `main`. Infrastructure (S3 + Cloudflare DNS) lives in `GrantOps-Consulting/grantops-web-infra` under client slug `portfolio-barbershop-demo`.

## Notes

- `<meta name="robots" content="noindex, nofollow">` — only intended path is the curated link from grantopsconsulting.com.
- Footer carries: *Portfolio demo by GrantOps Consulting — no real business sits at this address. View our work at [grantopsconsulting.com](https://grantopsconsulting.com/).*
- All "Book a Chair" CTAs (hero + topbar + nav + per-barber links) point at `#book`, which scrolls to the in-page booker. The booker is purely visual — it generates a fake `TBC-####` reference and does not transact.
- For a real-client engagement, the booker block (`<div class="booker" id="booker">` + the `renderBooker()` JS state machine) is the swap point: replace it with whatever booking platform the client actually uses (Booksy widget, Nearcut/Fresha link-out, Square Appointments, custom backend, etc.). Brief survey of the UK options, current as of May 2026: Booksy is the only one of Booksy/Nearcut/Fresha with a true inline embed (others are copy-paste hyperlinks).
- No build step for this host: `index.html` ships exactly as committed. (The grantopsweb.co.uk copy below has a build.)

## Outreach copy: barbershop-demo.grantopsweb.co.uk

Cold-outreach emails go from grantopsweb.co.uk and must never name grantopsconsulting.com, so the same files are also served, rewritten, at `https://barbershop-demo.grantopsweb.co.uk/` (noindex, like this host).

- `node scripts/build-outreach.mjs` copies the allow-listed files (`index.html`, `404.html`) into `dist/`, rewrites every `grantopsconsulting.com` to `grantopsweb.co.uk` (canonical, footer link and its text), writes a `_headers` file that adds `X-Robots-Tag: noindex, nofollow` to every path, then checks `dist/`: zero `grantopsconsulting` matches, noindex meta on every page, canonical on `https://grantopsweb.co.uk/`, footer link present. Any problem exits non-zero.
- Served by the Cloudflare Pages project `grantopsweb-barbershop-demo` (Git-connected to this repo, production branch `main`, build command `node scripts/build-outreach.mjs`, output directory `dist`, preview deployments off), with the custom domain `barbershop-demo.grantopsweb.co.uk`. Every push to `main` rebuilds it, so the two hosts never drift. A failed check fails the Pages build and the previous deployment stays live.
- `.github/workflows/check-outreach-build.yml` runs the same build and a grep on every PR.
- `scripts/` and `dist/` are excluded from the S3 sync in `deploy.yml`; the grantopsconsulting.com host is unchanged.
- A new page or asset must be added to `FILES` in the script, or it won't ship to the outreach host.
- Check the live copy: `curl -sSI https://barbershop-demo.grantopsweb.co.uk/ | grep -i x-robots-tag` and `curl -sS https://barbershop-demo.grantopsweb.co.uk/ | grep -ci grantopsconsulting` (must print 0).
