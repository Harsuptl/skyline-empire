# Skyline Empire

A 2D pixel-art idle skyscraper tycoon for Android Chrome (portrait). Plain HTML/CSS/JS, no build step, installable as a PWA.

## Run locally
    python3 -m http.server 8123
then open http://localhost:8123

## Notes
- Autosaves to localStorage; offline earnings up to 3h (8h with an accountant).
- All art is original and drawn in code.
- GitHub Pages on a private repo needs a paid plan; repo visibility is left unchanged.

## City expansion and underground (Phases 1-2)
- Sideways city: East Lot (City Park, unlocks Lv 3) and West Lot (Shop Row, unlocks Lv 5).
- Underground, dug from the top down under the tower: B1 Parking (Lv 6), B2 Storage (Lv 8), B3 Mall (Lv 10), B4 Utilities (Lv 12), B5 Metro (Lv 14). Each level: dig, fit out, upgrade to Lv 5, pay upkeep.
- Code: `js/city.js`, `js/underground.js` (economy), `js/cityart.js`, `js/ugart.js` (art). Saves stay compatible: new data lives in `city` and `ug` keys that old saves simply lack.

## Phase 3 (work in progress on branch `phase3-wip`)
- Elevators: glass shaft, up to 3 zoned cars, speed/size upgrades, income bonus on floors 4+, upkeep (`js/elevator.js`).
- Room ambience (ceiling lights, animated details), premium glass-style UI polish, buses, twinkling skyline windows, optional rain/fog (auto-off on slow devices).
- Grand Lobby upgrade and Lift Master trophy.
