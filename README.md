# vnktsh.com — personal portfolio

A static, no-build-step portfolio site (plain HTML/CSS/JS). Pages: Home, Apps, Use now, Web, Visuals, About, Contact.

## The theme — hospitality

Everything on this site is downstream of one idea, set out verbatim in the
manifesto block on `index.html`:

> We have turned creation into transaction. Every tool comes with a
> subscription; every craft comes with a meter. But the best things in life are
> born from a different impulse: hospitality. […] I build these apps open and
> free because the joy of creation lies in the reaction of the guest, not the
> size of the tip.

Practically, that means:

- **The visual language is a warm, sunlit kitchen table** — unbleached paper
  (`--paper`), linen bands (`--linen`), terracotta and amber accents, a fine
  paper grain (`--grain`) over flat colour, and Fraunces (a soft serif) for
  display type instead of a tech-y geometric sans.
- **After dark it's the same table by moonlight.** The Moonlight switch in the
  menu bar swaps every token for its night-time counterpart (paper → night sky,
  terracotta → moon blue, amber → the pale gold of a low moon). It follows the visitor's device until they pick,
  then remembers their choice. The Breeze switch sits beside it.
- **The price is stated, not buried.** Every app card carries a `.price-line`
  ("Free · No ads · Nothing collected"), and the home page has `.receipt` — a
  bill where every line reads `0.00`, stamped *Paid in full*.
- **Recurring marks**: the steam `.ornament` (three curls rising off something
  warm) divides major sections; `.footer-creed` closes every page with
  "Made to be shared, not sold."
- **Background motifs** sit at the very bottom of the stack, at 5-8% opacity.
  They are line art drawn for this site (nothing traced), carried as SVG data
  URIs in `:root` so they cost no extra requests. The important one is
  `--motif-kolam`: a *pulli kolam*, the looped lattice drawn in rice flour
  across the threshold of a Tamil home to welcome whoever arrives — the
  hospitality idea as a drawing, so it sits behind every hero. The others are
  texture: `--motif-vines` tiles across the whole site as the bottom layer,
  and `--motif-frond` / `--motif-utensils` / `--motif-code` are opted into per
  section with `.has-frond`, `.has-utensils`, `.has-code`. To regenerate or
  retune them, the generator is `tools/gen_motifs.py`. Keep them faint: past
  ~8% they start competing with the words.
- **Claims stay true.** The apps are free, ad-free, and collect nothing — say
  that freely. The source is *not* public, so never write "open source" or link
  a code repo from a page. "Open" here means openly given, not open-source.
- **`about.html#sous-chef`** is the honest note about AI's role in the build:
  it preps the kitchen, the recipe and the taste are Venkatesh's.

Re-theming is a token edit: every colour, font, radius and shadow lives in
`:root` at the top of `css/style.css`, and the palette there is contrast-checked
(body text and links clear 4.5:1 against `--paper`; the display gradient clears
3:1 on the large headings that use it). If you change a token, keep that true.

There are two sets of tokens: daylight in `:root`, and moonlight in the
`:root[data-theme="moon"]` block right below it. Change a colour in one, check
it in the other. For a see-through tint, write `rgb(var(--amber-rgb) / 0.2)`
rather than a literal `rgba()`, or it won't change with the theme. A new page
needs `js/theme.js` in its `<head>`, ahead of the stylesheet, and the `.nav-tools` buttons in
its header; `apps/_template` has both.

## Versions — snapshotting and rolling back

Every release of the site is a git tag plus an entry in `VERSIONS.md`, driven
by `./version.sh`. Any past state can be brought back exactly.

```bash
./version.sh current                  # what's released, what's pending
./version.sh list                     # every version, newest first
./version.sh release minor "note"     # cut a version and push it
./version.sh preview v1.0.0           # run an old version locally first
./version.sh diff v1.0.0              # what's changed since then
./version.sh restore v1.0.0           # put that version back on the site
```

`release` takes `major`, `minor` or `patch`:

- **patch** — copy fix, colour tweak, a bug
- **minor** — a new section, a new app page, a visual change people will notice
- **major** — the site's argument or structure changes

**Restoring is safe and reversible.** `restore` doesn't rewrite history — it
lays the old files down as a *new* commit on top of the current one. So if
you're on v4.2.0 and restore v1.0.0, v4.2.0 is still tagged and
`./version.sh restore v4.2.0` puts it straight back. Nothing is ever lost, and
the deployed site just follows `main` as usual.

