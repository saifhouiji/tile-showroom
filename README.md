# Showroom

A web page for the tile showroom. The customer scans a QR code on a sign, picks a room, and sees the shop's faience and floor tiles laid in it, in 360°, without an account. When the choice is made, the page shows a code that the seller scans. The interface is in French.

There is no administration here. The owner manages everything in [HouijiStore](https://github.com/saifhouiji/saifdinne/blob/main/docs/README.md), the shop's stock and sales app: tiles, photos, prices, signs and customer projects. HouijiStore runs on the shop's PC and holds debts, costs and customers, so the public must not reach it. This site holds what customers may see and, on a private page, a copy of the stock for the shop's administrators. It keeps working while that PC is off. [How the two exchange data](docs/rackwell.md).

## Put it online

It runs on Cloudflare's free plan (Workers with a D1 database). The free limits, checked on 2026-12-24, are 100,000 server requests a day and 500 MB per database. Rooms and pages do not count as requests; the catalogue and tile photos do.

**[Step by step, with the checks before and after, and how to go back](docs/deploy.md).** In short, from a PC: `npm install`, `npx wrangler login`, `npm run deploy:first` (later: `npm run deploy`), then `npx wrangler secret put RACKWELL_KEY` with the key shown in HouijiStore: **Showroom**, **Réglages du showroom**.

Then give the public address to HouijiStore, on the same page. It sends the tiles and prints the A4 sign and the tile labels. Until then, visitors see invented example tiles.

## Try it on a PC

You need Node.js 22.18 or later. Copy `.dev.vars.example` to `.dev.vars` and write the key shown by HouijiStore in it, then:

```
npm install
npm start
```

Open http://localhost:8787, which is also the address to give to HouijiStore on the same PC. Tests: `npm test`, then `npm run test:e2e`.

`npm run dev` serves the page alone, with the example tiles.

## How it works

- **Rooms.** `rooms/` builds the rooms in Blender: five kitchens, three bathrooms, two living rooms, a hall, a small garden and a balcony. Each is rendered once into 360° images: light, reflections, and a mask of the surfaces to tile. The phone draws one rectangle and computes the tiles in the shader (`src/viewer.ts`), at their real size, lit by the room and reflected in the mirror and in polished floors. This gives the look of a slow render at the speed of a photo. The limit is that the customer looks around from one spot and cannot walk.
- **Furniture colours.** Cupboards, washstands and worktops are rendered in neutral grey, with one more image that marks them. The shader gives them their colour, so any colour can be offered without a new render. The colours are in `src/design.ts` (`FRONTS`, `WORKTOPS`).
- **Models in several pieces.** A faience model can have a clair, a foncé, a décor and a listel (a thin border). Each is a tile of its own; `of` and `role` tie it to its clair. `src/split.ts` turns a layout (how much foncé, lines of décor and listel, or a contour) into rows for a wall of any height, counts each piece, and writes the customer's own changes in the link. `src/compose.tsx` is the page for it, with the mesh. A touch changes one tile in one place; the customer may ask for the whole row, or for a tile that repeats every 2, 3, 4 or 6. A wall holds 24 single tiles at most, because the shader compares each pixel with them.
- **Phones without 3D.** The page shows the chosen tiles side by side instead of the room. Choosing, counting and sharing still work.
- **Links.** The whole design is in the address after `#`. It reaches the server only when the customer touches **Montrer au vendeur**, a button that the shop has to turn on.
- **Server.** `worker/index.ts`: visits opened by a sign, the catalogue, the customers' projects, the stock, and the calls of HouijiStore.
- **Stock.** `/stock/` (`src/stock/`) can only be read, and only by phones that an administrator joined in HouijiStore, **Réglages**, **Stock en ligne**. [How it is protected](docs/rackwell.md#the-stock-for-administrators).

Rooms are rendered again only when their design changes: `pip install bpy pillow`, then `python rooms/render.py public/rooms <room>` (`--draft` gives a quick look at the light). `modern.py` holds the rooms, `furniture.py` and `kit.py` what they are made of. The list of models, their names and their starting tiles are in `src/design.ts`. After a change, `npm run build:essai` and `node scripts/miniatures.ts` redraw the small pictures on the buttons.

## Not done

- Not tested on a real phone or with real customers.
- A single tile can only be changed on a wall whose model has several pieces, and only for another piece of that model.
- Sinks, toilets and taps are part of the rooms and cannot be exchanged yet.
- One room per project, no Arabic, no room with the customer's own dimensions, no code that changes to prove that the customer is in the shop.
