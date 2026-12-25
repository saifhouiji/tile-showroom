# Showroom

A web page for the tile showroom. The customer scans a QR code on a sign, picks a room, and sees the shop's faience and floor tiles laid in it, in 360°, without an account. The owner adds a tile from one phone photo. The interface is in French.

It is separate from [Rackwell](https://github.com/saifhouiji/saifdinne/blob/main/docs/README.md), the shop's stock and sales app: its own repository, packages and database. Rackwell runs on the shop's PC and holds prices, debts and customers, so the public must not reach it. This site holds only what customers may see. A later link would send names, stock and prices one way, from Rackwell to here.

## Put it online

It runs on Cloudflare's free plan (Workers with a D1 database). The free limits, checked on 2026-12-24, are 100,000 server requests a day and 500 MB per database. Rooms and pages do not count as requests; the catalogue and tile photos do.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/saifhouiji/tile-showroom)

The button makes a copy of this repository in your GitHub, which the site is built from, creates the database and asks for `ADMIN_PASSWORD`, the owner's password (10 characters or more). This repository must be public for the button to work. It has not been tried yet.

From a PC instead: `npm install`, `npx wrangler login`, `npx wrangler secret put ADMIN_PASSWORD`, `npm run build`, `npm run deploy`.

Then, on the public address:

1. Open `#gerant`, sign in, and add the shop's name, its logo, the seller's WhatsApp number and the tiles.
2. For a model sold in several pieces, add its clair first, then use the **Foncé**, **Décor** and **Listel** buttons under it.
3. Open **Affiche et étiquettes** and print the A4 sign, and one QR label per tile. The codes contain the address of the page you print from, so print from the final public address.

Until the first tile is added, customers see invented example tiles.

## Try it on a PC

You need Node.js 22.18 or later. Copy `.dev.vars.example` to `.dev.vars` and write a password in it, then:

```
npm install
npm start
```

Open http://localhost:8787. Tests: `npm test`, then `npm run build` and `npm run test:e2e`.

`npm run dev` serves the page alone. Without a server the page still works in trial mode: tiles stay in that browser.

## How it works

- **Rooms.** `rooms/` builds the rooms in Blender: five kitchens, three bathrooms, two living rooms, a hall, a small garden and a balcony. Each is rendered once into 360° images: light, reflections, and a mask of the surfaces to tile. The phone draws one rectangle and computes the tiles in the shader (`src/viewer.ts`), at their real size, lit by the room and reflected in the mirror and in polished floors. This gives the look of a slow render at the speed of a photo. The limit is that the customer looks around from one spot and cannot walk.
- **Furniture colours.** Cupboards, washstands and worktops are rendered in neutral grey, with one more image that marks them. The shader gives them their colour, so any colour can be offered without a new render. The colours are in `src/design.ts` (`FRONTS`, `WORKTOPS`).
- **Models in several pieces.** A faience model can have a clair, a foncé, a décor and a listel (a thin border). Each is a tile of its own; `of` and `role` tie it to its clair, so the database did not change. `src/split.ts` turns a layout (how much foncé, lines of décor and listel, or a contour) into rows for a wall of any height, counts each piece, and writes the customer's own changes in the link. `src/compose.tsx` is the page for it, with the mesh where one tile or one row is changed. A changed tile repeats along the wall every 2, 3, 4 or 6 tiles.
- **Photos.** `src/photo.ts` finds the four corners, squares the tile, and reads the light from the white paper around it to remove shadows and yellow lamps. The owner can move the corners.
- **Links.** The whole design is in the address after `#`, so it is never sent to the server or stored.
- **Server.** `worker/index.ts`, one password, a signed 30-day cookie, 8 wrong tries per 15 minutes. Changing the password signs everyone out.

Rooms are rendered again only when their design changes: `pip install bpy pillow`, then `python rooms/render.py public/rooms <room>` (`--draft` gives a quick look at the light). `modern.py` holds the rooms, `furniture.py` and `kit.py` what they are made of. The list of models, their names and their starting tiles are in `src/design.ts`. After a change, `npm run build:essai` and `node scripts/miniatures.ts` redraw the small pictures on the buttons.

## Not done

- Not tested with real tile photos, a real phone or real customers.
- A customer's pattern repeats along the wall; a single tile in one place only is not possible yet.
- Sinks, toilets and taps are part of the rooms and cannot be exchanged yet.
- No link with Rackwell, no Arabic, no room with the customer's own dimensions.
