# Putting the showroom online

It runs on Cloudflare's free plan. Nothing here needs a paid one. Checked against Cloudflare's documentation on 2026-12-26; not yet run on a real account.

## Why the first builds on Cloudflare failed

`wrangler.jsonc` had four faults. The first is reproduced from a clean copy of the repository; the others come from Wrangler's code and documentation, because the log of the build could not be read.

1. Nothing built the page, so `dist` did not exist. Installing the packages now builds it, and Wrangler builds it again before a deployment from a PC.
2. The build of a pull request (`wrangler preview`) stops when the file has no `previews` block. It has one now. A preview has no database and no key, so it shows the example tiles and cannot touch the shop's data.
3. The file named the Worker `showroom-carreaux`; in the dashboard it is `tile-showroom`.
4. The database had an invented id. Without an id, Wrangler finds the database by its name or creates it.

One thing is left, and only the owner of the Cloudflare account can do it: **the token that Cloudflare makes for its builds may not touch databases.** Either deploy from a PC, or add the permission once.

## First time

Choose one way.

**From a PC** (simplest): `npm install`, `npx wrangler login`, `npm run deploy:first`. It creates the database. Every later time: `npm run deploy`, which changes the tables before the code goes online and stops if they cannot be changed.

**From GitHub, at each merge into `main`:**

1. Cloudflare, **My Profile**, **API Tokens**: open the token used by the build and add **Account, D1, Edit**.
2. Worker **tile-showroom**, **Settings**, **Build**: set the deploy command to `npm run deploy` (`npm run deploy:first` if the database does not exist yet). The default, `npx wrangler deploy`, does not create the tables.

Then, whichever the way:

3. Give the key. In HouijiStore: **Showroom**, **Réglages du showroom**, copy it. Then run `npx wrangler secret put RACKWELL_KEY`, or in the dashboard **Settings**, **Variables and Secrets**, type **Secret**.
4. In HouijiStore, write the site's address on the same page. It checks the address and the key, then sends the tiles.

## Before each deployment

- [ ] The checks of the pull request are green.
- [ ] Changes to `migrations/` only add. The tables change a moment before the new code goes online, so the old code must still work with them, also after going back.
- [ ] If the exchange with HouijiStore changed (`docs/rackwell.md`), this site goes online first and HouijiStore after.

## Just after

- [ ] The address opens and shows a room in less than 5 seconds on a phone, on mobile data.
- [ ] Scan a sign: the shop's name and its own tiles are there, not "Carreaux d’exemple".
- [ ] HouijiStore, **Showroom**: "À jour".
- [ ] **Voir mon choix**, then WhatsApp: the link opens the same room on another phone.

- [ ] If administrators use it: `/stock/` opens on a joined phone and says « Reçu à l’instant » or a few minutes. On any other phone it shows no article.

## Going back

Go back when the page stays empty, when the shop's tiles are missing, or when HouijiStore cannot send. `npx wrangler rollback`, or **Deployments** in the dashboard, puts the previous version online in seconds. The database is not touched. If it is damaged, nothing is lost: it only holds a copy, and **Envoyer maintenant** in HouijiStore fills it again. Customers' projects, when the shop takes them, are the only thing that lives here alone; D1 can go back in time (`npx wrangler d1 time-travel restore tile-showroom --timestamp=…`).

If the key may have leaked, **Changer la clé** in HouijiStore makes a new one. Then repeat step 3.

## Its address

Print signs only from the final address: a printed sign cannot be changed. The Worker's address (`….workers.dev`) is fine for trying.
