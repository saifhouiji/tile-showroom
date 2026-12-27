# The exchange with HouijiStore

HouijiStore runs on a PC in the shop and cannot be reached from the internet. So it always calls this site, never the other way round: it sends the catalogue when something changes, and fetches a project when a seller scans it. While that PC is off, customers keep using the last catalogue and can still leave projects.

Every call to `/api/rackwell/…` carries `Authorization: Bearer <RACKWELL_KEY>`. HouijiStore makes the key (32 characters or more). Bodies and answers are JSON. An error is `{ "error": "…" }` in French.

| Call | Use |
|---|---|
| `GET state` | `{ showroom: 1 }`. Proves that the address and the key are right |
| `POST images/missing` | `{ hashes }` gives back `{ missing }`, the pictures to send |
| `PUT images/<sha256>` | One JPEG, up to 1.5 MB, named by its content |
| `PUT catalogue` | `{ shop, access, tiles }`, the whole catalogue. Answers `{ published, refused: [{ id, error }], missing }` |
| `PUT stock/phones` | `{ phones: [{ id, invite, minutes }] }`, all the administrators' phones. Answers `{ phones: [{ id, joined, seen, open }] }`. See [The stock](#the-stock-for-administrators) |
| `PUT stock` | The stock, as gzip, up to 1.5 MB. 409 when no phone is in the list |
| `GET projects/<code>` | A customer's project, or 404 after 30 days without a change |

- **shop:** `name`, `whatsapp`, `logo` (empty means the SHF logo, which the page holds itself). **access:** `open`, `hours` (how long a visit lasts), `signs` (the codes of the active signs), `projects` (whether customers may leave a project; **off when missing**).
- **tiles:** `TileData` in `src/tiles.ts`, with `id` and `image` (the hash). Unknown fields are dropped, so customers cannot be shown anything else. `pack` says how the tile is sold: `{ unit, pieces, price }`, with `pieces` null when it is sold by the exact m². The page then announces the same boxes and total as the counter (`order` in `src/design.ts`, `saleOf` in HouijiStore; the same cases are in both test suites). Without `pack`, from an older HouijiStore, it shows no total. A tile that is not valid is refused alone.
- **project:** `Project` in `src/project.ts`: rooms, surfaces in m², and for each article its share of the surface and the allowance for cuts. It holds no price and no quantity. HouijiStore works them out: `pieces = ceil(m2 × share × (1 + waste) ÷ area of one tile)`.

Sending the same catalogue again writes nothing, so HouijiStore does it whenever in doubt.

## The stock, for administrators

`/stock/` is a private page where the shop's administrators read the stock, also while the PC is off. It has nothing to do with signs or with the showroom being open.

- **Joining a phone.** HouijiStore makes a secret, sends its SHA-256 as `invite`, and shows `…/stock/#lien=<id>.<secret>` as a QR code. The part after `#` never reaches a server log. `POST /api/stock/join` accepts it once, within `minutes` of its arrival here by this site's clock, and gives the phone a session cookie (`HttpOnly`, `SameSite=Strict`). Only hashes are stored. A session ends after 90 days without a visit.
- **Removing one.** Each `PUT stock/phones` replaces the list. A phone that is not in it is shut out at once, and the others keep their sessions. An empty list also erases the stock.
- **The stock** is JSON: `{ shop, places, items: [{ ref, name, search, category, unit, qty, min, at }] }`, in thousandths of a unit, `at` in the order of `places`. The site keeps the compressed bytes as they came and never reads them. HouijiStore sends no price, cost, supplier or customer.
- **Age.** The answer carries `x-stock-at`, when it arrived. HouijiStore sends at least every 10 minutes, so after 30 minutes the page warns that the shop is silent.

Everything is in the table `state`, so this needs no migration.

## Which one first

Either may be updated first. This site ignores what an older HouijiStore does not send, and an older site ignores `pack` and `article`.

## Customers

A sign carries `https://…/#q=<code>`, and a product label adds `&carreau=<reference>&article=<id>`. The id decides; the reference alone is read on older labels. A tile that is gone is announced, never replaced by another. The code opens a visit, kept in a signed cookie. Turning a sign off in HouijiStore stops its code and its visits.

This is not proof that the customer is in the shop: a photo of the sign works too, and links sent by customers carry the code on purpose, so that their family can open them. Proof needs a code that changes on a screen. It would be one more way to open a visit (`POST /api/visit`); nothing else would change.

The example tiles appear only when the server itself says that no shop is joined. Any other failure, a missing key included, asks the customer to try again.

While `access.projects` is off, the page does not offer the code and the site refuses to save a project. The customer can still send the choice by WhatsApp or show the screen.

A project has no name and no phone number. A phone keeps one code for each kind of room, until the customer asks for a new project. Each address may save 120 times an hour, and 2,500 projects are kept at most.