Three things deliberately do **not** roll back with a restore: `version.sh`,
`VERSIONS.md` and `tools/`. Otherwise restoring an old version would also
restore an old copy of this tooling — and you could land on a version that
predates a fix and be unable to restore forward again. The site rolls back;
the machinery that rolls it back stays current.

The deployed site carries `version.json` at its root, so
<https://vnktsh.com/version.json> tells you what's actually live.

## Structure

```
vnktsh-portfolio/
├── index.html      Home
├── apps.html        Apps / projects showcase
├── use/index.html    "Use now": opens the browser apps in one click
├── visuals/index.html  vnktsh_visuals: the reels and the AI orchestrator that makes them
├── pdf/, marginalia/   Short addresses that forward to those apps
├── premarket/          Unlisted: the pre-market brief (generated; see "Unlisted: premarket/")
├── _config.yml          Lets Jekyll serve premarket/'s _next/ files (same section)
├── about.html        About me
├── contact.html       Contact form + socials
├── 404.html            Not-found page
├── css/style.css        All styling (edit colors in :root at the top)
├── css/docs.css          Policies and "How it's made" pages only
├── privacy/index.html     The website's own privacy policy
├── js/main.js             Mobile nav, menu bar switches, scroll reveal, contact form
├── js/theme.js            Picks sunlight or moonlight before the first paint
├── js/chat.js, css/chat.css  The on-device "Ask" guide (see The table guide)
├── assets/favicon.svg       Site icon
└── apps/                     One folder per app, its own detail page(s)
    ├── _template/               Copy this to scaffold a new app page
    │   └── index.html
    ├── money-book/              MoneyBook's detail page (what it does, features)
    │   ├── index.html
    │   ├── privacy/index.html     every app has one
    │   └── how-its-made/index.html  and one of these (Beam's is web/beam/)
    ├── marginalia/              Marginalia's detail page, privacy policy, and
    │   ├── index.html             the web app itself under app/ (a Flutter web
    │   ├── privacy/index.html     build copied in from ../marginalia — see
    │   └── app/                   "Marginalia (apps/marginalia/)" below)
    └── beam/                    Beam: browser-to-browser file sending (the app itself)
        ├── index.html             page + the app's views
        ├── beam.js                pairing, WebRTC, transfers, progress
        ├── lib.js / qr.js         pure helpers / QR encoder (no third-party code)
        ├── opfs-worker.js         writes incoming files to browser storage
        └── beam.css
```

## Beam (apps/beam/)

Beam is the one page here that's an app rather than a description of one:
two people open it on devices on the same Wi-Fi, one makes a code, the other
joins, and files of any size go straight between the browsers over WebRTC.

It needs one small server, a matchmaker that pairs the two browsers and then
steps aside. That lives in its own project, `../beam-signal/` (a Cloudflare
Worker), along with its deploy steps, security notes and tests. Until it's
deployed and its address is set in the `beam-signal` meta tag in
`apps/beam/index.html`, the page shows "Almost ready", so it's safe to ship
before then. Not linked from `apps.html` or `sitemap.xml` yet: add the card
and the URL once it's been tried on real phones.

## Marginalia (apps/marginalia/)

Same shape as MoneyBook: a features page with platform cards, and the
Android `.apk`, macOS `.dmg` and Windows `Setup.exe` in `downloads/`. The
difference is the web version, which lives on this site rather than its own
host: `apps/marginalia/app/` is the output of `flutter build web` from the
`../marginalia` project (its README → Releasing has the exact command, with
`--base-href /apps/marginalia/app/`). Replace the whole folder on each
release; don't edit files in it by hand. Its `index.html` carries a
Content-Security-Policy `<meta>` that keeps the app from contacting any
other host — GitHub Pages can't send that as a header, so it has to be in
the page.

## NetSpeed (apps/netspeed/)

Live network speed in the Android status bar and the Mac menu bar, plus a home
screen widget, battery use and a when-will-it-run-out estimate on Android. Same shape as MoneyBook: a features
page, a privacy policy, and the `.apk` and `.dmg` in `downloads/`, built from the
`../netspeed` project (see its README). The two are numbered separately (Android
1.2.1, Mac 1.0.0). No iPhone version is possible, and there's no Windows one yet.

