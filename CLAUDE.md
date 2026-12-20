# CLAUDE.md

Overhan Escape: a free online escape room. A static website in `docs/`, served by GitHub Pages,
with no server, database, payments or accounts. The game is built on
[navkolo 1.1.0](https://github.com/andriikovalov/navkolo) and Phaser 4.2.1, both loaded from jsDelivr.
The UI and texts are in German. The old paid version (Rails, PayPal, access codes) is at git tag `rails-final`.

## Rules

- **Everything runs in Docker.** Use `docker compose` for serving, scripts and tests. Do not install
  or run node, python packages or browsers on the host.
- **No build step.** Plain HTML/CSS/JS committed as served. Do not add npm, bundlers or frameworks.
- **Do not fork or patch navkolo.** Pinned at 1.1.0 from jsDelivr. Extend it by subclassing in
  `docs/game/js/overhan_game.js` (`docs/school_game/js/game.js` for the school game).
- **Relative URLs only.** The site lives under `/escape/` on GitHub Pages (and locally). Never write
  `/something` links, redirects or asset paths.
- **No third-party services.** No analytics, forms, cookies or tracking. Statistics stay in the
  player's browser (`localStorage`). If you add a CDN or service, update `docs/datenschutz.html`.
- **Legal pages** (`impressum.html`, `datenschutz.html`): the owners must review any change. Don't invent
  legal content.

## Layout

```
docs/index.html            home + character selection -> intro.html?c=<alex|john|emma> -> game/?c=<...>
docs/game/index.html       game page: loads configs/<overhan_alex|...|demo>.json, starts OverhanGame
docs/game/js/overhan_game.js  navkolo subclass (see below)
docs/game/configs/         game configs; character configs include common_stages.json
docs/game/assets/          background/ and audio/ (referenced by file name from configs)
docs/js/run_stats.js       statistics recorder + summary (shared by game and finish.html)
docs/js/site.js            header/footer injected into site pages (<div id="site-header|site-footer">)
docs/finish.html           statistics page; configs redirect here (../finish.html) on an ending
docs/school_game/          separate navkolo game, own subclass and school.json
scripts/check_configs.py   static config checker
scripts/convert_configs.py one-off old-engine -> navkolo conversion (already applied, kept for history)
tests/                     pytest + Playwright, run in the tools container
docker/                    nginx.conf (serves docs/ at /escape/), tools image (Playwright + pytest)
```

## Commands

```bash
docker compose up -d web                                    # http://localhost:8080/escape/
docker compose run --rm tools python3 scripts/check_configs.py
docker compose run --rm tools pytest -q tests/test_configs.py tests/test_run_stats.py tests/test_site.py  # ~3 min
docker compose run --rm tools pytest -q tests/test_coverage.py                      # every step of every game, long
docker compose run --rm tools python3 tests/game_bot.py alex                        # explore one game, prints coverage
docker compose run --rm -e BROWSER=firefox tools pytest -q tests                    # other browser (chromium|firefox|webkit)
docker compose run --rm -e REUSE_REPORTS=1 tools pytest -q tests/test_coverage.py   # re-check saved reports only
```

The tools container runs as the host user (`UID`/`GID`, default 1000). Reports, logs and
screenshots (`SHOTS=dir`) go to `test-results/` (git-ignored).

## Game configs (navkolo format + extras)

Format reference: navkolo's `test_config/config.json` at v1.1.0. Extras handled by `OverhanGame`:

- `includes: ["common_stages.json"]`: puzzles and stages are merged when the game loads. The game's own
  puzzles override included ones, and its stages come first: `stages[0]` is where the game starts.
  `scripts/check_configs.py:load_merged` merges the same way (a test keeps the two in sync).
- `audio` on `show_text` / `blocking_text` / `alternative` plays in the message box. `color` on
  `background_fade_tween`; `stop_on_completion` on `background_music_tween`.
- Like the old engine, every variable a stage mentions (top-level actions and their guards) starts as
  `false` when the stage loads; navkolo would leave it undefined, and `"value": false` guards need it.
- The `wrong_code` audio is global: it plays on every wrong answer and can be used in `play_audio`.
- `statistics: {group, caption, close_group: {caption?, thumbnail}}` on puzzles feeds the statistics page.
  A `close_group` ends a room. `thumbnail` is a file name in `game/assets/background/`.
- `ending: "<name>"` on a puzzle marks the run as finished.
- Room transitions: after an answer typed by the player loads a new stage, the next scene change fades in
  from black (1.5 s; cancelled if the player clicks in the room first). `transition: {color?, duration?}`
  on a puzzle overrides it, also for codes entered by config actions (which have none by default);
  `transition: false` turns it off. The elevator ending's white light is plain `background_fade_tween`.
- Optional first-entry scene fade: `fade_on_entry: true` on a scene performs a short black fade through
  Navkolo's existing `gameState.visitedScenes` set. It is skipped when the transition action list already
  contains a passing `background_fade_tween`.
- A scene map for development is at `docs/map.html`; it merges character configs and shows scene thumbnails,
  puzzle locks and transitions. Scene IDs can be selected and copied onto the development clipboard.
- Shared stages serve all three characters. Steps for one character are guarded with
  `{"type": "variable", "variable": "character", "value": "john"}`, and the checker skips steps ruled out
  for the game it checks.

**`enter_code` runs after the rest of its action list.** The old engine checked answers on the server,
and the configs depend on that order (e.g. `floor_exit_door`: `enter_code` and then a
`stage_loaded`-guarded `go_to_scene`). `OverhanGame` defers `enter_code` with `setTimeout(0)`. Keep this
when changing action handling, or the game breaks at that door.

After changing a config, run `check_configs.py` and the coverage test for the affected game.

## Statistics

`RunRecorder` (in `run_stats.js`) records `close_group` (start + rooms), `puzzle_solved` and `hint_taken`,
only the first time each in a run. A new game starts a new run, and reloading restarts the game.
The last finished run is also kept under its own key, and the stats page shows that one, so starting
another game does not erase it.
On the stats page, a room's time is the time since the previous `close_group`.

## Tests

- `test_configs.py`: static checks of every config.
- `test_run_stats.py`: recorder and summary maths, with a controlled clock.
- `test_site.py`: crawls every page and link, character → intro → game, mobile menu, include merging.
- `test_coverage.py` + `game_bot.py` + `bot.js`: the bot plays every game with real mouse and keyboard
  input until every reachable step happened:
  - every config action with a passing guard
  - every message button
  - a wrong answer, every hint and every accepted answer on every puzzle
  - every scene

  It restarts after endings, and steps in `common_stages.json` are covered by the three characters
  together. It also checks each statistics page against an independent expectation, and that no
  JS errors happened.
  - `bot.js` is injected only by the tests (`add_init_script`), never shipped. It tags config actions
    with ids and patches `Navkolo.Game.prototype`.
  - A step that truly can't happen goes in `UNREACHABLE` in `test_coverage.py`, with a reason. Prefer
    fixing the config.
  - Headless GPU console noise is filtered (`NOISE`), as are aborted audio downloads.
