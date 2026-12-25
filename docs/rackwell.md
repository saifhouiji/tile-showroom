# The exchange with HouijiStore

HouijiStore runs on a PC in the shop and cannot be reached from the internet. So it always calls this site, never the other way round: it sends the catalogue when something changes, and fetches a project when a seller scans it. While that PC is off, customers keep using the last catalogue and can still leave projects.

Every call to `/api/rackwell/…` carries `Authorization: Bearer <RACKWELL_KEY>`. HouijiStore makes the key (32 characters or more). Bodies and answers are JSON. An error is `{ "error": "…" }` in French.

| Call | Use |
|---|---|
| `GET state` | `{ showroom: 1 }`. Proves that the address and the key are right |
| `POST images/missing` | `{ hashes }` gives back `{ missing }`, the pictures to send |
| `PUT images/<sha256>` | One JPEG, up to 1.5 MB, named by its content |
| `PUT catalogue` | `{ shop, access, tiles }`, the whole catalogue. Answers `{ published, refused: [{ id, error }], missing }` |
| `GET projects/<code>` | A customer's project, or 404 after 30 days without a change |

- **shop:** `name`, `whatsapp`, `logo`. **access:** `open`, `hours` (how long a visit lasts), `signs` (the codes of the active signs), `projects` (whether customers may leave a project; **off when missing**).
- **tiles:** `TileData` in `src/tiles.ts`, with `id` and `image` (the hash). Unknown fields are dropped, so nothing else can leak from here. A tile that is not valid is refused alone.
- **project:** `Project` in `src/project.ts`: rooms, surfaces in m², and for each article its share of the surface and the allowance for cuts. It holds no price and no quantity. HouijiStore works them out: `pieces = ceil(m2 × share × (1 + waste) ÷ area of one tile)`.

Sending the same catalogue again writes nothing, so HouijiStore does it whenever in doubt.

## Customers

A sign carries `https://…/#q=<code>`, and a product label adds `&carreau=<reference>`. The code opens a visit, kept in a signed cookie. Turning a sign off in HouijiStore stops its code and its visits.

This is not proof that the customer is in the shop: a photo of the sign works too, and links sent by customers carry the code on purpose, so that their family can open them. Proof needs a code that changes on a screen. It would be one more way to open a visit (`POST /api/visit`); nothing else would change.

While `access.projects` is off, the page does not offer the code and the site refuses to save a project. The customer can still send the choice by WhatsApp or show the screen.

A project has no name and no phone number. Each address may save 120 times an hour, and 2,500 projects are kept at most.
