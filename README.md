# GSASG Registry

Registry software for the **Global Spinal Arthroplasty Study Group**, coordinated by the Institute of Neuro Innovation (INI). It records motion-preserving spine surgery (cervical and lumbar disc replacement, facet replacement, dynamic stabilization and hybrid constructs) and follows patients for ten years.

> **Demo data only.** The hosted site runs on Supabase's free plan, which is not covered by a HIPAA Business Associate Agreement. Do not enter real patient information until the backend moves to a plan with a signed BAA.

## Quick start

```sh
npm install        # once
npm start          # builds, then open dist/app.html in a browser (demo, synthetic data)
npm test           # builds, then runs every test (about a minute)
```

No framework and no server are needed to work on it: edit a file in `src/`, run `node build.mjs`, reload `dist/app.html`.

## How it is built

| Piece | What it is |
|---|---|
| `src/index.html` | The page shell: head, navigation markup and two markers where the styles and scripts go |
| `src/css/*.css` | Styles, one file per area, joined in name order |
| `src/js/*.js` | The application, one file per area, joined in name order into one script |
| `build.mjs` | Joins the pieces. Writes `dist/app.html` (demo) and `index.html` (what GitHub Pages serves: the live version when `config.json` is filled in) |
| `config.json` | The Supabase project URL and publishable key. Both are public by design |
| `vendor/supabase.bundle.js` | The Supabase client library (v2), bundled |
| `supabase/schema.sql` | Database tables, access rules and audit trail. Paste into Supabase → SQL Editor and run |
| `supabase/migration-*.sql` | Changes for a database created from an earlier `schema.sql`; run each once, in date order |
| `test/` | Tests: jsdom tests per feature, database access rules on a real Postgres (PGlite), and an end-to-end browser run |

`index.html`, `demo.html` and `dist/` are generated: edit `src/` instead. On GitHub Pages, `index.html` is the live registry (sign-in) and `demo.html` the clickable demo with synthetic data.

### One shared scope

All files in `src/js/` end up in one `<script>` tag, so they share one global scope, in name order. A file can use anything defined in a file with a lower number. Functions are hoisted, so screens may call each other freely; top-level `const` values must be defined before they are used at load time. To add a file, give it a number that puts it after what it needs.

### Where things are

| Files | What they hold |
|---|---|
| `01-utils` | `$`, `el()` (builds DOM elements), formatting, seeded random numbers |
| `02-vocabulary` | Picklists: devices and makers, adverse events, drugs, demographics, data-quality rules |
| `03-construct-classifier` | Turns the levels treated into a construct (1-level ADR, hybrid, …), the registry's unit of analysis |
| `04-synthetic-registry` | The 112 demo patients, generated from a fixed seed |
| `05-accounts-and-site-scope` | Demo accounts; INI sees every site, site accounts see their own |
| `06-derived-metrics` | Follow-up status, due questionnaires |
| `07-charts`, `08-helpers`, `09-profile-field-helpers` | SVG charts and shared UI pieces (`card`, `tableEl`, …) |
| `10-radiographic-geometry-engine` | The schematic lateral film drawn from a patient's data |
| `11`–`20` | Overview dashboard, patients list, patient record (hub, timeline, edit forms), enrollment, radiographic and follow-up screens |
| `21`–`35` | Cohort, data quality, sites, reports; and the demo extras (pitch page, risk calculator, study planner, benchmarks) |
| `36-live-backend`, `37-sign-in` | Supabase: sign-in, loading and saving, users and access |
| `38`–`42` | **Add patient**: the note reader (`39`), file reading with OCR and PDF (`40`), the screen (`41`) and hand-off to enrollment (`42`) |
| `43-udi`, `44-after-surgery` | Implant barcode parsing (GS1, HIBCC) and the surgeon's 30-second confirm |
| `45-bulk-import` | CSV import from DrChrono or any EHR |
| `46-questionnaires-by-text` | Patient check-ins by text and email, and the patient's phone page |
| `47-film-viewer` | DICOM viewer with angle, Cobb and distance tools |
| `48-sponsor-reports`, `49-my-outcomes` | Sponsor reports (own devices only, small cells hidden) and each surgeon's results against the registry |
| `50-router-and-startup` | `SCREENS` (every screen), `NAV_SECTIONS` (the menu per role), `go()` and startup |

### Adding a screen

1. Write a `renderSomething()` function that returns a DOM element, in a new file such as `src/js/49b-something.js` (or the file it belongs with). Build elements with `el('div', {class:'…'}, children…)`.
2. Register it in `SCREENS` in `50-router-and-startup.js`: title, subtitle, icon, menu label, and `iniOnly: true` if only INI should see it.
3. Add its key to the right group in `NAV_SECTIONS`.
4. Add a test in `test/`, add it to the `test` script in `package.json`, and run `npm test`.

### What the browser keeps

In the demo, a few things live in the browser's `localStorage`: the Add patient queue (`gsasg_intake_queue_v1`), questionnaire outreach (`gsasg_outreach_v1`), the enrollment draft, the theme and the demo-extras switch. Before real use, the queue and outreach must move into the database with the same site rules as cases.

## Access model

Enforced by the database (row-level security), so it holds whatever the browser does:

- **INI administrators** read and write every site, approve accounts and invite people.
- **Site users** read and write only their own site's patients.
- **New sign-ups** wait with no access until INI approves them, unless their email was invited. The first account ever created becomes the first INI administrator.
- **The audit log** is written by the database on every change and cannot be edited or deleted by anyone.

## What the demo simulates

| Feature | In the demo | For real use |
|---|---|---|
| Reading notes | Rule-based reader in the browser; note text stays on the device | An AI model under a BAA, with the same human check |
| Texting patients | Sending is simulated | An SMS/email service under a BAA, with consent and opt-out |
| Films | Drawn from the patient's data, or opened from a file | Pulled from each site's PACS |
| Device lookup | A small built-in catalogue | FDA AccessGUDID |

## Tests

```sh
npm test                                            # every feature test
npm run test:db                                     # database access rules, on a real Postgres (PGlite)
node build.mjs --mock && python3 test/live_e2e.py   # sign-in, saving and site scoping, end to end (needs Playwright)
```

## Updating the site

```sh
npm test
git add -A && git commit -m "..." && git push
```

GitHub Pages republishes within a minute or two of each push.

## Before real patients

1. Move Supabase to a plan with a signed BAA.
2. Move the Add patient queue and questionnaire outreach from the browser into the database.
3. Turn email confirmation back on, with a proper email provider.
4. Remove the demo patients (Users & access → Demo patients).
5. Obtain IRB approval for the protocol and consent forms.
