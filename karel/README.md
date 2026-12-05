# Robotí výprava

A programming game for kids, in Czech. The player writes text code for a robot.
The goal of every level is to get the robot from the start to the goal.
It is based on the idea of Robot Karel, but it is a game with levels, stars and a story.

- 35 levels in 5 worlds (meadow, desert, ice, volcano, space)
- 3D view made with three.js, with 10 levels of graphics quality
- a code editor with syntax colors, auto indent, word completion and Czech error messages
- a handbook of the language inside the game (button "Příručka"), with animated examples
- a guided tutorial in the first level and a lesson card for every new word

## How to run

The game is a static web page. There is no build step and it needs no internet.

```sh
cd karel
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a browser.

`npm start` runs the same command. Any other static web server works too.

Opening `index.html` with a double click does not work. Browsers block
JavaScript modules on `file://` addresses. The page shows this instruction then.

The game needs a browser with WebGL and import maps: Firefox 108+, Chrome 89+, Safari 16.4+.
It was tested in Firefox 157 and Chrome 158 on Linux. It is made for a computer with
a keyboard and a mouse, not for phones.

## Graphics quality

The settings on the map ("Nastavení") have the graphics quality from 1 (fastest)
to 10 (most beautiful). "Automaticky" (the default) picks a level from what the
browser tells about the device, and lowers it when the game runs slowly.

| Level | What it adds |
| --- | --- |
| 1 | smaller picture, no shadows |
| 2 | full size picture |
| 3 | shadows |
| 4 | sharper picture, bigger shadow map: the look of the first version |
| 5 | light from the sky, shadows, foam and waves on the water |
| 6 | grass, flowers and icicles on the tiles, more scenery, wind, animals |
| 7 | glow around lamps, portals, crystals and lava |
| 8 | smooth shapes instead of flat faces, soft shadows in corners, light rim on the robot |
| 9 | even rounder shapes, sharper textures, big soft shadows |
| 10 | everything at full resolution |

The levels are in `js/render/quality.js`.

## The language

Words are not case sensitive. Diacritics are optional: `když` and `kdyz` are the same word.

| Code | Meaning |
| --- | --- |
| `krok` | one step forward |
| `vlevo`, `vpravo` | turn left, turn right |
| `seber` | pick up one crystal |
| `skoč` | jump over one cell |
| `opakuj 3` … `konec` | repeat 3 times |
| `dokud není zeď` … `konec` | repeat while the condition holds |
| `když je krystal` … `jinak` … `konec` | if / else |
| `příkaz otočka` … `konec` | define a new command |
| `# text` | comment |

Conditions come after `je` or `není`: `zeď` (wall ahead), `díra` (no floor ahead),
`volno` (free cell ahead), `krystal` (crystal here), `cíl` (robot is on the goal),
`červená`, `modrá`, `zelená`, `žlutá` (color of the cell).

The old Karel words `vlevo-vbok`, `vpravo-vbok` and `zvedni` work as aliases.

The full description for the player is in the game: button **Příručka**.
Its text is in `js/content/manual.js`.

## Tests

```sh
npm test          # the same as: node --test tests/*.test.js
```

Needs Node.js 20 or newer. No packages are installed.

- `tests/lang.test.js`: lexer, parser, interpreter, error messages
- `tests/world.test.js`: rules of the world (walls, falls, jumps, buttons, teleports)
- `tests/levels.test.js`: every level. The reference solution must pass all maps with
  3 stars. A fixed list of commands must not pass a level with more maps or with a
  command limit.
- `tests/manual.test.js`: every example in the handbook must run without an accident
- `tests/fuzz.test.js`: thousands of random programs and random texts. The game must
  never crash or hang on them.

## Project layout

```
index.html            the page
css/                  styles: base.css, game.css, screens.css
js/main.js            start, switching of screens
js/lang/              the language
  words.js              vocabulary, typo suggestions
  lexer.js              text -> tokens
  parser.js             tokens -> tree, Czech error messages
  interpreter.js        runs the tree step by step, finds endless loops
  highlight.js          syntax colors
  indent.js             indentation rules for the editor
  complete.js           which words the editor offers while typing
js/game/              the game without graphics
  world.js              map format and rules of all commands
  session.js            runs a program in a world, counts stars
  levels.js             all worlds and levels
  progress.js           saved progress (localStorage)
  texts.js              Czech texts for failed runs
js/render/            3D graphics (three.js)
  view.js               scene, camera, animations of commands
  quality.js            the 10 levels of graphics quality
  post.js glow.js       glow and soft shadows on the whole picture (quality 7+)
  shore.js              where the land is, for the foam on the water
  life.js wind.js       animals, and grass that moves (quality 6+)
  smooth.js             smooth shapes instead of the low-poly ones (quality 8+)
  robot.js props.js decor.js details.js liquid.js fx.js themes.js anim.js util.js
js/ui/                screens and widgets
  title-screen.js map-screen.js game-screen.js
  editor.js             the code editor
  manual.js minisim.js  handbook and its animated examples
  coach.js dialogs.js ending.js art.js icons.js
js/content/manual.js  texts of the handbook and of the lesson cards
js/audio.js           sound effects (generated, no sound files)
vendor/three/         three.js r187 (MIT license)
fonts/                Baloo 2, Nunito, JetBrains Mono (SIL Open Font License)
tests/                tests for node --test
```

`js/lang` and `js/game` do not use the browser. The tests import them directly.

## How to add or change a level

All levels are in `js/game/levels.js`. A level is one object. The comment at the top
of that file describes every field. The map is a list of strings, one character per cell.
The legend is at the top of `js/game/world.js`:

```
' ' nothing   '.' floor   '#' wall   '*' crystal   '2'..'9' pile of crystals
'^ > v <' robot start   'G' goal   'B' button   'D' gate   '=' bridge
'T' 'U' teleports   'r b g y' colored floor
```

Every level needs a `solution`. Run `npm test` after a change. The tests check that
the solution works and gets 3 stars.

## For parents

- Progress is saved in the browser (`localStorage`, key `roboti-vyprava-v1`).
  Another browser or a private window starts from zero.
- Map → gear icon → "Odemknout všechny úrovně" opens all levels.
  The address `http://localhost:8000/?odemknout` does the same.
- "Hřiště" on the map is a free playground without a goal.
- The handbook has a print button. The diploma at the end can be printed too.
- There is one secret command: `tancuj`. The robot dances. The game tells the player
  about it on the diploma screen.

## Licenses of bundled files

- `vendor/three/`: three.js, MIT license, see `vendor/three/LICENSE`
- `fonts/`: SIL Open Font License 1.1, see `fonts/LICENSE-*.txt`
