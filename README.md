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
names, players, notes and photos stay in the player's browser.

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