The battery comparison on the page (`#battery`) was measured on an Android
emulator and says so. Replace it with a real phone's figure when there is one:
the app's own 4-minute check gives it.

## PDF Editor Lite (apps/pdf-editor/)

Same shape as Marginalia: a features page, a privacy policy, the `.apk`, `.dmg`
and `Setup.exe` in `downloads/`, and the web version on this site at
`apps/pdf-editor/app/`. That folder is `dist/web` from the `../pdf-editor-lite`
project (see its README → Releasing). Replace the whole folder on each release;
don't edit files in it by hand. Its `index.html` carries a
Content-Security-Policy `<meta>` that keeps it from contacting any other host.

## Privacy policies and "How it's made" pages

The website's own policy is `privacy/index.html`; each app has its own. They
share `css/docs.css`. Every statement in them was checked against the app's
code, the published download or the live site, so keep it that way:

- Before releasing an app version, check both of its pages against what
  changed: what's stored and where, Android permissions
  (`aapt2 dump permissions <apk>`), backups, what's inside exported files,
  how to delete everything, limits and test counts.
- When a policy changes, update the date at the top and add a line under
  "Changes to this policy" saying what changed.
- The website policy describes what Cloudflare adds to the pages (visit
  statistics, and a bot check with two cookies). If either is switched off in
  the Cloudflare dashboard, or anything else is added, update it and the
  "From the market" card in `web/this-site/`.

## The table guide (js/chat.js, css/chat.css)

The "Ask" button at the bottom right of every page opens a small question-and-
answer guide. It is deliberately **not** an AI chatbot: it has no server and no
API key, nothing a visitor types leaves their browser, and nothing is stored.
That's what keeps it inside "nothing collected" and the website privacy policy
(section 06). Don't add a model, an analytics call or any storage to it without
rewriting that policy first.

- Answers are written by hand in `TOPICS` at the top of `chat.js`, each with
  keywords (`k`), paragraphs (`a`) and follow-up buttons (`f`). Links are
  `[label](path)`, relative to the site root, so one answer works on every page.
- **It goes stale like any copy.** When an app's platforms, features or status
  change (Beam going live, a new app, a price claim), update the matching
  entries, the same as the privacy and "How it's made" pages.
- Each page loads it with one `<script src=".../js/chat.js?v=1">` after
  `main.js`; the script loads `css/chat.css` itself. New pages get the tag
  (see `apps/_template`). It is left off `apps/beam/index.html` on purpose, whose
  Content-Security-Policy keeps the page from loading anything extra, and off the
  browser apps under `*/app/`. Bump `?v=` on both when you change them.
- Quick check of the matching, without a browser: load `chat.js` in Node with a
  stubbed `window`/`document` and call `answerFor("how much does it cost")`.

## Use now (use/) and the short addresses

`vnktsh.com/use` is a launcher: one tile per app that runs in the browser, and
each tile opens the app itself rather than the page about it. `vnktsh.com/pdf`
and `vnktsh.com/marginalia` are one-file folders that forward to
`apps/pdf-editor/app/` and `apps/marginalia/app/`. They forward rather than hold
a copy, so there's one app to update. Don't move the apps to another domain or
subdomain: browsers keep saved data per domain, so people would lose theirs.

For a new browser app, add a tile to `use/index.html`, an "Open in browser"
button to its card on `apps.html`, and, if it earns a short address, a copy of
`pdf/index.html` with the name and target changed. Keep its
Content-Security-Policy line: the site's privacy policy says Cloudflare's scripts
don't run on the short addresses.

## Visuals (visuals/)

`vnktsh.com/visuals/` shows the work made for the vnktsh_visuals Instagram and YouTube channel, and how the AI
orchestrator makes it. The orchestrator itself lives in `~/Documents/Content_Creation/.claude/` (the `make-content` skill
and four agents), not in this repository.

- **Keep it true.** The "How a reel gets made" steps describe that skill and its `house-rules.md`. If the agents, the
  approval step or the checks change, change the page and the `visuals` entry in `js/chat.js`.
- **Keep both platforms.** The reel grid carries Instagram and YouTube content; link each reel where it is public.
- **To add a reel**, copy a `.reel` figure. Posters are 540 x 960 WebP and previews are 480 px wide MP4s without sound,
  both in `assets/visuals/`. Link a reel to its post only once it is public.
