Optional custom artwork scans directory.

Every enemy, survivor, item and location already has a procedurally drawn SVG
sprite (client/src/art/sprites.ts). To replace one with your own scan:

1. Drop a PNG named after the exact id from `server/data/*.json`:
   - `client/public/assets/tiles/{tile_id}.png`       (e.g. `tile_crossroads_camp.png`)
   - `client/public/assets/enemies/{enemy_id}.png`    (e.g. `enemy_radroach.png`)
   - `client/public/assets/loot/{loot_id}.png`        (e.g. `loot_laser_rifle.png`)
   - `client/public/assets/characters/{char_id}.png`  (e.g. `char_vault_dweller.png`)
2. Add the id to the matching list in `client/public/assets/manifest.json`.

Only ids listed in the manifest are requested; everything else keeps the SVG sprite.
Transparent PNGs look best on standees and miniature bases.
