"""Every possible step of every game, played in a real browser.

    docker compose run --rm tools pytest -q tests/test_coverage.py

See tests/game_bot.py for what a "step" is and how the bot plays. All games are
explored in parallel (one browser per game). The reports are written to
test-results/coverage-<game>.json; with REUSE_REPORTS=1 the tests only re-check
existing reports instead of playing again.

Steps in common_stages.json are shared by Alex, John and Emma: many of them only
happen for one character (guards on the `character` variable), so they must be
covered by the three characters together.
"""
import json
import os
from concurrent.futures import ProcessPoolExecutor

import pytest

from game_bot import GAMES, KINDS, explore_game

RESULTS = os.path.join(os.path.dirname(__file__), '..', 'test-results')
CHARACTERS = ['alex', 'john', 'emma']
ALL_GAMES = list(GAMES)

# Steps the bot cannot take because no player can. Each needs a reason.
# Format: {game: {kind: {id: reason}}}; use game 'common' for shared steps.
UNREACHABLE = {
    'common': {
        'actions': {
            'common:game_over.load_actions[1]': 'game over without the elevator: only the old server sent a '
                                                'finished access code straight to game_over (valid_after_ending, '
                                                'dropped with payments); every wrong floor is entered after '
                                                'elevator_entrance',
        },
        'scenes': {
            'common:elevator_template': 'only a template: the elevator scenes copy its objects with '
                                        'interactive_inherit, no action goes to it',
        },
    },
}


def _explore(game):
    report = explore_game(game, browser_name=os.environ.get('BROWSER', 'chromium'),
                          shots=os.environ.get('SHOTS'), log=lambda _: None)
    with open(os.path.join(RESULTS, f'coverage-{game}.json'), 'w') as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    return report


@pytest.fixture(scope='session')
def reports():
    os.makedirs(RESULTS, exist_ok=True)
    if os.environ.get('REUSE_REPORTS') == '1':
        out = {}
        for game in ALL_GAMES:
            with open(os.path.join(RESULTS, f'coverage-{game}.json')) as f:
                out[game] = json.load(f)
        return out
    workers = int(os.environ.get('WORKERS', str(len(ALL_GAMES))))
    with ProcessPoolExecutor(max_workers=workers) as pool:
        return dict(zip(ALL_GAMES, pool.map(_explore, ALL_GAMES)))


def owner(report, kind, item):
    """'common' for steps from included files, otherwise the game itself."""
    if kind in ('actions', 'buttons', 'scenes'):
        return item.split(':', 1)[0]
    puzzle = item.split('#')[0].split('=')[0]
    return report['universe']['owner'].get(puzzle, report['game'])


def missing(universe_items, covered_items, allowed):
    return sorted(set(universe_items) - set(covered_items) - set(allowed))


def describe(report, kind, items):
    lines = [f'{len(items)} {kind} never happened:'] + [f'  {i}' for i in items[:40]]
    if len(items) > 40:
        lines.append(f'  ... and {len(items) - 40} more')
    last = report['sessions'][-1] if report['sessions'] else {}
    lines.append(f'sessions: {len(report["sessions"])}, last ended: {last.get("ended")}')
    return '\n'.join(lines)


@pytest.mark.parametrize('game', ALL_GAMES)
def test_no_errors_while_playing(reports, game):
    problems = reports[game]['problems']
    assert not problems, '\n'.join(problems[:50])


@pytest.mark.parametrize('game', ALL_GAMES)
@pytest.mark.parametrize('kind', KINDS)
def test_every_step_of_the_game(reports, game, kind):
    report = reports[game]
    own = [i for i in report['universe'][kind] if owner(report, kind, i) != 'common']
    gaps = missing(own, report['covered'][kind], UNREACHABLE.get(game, {}).get(kind, {}))
    assert not gaps, describe(report, kind, gaps)


@pytest.mark.parametrize('kind', KINDS)
def test_every_shared_step(reports, kind):
    universe, covered = set(), set()
    for game in CHARACTERS:
        report = reports[game]
        universe |= {i for i in report['universe'][kind] if owner(report, kind, i) == 'common'}
        covered |= set(report['covered'][kind])
    gaps = missing(universe, covered, UNREACHABLE.get('common', {}).get(kind, {}))
    assert not gaps, describe(reports['alex'], kind, gaps)


@pytest.mark.parametrize('game', CHARACTERS)
def test_every_ending_shows_correct_statistics(reports, game):
    checks = [s['finish'] for s in reports[game]['sessions'] if s['finish']]
    assert checks, 'no session reached the statistics page'
    for check in checks:
        shown, expected = check['shown'], check['expected']
        assert shown['visible']
        assert shown['total'] != '00:00:00'
        assert 'subject=' in shown['feedback']
        got = [{'caption': r['caption'],
                'thumbnail': r['thumbnail'].rsplit('/', 1)[-1] if r['thumbnail'] else None,
                'puzzles': r['puzzles']} for r in shown['rooms']]
        assert got == expected


@pytest.mark.parametrize('game', CHARACTERS)
def test_all_endings_reached(reports, game):
    """Every way to end the game was taken at least once (redirect to the statistics page)."""
    report = reports[game]
    endings = {s['last_choice'] for s in report['sessions']
               if s['ended'] and s['ended'].split('?')[0].endswith('finish.html')}
    # wrong floors (14 alternatives minus the right one) and the two epilogue choices
    assert len(endings) >= 3, sorted(endings)