- **No embeds.** YouTube and Instagram players would load from other companies, which the privacy policy (section 08)
  says doesn't happen. Host the preview here and link out.

## Unlisted: premarket/

`vnktsh.com/premarket/` is a published copy of the India Pre-Market Probability Brief dashboard (the
`india-premarket-brief` project next to this folder). It is deliberately unlisted: nothing on the site links
to it, it isn't in `sitemap.xml` or the Ask guide's TOPICS, and its pages carry `noindex, nofollow`. Keep it that
way, and don't add it to `robots.txt` either: a Disallow line would point straight at it. Unlisted isn't private:
anyone with the link can open it, and this repository is public.

The folder is generated, so don't edit it by hand. It refreshes itself every trading morning: the brief's
scheduler republishes it right after the 09:09 IST report (a second try at 09:25), then commits and pushes
`premarket/` and nothing else, as "Refresh the pre-market brief for <date>". GitHub Pages has it live a minute
or two later. Those commits aren't releases; `./version.sh current` counts them apart.

The refresh commits and pushes nothing while `main` has commits of yours that aren't on GitHub yet (pushing would
publish them too), while another branch is checked out, or in the middle of a merge or rebase. It tries again at
the next run. Uncommitted changes elsewhere in the site are left as they are, staged or not, and newer commits on
GitHub are pulled in first when that can be done cleanly. `./version.sh restore` rolls `premarket/` back along
with everything else; the next morning's refresh brings it up to date again.

To refresh it by hand (the same steps, any day):

```bash
cd ../india-premarket-brief/backend
.venv/bin/python -m app.cli refresh-site      # --no-push: commit here, push later
```

To stop the automatic refresh, set `publish: enabled: false` in `india-premarket-brief/config/settings.yaml`.

`_config.yml` exists only for this folder. GitHub Pages builds the site with Jekyll, which skips any name starting
with "_", and the dashboard's scripts live in `_next/`. `publish-site` refuses to publish if a build has a "_" name
that `_config.yml` doesn't let through.

## Adding a new app

Every app gets four things:

1. **A card** on `apps.html` (and, if it's the currently-featured app, on
   `index.html` too) — duplicate the `<article class="app-card">` block.
2. **Its own detail page** at `apps/<app-slug>/index.html`, linked from that
   card's `app-links` row (see how MoneyBook's card links to
   `apps/money-book/index.html`). This is where "what it does / features"
   content lives — it's a full page, not just a card blurb, so there's room
   to actually explain the app.
