"""Coverage-driven playthroughs: play a game until every reachable step was taken.

A step is anything a player can make happen:
  actions  every action in the config that runs (its guard passed): clicks on every
           object in every state that changes what happens, entry/load actions, ...
  buttons  every button of every message box (each alternative of every choice)
  wrong    a wrong answer on every puzzle with an input field
  hints    every hint of every puzzle
  answers  every accepted answer (also alternative answers) of every puzzle
  scenes   every scene

The bot plays with real mouse and keyboard input (Playwright) and always goes for
the nearest step not covered yet. A choice that ends the game (redirect) ends the
session; the next session starts a fresh game and goes for what is still missing,
avoiding choices already known to end the game. Sessions repeat until one adds
nothing new.

Used by tests/test_coverage.py. Can also be run on its own for one game:
    docker compose run --rm tools python3 tests/game_bot.py alex
"""
import json
import os
import random
import sys
import time
from urllib.parse import urljoin

from playwright.sync_api import Error as PlaywrightError, sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
from check_configs import load_merged  # noqa: E402

BASE_URL = os.environ.get('BASE_URL', 'http://web/escape/')
BOT_JS = open(os.path.join(HERE, 'bot.js'), encoding='utf-8').read()
KINDS = ('actions', 'buttons', 'wrong', 'hints', 'answers', 'scenes')

# game id -> (page path, config file, included stage files)
GAMES = {
    'alex': ('game/?c=alex', 'overhan_alex', ['common_stages.json']),
    'john': ('game/?c=john', 'overhan_john', ['common_stages.json']),
    'emma': ('game/?c=emma', 'overhan_emma', ['common_stages.json']),
    'demo': ('game/?c=demo', 'demo', []),
    'school': ('school_game/', None, []),
}

# Console messages from the headless GPU, not from the game.
WANDER_STEPS = int(os.environ.get('WANDER_STEPS', '30'))  # per stage and session
NOISE = ('GL Driver Message', 'GPU stall due to ReadPixels', 'willReadFrequently')


def ignorable_failure(request):
    # Skipping a message with audio stops the download (net::ERR_ABORTED): not an error.
    media = request.url.split('?')[0].rsplit('.', 1)[-1] in ('mp3', 'ogg')
    return media and 'ERR_ABORTED' in (request.failure or '')


def shared_stage_ids(includes):
    ids = []
    for name in includes:
        with open(os.path.join(HERE, '..', 'docs', 'game', 'configs', name), encoding='utf-8') as f:
            ids += [s['id'] for s in json.load(f)['stages']]
    return ids


