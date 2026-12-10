# Overhan Escape

A free online escape room. A static website (no server, no database) published with
GitHub Pages from the `docs/` folder. The game runs on
[navkolo 1.1.0](https://github.com/andriikovalov/navkolo) and [Phaser](https://phaser.io) 4.2.1,
both loaded from jsDelivr.

## Layout

```
docs/                      the published website
  index.html               home page: choose Alex, John or Emma
  intro.html?c=alex        story intro with audio, then "Start"
  game/?c=alex             the game (alex | john | emma | demo)
  finish.html              per-player statistics after an ending
  story, about, presse, impressum, datenschutz .html
  game/configs/*.json      game configs (navkolo format; characters include common_stages.json)
  game/assets/             backgrounds and audio
  game/js/overhan_game.js  navkolo subclass: includes, German texts, message audio, statistics
  js/run_stats.js          statistics, stored only in the player's browser (localStorage)
  js/site.js               shared header and footer of the site pages
  school_game/             separate school escape game (navkolo)
scripts/                   config tools (run in the tools container)
tests/                     pytest + Playwright tests (run in the tools container), see CLAUDE.md
docker/                    nginx config and tools image for local development
```

## Local development

Everything runs in Docker:

```bash
docker compose up -d web          # site at http://localhost:8080/escape/
docker compose down               # stop
```

nginx serves `docs/` under `/escape/`, the same path GitHub Pages uses, and edits show up
on reload.

The `tools` container has Python and Playwright (Chromium, Firefox, WebKit):

```bash
# check the game configs (references, files on disk, reachability)
docker compose run --rm tools python3 scripts/check_configs.py

# fast tests: configs, statistics maths, every page and link (~3 min)
docker compose run --rm tools pytest -q tests/test_configs.py tests/test_run_stats.py tests/test_site.py

# every possible step of every game, played by a bot in a real browser (long)
docker compose run --rm tools pytest -q tests/test_coverage.py

# explore one game and print its coverage
docker compose run --rm tools python3 tests/game_bot.py alex
```

## Game configs

Configs use the [navkolo format](https://github.com/andriikovalov/navkolo/blob/v1.1.0/test_config/config.json),
plus these extras handled by `docs/game/js/overhan_game.js`:

- `includes`: other config files whose puzzles and stages are added (the game's own puzzles win)
- `audio` on `show_text`, `blocking_text` and `alternative`: plays audio in the message box
- `color` on `background_fade_tween`, `stop_on_completion` on `background_music_tween`
- `statistics` on puzzles: `{group, caption, close_group: {caption, thumbnail}}`. A `close_group`
  marks the end of a room on the statistics page
- `ending` on puzzles: reaching it marks the game as finished, so the statistics page can show it

All answers and hints are part of the configs, so anyone can read them in the browser.

## Statistics

While a character game is played, `js/run_stats.js` stores in `localStorage`: the start, each
solved puzzle with `statistics`, each finished room (`close_group`) and each hint used. A room's
time is the time since the previous room was finished; the total is from the start to the last
finished room. Each event counts only the first time, and starting a game starts a new run.
Nothing is sent anywhere.

## Deploy

GitHub repository settings → Pages → Deploy from a branch → `master`, folder `/docs`.
All links are relative, so the site works at `https://<owner>.github.io/escape/` or on a custom
domain.

The previous paid version (Rails, PayPal, access codes) is in the git tag `rails-final`.