3. **A privacy policy** at `apps/<app-slug>/privacy/index.html`.
4. **A "How it's made" page** at `apps/<app-slug>/how-its-made/index.html`
   (Beam's is `web/beam/`). Copy the nearest existing one for both.

To scaffold a new one:

```bash
cp -r apps/_template apps/<app-slug>
```

Then open `apps/<app-slug>/index.html` and fill in every block marked
`EDIT:` (title, pitch, feature cards, status). It already uses the same
nav/footer/hero/card/CTA styling as the rest of the site — no new CSS
needed unless the app genuinely needs a new layout.

For search engines and link previews, also:

- add the page's `<url>` to `sitemap.xml`;
- fill in the canonical/Open Graph tags and the `SoftwareApplication`
  JSON-LD in the page `<head>` (MoneyBook's page is the worked example);
- optionally add a share card for it in `tools/og/card.html` and run
  `tools/og/render.sh` to produce `assets/images/og/og-<app>.jpg`.

When an app's version changes, update `softwareVersion` and `downloadUrl` in
its JSON-LD along with the visible download links.

No build tools, no framework, no dependencies — just open `index.html` in a browser,
or run a tiny local server so relative paths behave exactly like they will in
production:

```bash
cd vnktsh-portfolio
python3 -m http.server 8000
# then open http://localhost:8000
```

## What to edit before going live

Search each file for `EDIT:` comments — every placeholder is flagged. In short:

1. **`apps.html` + `index.html`** — MoneyBook's pitch and store links go live
   once Play approves the developer account. Duplicate the
   `<article class="app-card">` block to add more apps, and keep the
   `.price-line` on each one.
2. **`about.html`** — bio, the "why I give it all away" cards, the sous-chef
   section, and skills.
3. **`contact.html`** — email, LinkedIn, and Instagram and YouTube for vnktsh_visuals and vnktsh_tamil. The
   GitHub link was deliberately removed so the code repos aren't discoverable
   from the public site. Don't re-add it. The support email is also kept off
   the page (out of reach of scrapers/spam) — the contact form is the intended
   way in; see below.
4. **Contact form** — POSTs straight to [Web3Forms](https://web3forms.com),
   which relays submissions server-side to whatever inbox the access key
   below is registered to in your Web3Forms dashboard — that mapping lives
   in your Web3Forms account, not this repo, so change it there if the
   destination ever needs to move. No mailto: involved, so it works for any
   visitor regardless of whether they have a local email client configured.
   The access key lives in a hidden
   `access_key` input in the `<form id="contact-form">` in `contact.html`
   (Web3Forms access keys are meant to be public/client-side, so this is
   safe to commit). To rotate the key or point it at a different inbox,
   generate a new one at web3forms.com and swap the `value`. A hidden
   `botcheck` checkbox (`.hidden-field` in `css/style.css`) is Web3Forms'
   honeypot spam trap — leave it in the form.
5. **Favicon/logo** — `assets/favicon.svg` is a simple gradient "v" monogram.
   Replace it with your own mark if you have one.
6. **If MoneyBook collects personal data**, most app stores require a privacy
   policy link somewhere reachable from your site — worth adding a
   `privacy.html` page and linking it from the footer before submitting/updating
   store listings.

## Deploying with vnktsh.com (Hostinger domain, hosted elsewhere)

You said you'll host on a platform like Vercel/Netlify/GitHub Pages and point
Hostinger's DNS at it — that's the easiest path for a static site (auto SSL,
git-based deploys, generous free tier). Two good options:

### Option A — Vercel (recommended, simplest)

1. Push this folder to a GitHub repo (see git steps below).
2. Go to [vercel.com](https://vercel.com) → New Project → import that repo.
   Framework preset: "Other" (no build command needed).
3. Once deployed, go to Project → Settings → Domains → add `vnktsh.com` and
   `www.vnktsh.com`.
4. Vercel will show you the DNS records to add. In **Hostinger → hPanel → DNS
   Zone Editor** for vnktsh.com, add:
   - `A` record, host `@`, value → the IP Vercel gives you (usually `76.76.21.21`)
   - `CNAME` record, host `www`, value → `cname.vercel-dns.com`
5. Wait for DNS to propagate (usually minutes, can be up to a day). Vercel
   auto-issues an SSL certificate once it verifies the domain.

### Option B — GitHub Pages

1. Push this folder to a GitHub repo, e.g. `vnktsh-portfolio`.
2. Repo → Settings → Pages → Source: deploy from the `main` branch, root folder.
3. Add a file named `CNAME` (no extension) at the repo root containing just:
   ```
   vnktsh.com
   ```
4. In **Hostinger → hPanel → DNS Zone Editor**, add:
   - Four `A` records, host `@`, values → GitHub Pages' IPs:
     `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` record, host `www`, value → `your-username.github.io`
5. Back in repo Settings → Pages, enter `vnktsh.com` as the custom domain and
   enable "Enforce HTTPS" once it's available (can take a bit after DNS propagates).

### Pushing this folder to GitHub (either option needs this first)

```bash
cd "vnktsh-portfolio"
git init
git add -A
git commit -m "Initial portfolio site"
gh repo create vnktsh-portfolio --public --source=. --remote=origin --push
# (or create the repo on github.com and `git remote add origin <url>` + `git push -u origin main`)
```

### Alternative — Hostinger's own hosting

If you'd rather keep everything on Hostinger's shared hosting instead: hPanel →
File Manager → `public_html/` → upload every file in this folder (keeping the
`css/`, `js/`, `assets/` subfolders intact), or connect via FTP with the
credentials from hPanel → Files → FTP Accounts. No DNS changes needed since the
domain already points at Hostinger. SSL: hPanel → SSL → enable the free
Let's Encrypt certificate.

## Notes / limitations

- This is a fully static site — no server, no database. The contact form relies
  on Formspree (or swap in any similar service: Web3Forms, Getform, etc.).
- No analytics wired up. If you want visit stats, the easiest static-friendly
  options are Vercel Analytics (if you deploy there), Plausible, or Google
  Analytics (paste their snippet before `</head>` on each page).
- Images: there are no real screenshots yet — app cards use CSS gradient +
  emoji placeholders on purpose so it never looks broken. Swap in real
  screenshots by adding an `<img>` inside `.app-card-media`.