class Session:
    def __init__(self, browser, game, covered, terminal, rnd, log, shots=None):
        path, _, includes = GAMES[game]
        self.game, self.covered, self.terminal, self.rnd, self.log = game, covered, terminal, rnd, log
        self.url = urljoin(BASE_URL, path)
        self.problems = []
        self.context = browser.new_context(viewport={'width': 1366, 'height': 800})
        cfg = {'shared': shared_stage_ids(includes), 'game': game,
               'globalCovered': {k: sorted(v) for k, v in covered.items() if k != 'scenes'},
               'coveredScenes': sorted({k.split(':', 1)[-1] for k in covered.get('scenes', ())})}
        self.context.add_init_script(script='window.__covConfig = ' + json.dumps(cfg) + ';\n' + BOT_JS)
        self.pushed = None
        self.context.expose_binding('__covPush', lambda _source, data: setattr(self, 'pushed', data))
        self.page = self.context.new_page()
        p = self.page
        p.on('pageerror', lambda e: self.problems.append(f'pageerror: {e}'))
        p.on('console', lambda m: self.problems.append(f'console.{m.type}: {m.text}')
             if m.type in ('error', 'warning') and not any(n in m.text for n in NOISE) else None)
        p.on('requestfailed', lambda r: self.problems.append(f'requestfailed: {r.url} {r.failure}')
             if not ignorable_failure(r) else None)
        p.on('response', lambda r: self.problems.append(f'http {r.status}: {r.url}') if r.status >= 400 else None)
        self.shots = shots

    def state(self):
        try:
            return self.page.evaluate('window.__bot && window.__bot.state()')
        except PlaywrightError as e:
            if 'context was destroyed' in str(e) or 'navigation' in str(e):
                return None  # the game redirected right now
            raise

    def coverage(self):
        if self.page.url.split('#')[0] == self.url:
            return self.page.evaluate('window.__bot.coverage()')
        if self.pushed:
            return json.loads(self.pushed)
        saved = self.page.evaluate("sessionStorage.getItem('__cov_last')")
        return json.loads(saved) if saved else None

    def type_answer(self, text):
        self.page.fill('#code_input', text)
        self.page.press('#code_input', 'Enter')

    def play(self, max_steps, stall_limit):
        page = self.page
        page.goto(self.url)
        page.wait_for_function('window.__bot && window.__bot.state().ready === true', timeout=60000)
        clicks = {}
        wandered = {}  # stage -> clicks spent looking for steps that need a certain order
        # last_choice: the last thing done (tells endings apart); decision: the last real choice
        # (one of several buttons, an object, an answer), avoided in later sessions if it ended the game
        last_progress, stalled, last_choice, decision, ended = -1, 0, None, None, None
        for step in range(max_steps):
            if page.url.split('#')[0] != self.url:
                ended = page.url
                break
            st = self.state()
            if not st or not st.get('ready') or st['loading']:
                time.sleep(0.2)
                stalled += 0.1  # a game stuck while loading must end too
                continue
            if st['progress'] > last_progress:
                last_progress, stalled = st['progress'], 0
            else:
                stalled += 1
                if stalled > stall_limit:
                    self.log(f'[{step}] no new coverage for {stall_limit} steps, ending session')
                    break
            where = f'[{step}] {st["scene"]}:'
            puzzle = st['puzzle']
            open_input = puzzle and not puzzle['solved'] and not puzzle['disabled'] and not puzzle['hidden']
            uncovered_objects = [o for o in st['objects'] if o['uncovered'] > 0]

            if st['buttons']:
                buttons = st['buttons']
                choice = [b for b in buttons if not b['covered']]
                if not choice:
                    choice = [b for b in buttons if b['key'] not in self.terminal] or buttons
                b = max(choice, key=lambda b: (b['work'], self.rnd.random()))
                last_choice = b['key']
                if len(buttons) > 1:
                    decision = b['key']
                self.log(f'{where} button {b["index"]} "{b["text"]}"')
                # a locator click scrolls the button into view (long messages scroll)
                page.locator('#message_box_button_container button').nth(b['index']).click()
            elif st['message']:
                page.mouse.click(st['canvas']['x'], st['canvas']['y'])
            elif uncovered_objects:
                o = max(uncovered_objects, key=lambda o: (o['uncovered'], self.rnd.random()))
                last_choice = decision = f'click:{st["scene"]}:{o["name"]}'
                self.log(f'{where} click {o["name"]} ({o["uncovered"]} new)')
                page.mouse.click(o['x'], o['y'])
            elif puzzle and not puzzle['solved'] and any(not h['covered'] for h in puzzle['hintButtons']):
                h = next(h for h in puzzle['hintButtons'] if not h['covered'])
                self.log(f'{where} hint {h["index"]} of {puzzle["id"]}')
                page.locator('#code_form button').nth(h['index']).click()
            elif open_input and not puzzle['wrongCovered']:
                self.log(f'{where} wrong answer for {puzzle["id"]}')
                self.type_answer('definitiv falsch')
            elif (st['stageLeft']['left'] and not st.get('sideRoute') and st['objects']
                  and wandered.get(st['stageLeft']['stage'], 0) < WANDER_STEPS):
                # Steps of this stage are still missing but none is in reach (e.g. a guard needs
                # scenes visited first): click around for a while before leaving the stage.
                stage = st['stageLeft']['stage']
                wandered[stage] = wandered.get(stage, 0) + 1
                o = min(st['objects'], key=lambda o: (clicks.get((st['scene'], o['name']), 0), self.rnd.random()))
                clicks[(st['scene'], o['name'])] = clicks.get((st['scene'], o['name']), 0) + 1
                last_choice = f'click:{st["scene"]}:{o["name"]}'
                self.log(f'{where} wander {o["name"]} ({st["stageLeft"]["left"]} left in {stage})')
                page.mouse.click(o['x'], o['y'])
            elif open_input and st.get('sideRoute') and stalled < 10:
                # work elsewhere first: the answer may load the next stage and leave it behind
                o = next(o for o in st['objects'] if o['name'] == st['sideRoute']['first'])
                last_choice = f'click:{st["scene"]}:{o["name"]}'
                self.log(f'{where} before answering, walk via {o["name"]} towards {st["sideRoute"]["to"]}')
                page.mouse.click(o['x'], o['y'])
            elif open_input:
                answers = sorted(puzzle['answers'], key=lambda a: a['covered'])
                last_choice = decision = f'answer:{puzzle["id"]}={answers[0]["answer"]}'
                self.log(f'{where} answer "{answers[0]["answer"]}" for {puzzle["id"]}')
                self.type_answer(answers[0]['answer'])
            elif st['route']:
                # explore before walking to a puzzle (see above), unless that stopped bringing progress
                route = st['sideRoute'] if st.get('sideRoute') and stalled < 10 else st['route']
                o = next(o for o in st['objects'] if o['name'] == route['first'])
                last_choice = f'click:{st["scene"]}:{o["name"]}'
                self.log(f'{where} walk via {o["name"]} towards {route["to"]}')
                page.mouse.click(o['x'], o['y'])
            elif st['objects']:
                # Nothing new in reach: click around (this changes variables, opens paths).
                safe = [o for o in st['objects'] if f'click:{st["scene"]}:{o["name"]}' not in self.terminal]
                o = min(safe or st['objects'], key=lambda o: (clicks.get((st['scene'], o['name']), 0), self.rnd.random()))
                clicks[(st['scene'], o['name'])] = clicks.get((st['scene'], o['name']), 0) + 1
                last_choice = decision = f'click:{st["scene"]}:{o["name"]}'
                self.log(f'{where} explore {o["name"]}')
                page.mouse.click(o['x'], o['y'])
            else:
                time.sleep(0.3)
            if self.shots and step % 25 == 0:
                page.screenshot(path=os.path.join(self.shots, f'step{step:04d}.png'))
            time.sleep(0.05)
        else:
            self.log(f'step limit {max_steps} reached')
        if ended is None and page.url.split('#')[0] != self.url:
            ended = page.url
        if ended:
            page.wait_for_load_state()
        cov = self.coverage()
        result = {'ended': ended, 'last_choice': last_choice, 'decision': decision, 'coverage': cov, 'finish': None}
        if ended and ended.split('?')[0].endswith('finish.html'):
            result['finish'] = read_finish_page(page)
            if self.shots:
                page.screenshot(path=os.path.join(self.shots, 'finish.png'), full_page=True)
        self.context.close()
        return result


