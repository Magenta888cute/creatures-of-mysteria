# Creatures of Mysteria

A 3D game where you hatch elemental animals and explore a big, bright world. Made by Sasha.

It runs in a web browser on iPhone, iPad and computers. There is nothing to build: put these files on any website (such as GitHub Pages) and open `index.html`.

To play it on a computer without the internet, open a terminal in this folder, run `python3 -m http.server 8000`, then go to http://localhost:8000

| File | What is inside |
| --- | --- |
| `js/data.js` | Creatures, enemies, swords, eggs, prices and levels. Change numbers and names here. |
| `js/models.js` | How each animal is drawn |
| `js/world.js` | The beach, meadow, forest, vale, islands and arena |
| `js/combat.js` | Every ability and sword move |
| `js/enemies.js` | How enemies, the boss and the arena bots think |
| `js/ui.js`, `js/input.js`, `style.css` | Buttons, menus and controls |
| `js/audio.js` | Music and sounds, all made with code |
| `js/main.js`, `js/state.js` | The game loop and saving |

Uses [three.js](https://threejs.org) (MIT license, in `vendor/`).

Saved for later updates: chapters, more elements, playing with friends online.
