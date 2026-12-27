# People. Data. AI

A small site for sharing HR-focused Claude skills and a bit of other stuff.
Plain HTML/CSS/JS, no build step, deployed to Vercel.

## Structure

```
index.html          Home page
skills.html          Claude Skills page (renders data/skills.js)
favorites.html        Other stuff page (renders data/favorites.js)
css/style.css         All styling (light/dark, incl. manual toggle)
js/main.js            Renders cards, theme toggle, contact form handling
data/skills.js         <-- edit this to add/remove Claude skills
data/favorites.js       <-- edit this to add/remove items on "Other stuff"
downloads/              .skill package files linked from skill cards

whodunnit.html          Whodunnit page: the Mystery Room games
js/whodunnit.js          Game engine
css/whodunnit.css        Game styling (always dark, separate from style.css)
data/whodunnit.js        The eight cases, base64-encoded JSON
api/whodunnit.py         Play log: a Vercel function backed by Redis
api/logbook.py           Shared logbook
api/table.py             The Night Train: who has joined, and each phone's clues
scripts/whodunnit_stats.py  Prints the play stats, run locally
scripts/whodunnit_local.py  Runs the site locally with a test play log
```

## Adding a new skill

Open `data/skills.js` and copy the existing object in the `SKILLS` array,
then edit the fields:

- `id` — unique, lowercase, hyphenated
- `title`, `description` — shown on the card (description supports `\n\n`
  for paragraph breaks)
- `content` — the exact skill file text, shown in the expandable preview.
  Use a backtick template string for multi-line content.
- `downloadUrl` — path under `downloads/` to the `.skill` package.

## Adding an item to "Other stuff"

Same idea in `data/favorites.js` — copy an object in the `FAVORITES` array
and edit `title`, `category`, `note`, and optionally `url`.

## Whodunnit play log

Each game sends an anonymous snapshot to `/api/whodunnit` when it starts, on
every hint and solved lock, when it ends, and once a minute in between. A game
that goes quiet for 10 minutes without ending counts as "left partway". Team
names, players and notes are not part of the play log.

The log can't be read from the website. To set it up:

1. In Vercel: Storage → Create Database → **Upstash for Redis**, connected to
   this project (Production only, so previews don't add test games). Redeploy.
   Until then the games still work; nothing is recorded.
2. Save the database's `KV_REST_API_URL` and `KV_REST_API_READ_ONLY_TOKEN` lines
   in a file called `.env.local` in this folder. Git ignores it. Never commit it.

Then, from this folder:

```bash
python3 scripts/whodunnit_stats.py
```

Options: `--days 7`, `--case rangmahal`, `--csv games.csv`.

The logbook is separate and public: `api/logbook.py` stores the team and player
names that people choose to sign, and shows them to every visitor. Only the
browser that signed an entry can delete it from the page. To remove any other,
delete its field from `whodunnit:logbook` in Upstash's data browser.

The Night Train, the Closed File and the Mother Dough live in
`data/whodunnit-more.js`. The Night Train's private clues live only in
`api/table.py`. Players scan a QR code on the big screen (drawn by `js/qr.js`),
and that function gives each phone its own clues, one lock at a time. If a player
leaves, the big screen can pass their clues to the others. A table deletes itself
after a day.

To try the games and the log without touching the live site, run
`python3 scripts/whodunnit_local.py`, play at http://localhost:8791/whodunnit,
and read the test games with `python3 scripts/whodunnit_stats.py --local`.

## Getting in touch

The home page ends with a LinkedIn button rather than a contact form.

An email form lived here previously, routed through FormSubmit's "invisible
email" alias so the address stayed out of the page source. It worked
server-side but proved unreliable in real browsers — `formsubmit.co` sits on
some tracker blocklists, so ad blockers and privacy extensions silently broke
it for exactly the visitors most likely to be reading. A LinkedIn link has no
third-party dependency that can fail, and nothing to keep activated.

If a form is ever wanted again, note that a Vercel serverless proxy is *not*
a workaround: FormSubmit sits behind Cloudflare, which blocks requests from
Vercel's serverless IPs.

## Pakka Investor (investing course)

`invest.html` is a game-based investing course for people over 50. It is
plain HTML, CSS and JavaScript with no build step. It is served at `/invest`, is
**not linked from any page of the site**, and asks search engines not to list it
(a `robots` tag in the page and an `X-Robots-Tag` header in `vercel.json`). Remove
both when it is ready for the public.

- `data/investor/course-1.js` to `course-4.js`: the 12 levels. Edit text here.
- `data/investor/words.js`: the glossary and the sources page.
- `data/investor/gu-1.js`: Level 1 in Gujarati, in the same order as the English.
  Change a number or an answer in both files. `gu-ui.js` has the Gujarati menus,
  buttons and game messages. Levels 2 to 12 are in English only for now.
- `js/investor/`: `games.js`, `sims.js` and `markets.js` hold the game engines,
  `app.js` the pages and practice sets, `core.js` the shared helpers.
- `data/investor/market.js` and `candles.js`: generated price, fund and company
  data. Do not edit by hand.

Progress is kept in the visitor's own browser (`localStorage`, `pakka-v1`).
Learners can also save it with their name and email and resume on any device:

- `js/investor/save.js` has the screens and the syncing, `api/investor.py` the
  service. It uses the same Upstash database as the Whodunnit play log, so it
  needs no extra setup in Vercel.
- The name and email are turned into a code and never stored, so you cannot look
  up who is learning. Progress is dropped after two years without a visit.
- There is no password: anyone who knows both can open that progress. Keep
  anything personal out of it. The learner's Money Plan is never sent.

To try it without touching the live site, run `python3 scripts/investor_local.py`
and open http://localhost:8799. Add `--wifi` to open it on phones on the same
Wi-Fi. Only the course files are served.

To refresh the data, change the cut-off date in `scripts/investor_data.py` and
run `python3 scripts/investor_data.py`. SEBI requires educators to use prices
at least 30 days old, and the script checks this. Some lessons quote figures
from the data (2013 to August 2026 results, company results to FY26), so re-read
those after a refresh. Tax rates are for tax year 2026-27 and small savings
rates for October to December 2026: review both each April.

## Dark / light mode

Follows system preference by default. The toggle in the nav overrides it and
remembers the choice in `localStorage` per browser.

## Previewing locally

No install needed for the static pages:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Deploying

The repo at `github.com/djdutia/cool-stuff` is connected to the Vercel project
`hr-ai-skills-hub`, so **every push to `main` deploys automatically**. There is
no build step — Vercel serves the pages as static files, plus the one Python
function in `api/`.

To add a skill: drop the `.skill` package in `downloads/`, add its entry to
`data/skills.js`, commit, and push. That's the whole release process.

Commits are authored as `djdutia@users.noreply.github.com` (set in the repo's
local git config) so the real address stays out of this public repo.