def read_finish_page(page):
    page.wait_for_selector('#run:not([hidden]), #no-run:not([hidden])', timeout=10000)
    return page.evaluate("""() => ({
        visible: !document.getElementById('run').hidden,
        total: document.getElementById('total-time').innerText,
        feedback: document.getElementById('feedback-link').getAttribute('href'),
        rooms: [...document.querySelectorAll('.stat-row')].map(row => ({
            caption: row.querySelector('h5').firstChild.textContent.trim(),
            thumbnail: (row.querySelector('img') || {}).src || null,
            puzzles: [...row.querySelectorAll('tbody tr')].map(tr => ({
                caption: tr.cells[0].innerText,
                hints: [...tr.cells[1].querySelectorAll('.badge')].map((b, i) => b.classList.contains('active') ? i : -1).filter(i => i >= 0)
            }))
        }))
    })""")


def expected_finish(config, coverage):
    """What the stats page must show for this session, worked out independently of run_stats.js."""
    puzzles = config['puzzles']
    rooms, seen_rooms = [], set()
    for pid in coverage['solvedOrder']:
        stats = puzzles[pid].get('statistics')
        if stats and 'close_group' in stats:
            room = (stats['group'], stats['close_group'].get('caption') or stats['caption'],
                    stats['close_group'].get('thumbnail'))
            if room not in seen_rooms:
                seen_rooms.add(room)
                rooms.append(room)
    result = []
    for group, caption, thumbnail in rooms:
        rows, seen = [], set()
        for pid in coverage['solvedOrder']:
            stats = puzzles[pid].get('statistics')
            if stats and stats['group'] == group and stats['caption'] not in seen:
                seen.add(stats['caption'])
                hints = sorted({i for p, i in coverage['hintLog']
                                if puzzles[p].get('statistics', {}).get('group') == group
                                and puzzles[p]['statistics']['caption'] == stats['caption']})
                rows.append({'caption': stats['caption'], 'hints': hints})
        result.append({'caption': caption, 'thumbnail': thumbnail, 'puzzles': rows})
    return result


