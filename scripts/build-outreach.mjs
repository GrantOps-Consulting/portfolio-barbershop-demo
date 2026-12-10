#!/usr/bin/env node
// Builds the cold-outreach copy of this demo into dist/ and checks it.
//
// This repo serves two hosts from the same committed files:
//   *.grantopsconsulting.com  the files exactly as committed, synced to S3 by .github/workflows/deploy.yml.
//                             No build step; this script is not involved.
//   *.grantopsweb.co.uk       dist/ from this script, built and served by a Cloudflare Pages project
//                             (build command `node scripts/build-outreach.mjs`, output directory `dist`).
//
// Cold-outreach emails go from grantopsweb.co.uk and must never name grantopsconsulting.com, so this copy
// rewrites every grantopsconsulting.com reference (canonical, footer link and its text) to grantopsweb.co.uk.
// Then it checks dist/ and exits non-zero on any problem, which fails the Pages build: Pages deploys nothing
// and the previous deployment stays live.
//
// Checks:
//   - no "grantopsconsulting" anywhere in dist/ (any case, any file, _headers included)
//   - every page carries <meta name="robots" content="...noindex...">
//   - every canonical link is on https://grantopsweb.co.uk/
//   - index.html links to https://grantopsweb.co.uk/ (the footer link)
//   - _headers sends X-Robots-Tag: noindex on every path (custom domain and *.pages.dev alike)
//   - dist/ holds only the allow-listed files below plus _headers
//
// No dependencies: plain Node (>= 16), so the Pages build needs no package.json or npm install.
//   node scripts/build-outreach.mjs        build dist/ and check it
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const MAIN_DOMAIN = /grantopsconsulting\.com/gi;
const OUTREACH_DOMAIN = 'grantopsweb.co.uk';
const OUTREACH_ORIGIN = `https://${OUTREACH_DOMAIN}`;
const FORBIDDEN = /grantopsconsulting/i;

// Allow-list: only these files ship to the outreach host. A new page or asset must be added here.
const FILES = ['index.html', '404.html'];

const HEADERS = `# Cloudflare Pages headers for the grantopsweb.co.uk copy (written by scripts/build-outreach.mjs).
# Every path on every host this Pages project serves (the custom domain and *.pages.dev) is noindex,
# matching the robots meta in each page. Never Disallow these hosts in a robots.txt: a crawler has to
# fetch a page to see this header.
/*
  X-Robots-Tag: noindex, nofollow
`;

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);

let rewrites = 0;
for (const f of FILES) {
  if (!fs.existsSync(path.join(root, f))) {
    console.error(`FAIL: allow-listed file ${f} is missing from the repo`);
    process.exit(1);
  }
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  const out = src.replace(MAIN_DOMAIN, () => {
    rewrites += 1;
    return OUTREACH_DOMAIN;
  });
  fs.writeFileSync(path.join(dist, f), out);
}
fs.writeFileSync(path.join(dist, '_headers'), HEADERS);

// ---- checks ----
const problems = [];
const fail = (msg) => problems.push(msg);

const shipped = fs.readdirSync(dist).sort();
const expected = [...FILES, '_headers'].sort();
if (JSON.stringify(shipped) !== JSON.stringify(expected)) {
  fail(`dist/ holds ${shipped.join(', ')}; expected exactly ${expected.join(', ')}`);
}

for (const f of shipped) {
  const lines = fs.readFileSync(path.join(dist, f), 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (FORBIDDEN.test(line)) fail(`${f}:${i + 1} mentions grantopsconsulting: ${line.trim().slice(0, 160)}`);
  });
}

for (const f of FILES.filter((name) => name.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(dist, f), 'utf8');
  const robots = [...html.matchAll(/<meta[^>]+name=["']robots["'][^>]*>/gi)].map((m) => m[0]);
  if (!robots.some((m) => /content=["'][^"']*noindex/i.test(m))) fail(`${f} has no noindex robots meta`);
  for (const m of html.matchAll(/<link[^>]+rel=["']canonical["'][^>]*>/gi)) {
    const href = /href=["']([^"']*)["']/i.exec(m[0])?.[1] ?? '';
    if (!href.startsWith(`${OUTREACH_ORIGIN}/`)) fail(`${f} canonical is not on ${OUTREACH_ORIGIN}: ${href}`);
  }
}

const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
// The footer link: an <a>, not the canonical <link>, which carries the same href.
const originRe = OUTREACH_ORIGIN.replace(/\./g, '\\.');
if (!new RegExp(`<a\\s[^>]*href=["']${originRe}/["']`, 'i').test(index)) {
  fail(`index.html has no <a> link to ${OUTREACH_ORIGIN}/ (the footer link)`);
}

const headers = fs.readFileSync(path.join(dist, '_headers'), 'utf8');
if (!/^\/\*\s*\n\s+X-Robots-Tag:\s*noindex/m.test(headers)) fail('_headers has no "/*" X-Robots-Tag: noindex rule');

if (problems.length) {
  console.error(`FAIL: outreach build has ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`OK: dist/ = ${shipped.join(', ')}; ${rewrites} grantopsconsulting.com reference(s) rewritten to ${OUTREACH_DOMAIN}; noindex meta + header, canonical on ${OUTREACH_ORIGIN}/, 0 grantopsconsulting matches.`);
