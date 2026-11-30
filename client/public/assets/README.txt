Optional custom artwork scans directory.

Drop PNG files using the exact item/tile/enemy/character ID from `server/data/*.json`:
- `client/public/assets/tiles/{tile_id}.png`      (e.g. `tile_crossroads_camp.png`)
- `client/public/assets/enemies/{enemy_id}.png`  (e.g. `enemy_radroach.png`)
- `client/public/assets/loot/{loot_id}.png`      (e.g. `loot_laser_rifle.png`)
- `client/public/assets/characters/{char_id}.png` (e.g. `char_vault_dweller.png`)

If a PNG file is not present, the tabletop UI automatically falls back to a stylized SVG illustration.