def scene_key(universe, scene):
    for prefix in ('common:', ''):
        for s in universe['scenes']:
            if s.endswith(':' + scene) and (not prefix or s.startswith(prefix)):
                return s
    return scene


def explore_game(game, browser_name='chromium', max_sessions=None, max_steps=None, stall_limit=None,
                 seed=1, shots=None, log=lambda m: print(m, flush=True)):
    """Plays `game` session after session until nothing new is covered. Returns a JSON-able report."""
    max_sessions = max_sessions or int(os.environ.get('MAX_SESSIONS', '40'))
    max_steps = max_steps or int(os.environ.get('MAX_STEPS', '2500'))
    stall_limit = stall_limit or int(os.environ.get('STALL_LIMIT', '80'))
    _, config_name, _ = GAMES[game]
    config = load_merged(config_name) if config_name else None
    covered = {k: set() for k in KINDS}
    terminal, sessions, problems, universe = set(), [], [], None
    rnd = random.Random(seed)
    quiet_sessions = 0
    with sync_playwright() as p:
        browser = getattr(p, browser_name).launch(
            args=['--autoplay-policy=no-user-gesture-required'] if browser_name == 'chromium' else [])
        for n in range(max_sessions):
            before = sum(len(v) for v in covered.values())
            session_shots = None
            if shots:
                session_shots = os.path.join(shots, f'{browser_name}-{game}-{n:02d}')
                os.makedirs(session_shots, exist_ok=True)
            started = time.time()
            s = Session(browser, game, covered, terminal, rnd, log, session_shots)
            log(f'--- {game} session {n}')
            result = s.play(max_steps, stall_limit)
            cov = result['coverage'] or {}
            universe = cov.get('universe') or universe
            for k in KINDS[:-1]:
                covered[k].update(cov.get(k, []))
            covered['scenes'].update(scene_key(universe, sc) for sc in cov.get('scenes', []))
            if result['ended'] and result['decision']:
                terminal.add(result['decision'])
            check = None
            if result['finish'] is not None and config:
                check = {'expected': expected_finish(config, cov), 'shown': result['finish']}
            sessions.append({'ended': result['ended'], 'last_choice': result['last_choice'],
                             'seconds': round(time.time() - started), 'finish': check,
                             'new': sum(len(v) for v in covered.values()) - before})
            problems += [f'session {n}: {x}' for x in s.problems]
            log(f'--- {game} session {n}: +{sessions[-1]["new"]} new, ended {result["ended"]}')
            quiet_sessions = quiet_sessions + 1 if sessions[-1]['new'] == 0 else 0
            complete = universe and all(set(universe[k]) <= covered[k] for k in KINDS)
            if complete or quiet_sessions >= 2:
                break
        browser.close()
    return {'game': game, 'browser': browser_name, 'universe': universe,
            'covered': {k: sorted(v) for k, v in covered.items()},
            'terminal': sorted(terminal), 'sessions': sessions, 'problems': problems}


if __name__ == '__main__':
    game = sys.argv[1]
    out = os.environ.get('REPORT', f'test-results/coverage-{game}.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    report = explore_game(game, browser_name=os.environ.get('BROWSER', 'chromium'), shots=os.environ.get('SHOTS'))
    with open(out, 'w') as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    u, c = report['universe'], report['covered']
    for k in KINDS:
        print(f'{k:8s} {len(set(c[k]) & set(u[k]))}/{len(u[k])}')
    print('problems:', len(report['problems']))
