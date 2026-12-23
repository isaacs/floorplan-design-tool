a toy I had claude make me to lay out furniture in my new apt

It runs as a Cloudflare Worker, with the data in a D1 database.

- `npm run dev` runs it locally. Run
  `npx wrangler d1 migrations apply floorplan --local` first.
- `npm run deploy` applies new migrations and deploys.
- `npm run backup` exports the D1 database to `backups/`.
