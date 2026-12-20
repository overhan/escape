"""docs/js/run_stats.js: how statistics are recorded and turned into room times.

    docker compose run --rm tools pytest -q tests/test_run_stats.py
Runs in a real browser with a controlled clock.
"""
import os
from urllib.parse import urljoin

import pytest
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get('BASE_URL', 'http://web/escape/')
START = 1_800_000_000_000  # ms


@pytest.fixture
def page():
    with sync_playwright() as p:
        browser = getattr(p, os.environ.get('BROWSER', 'chromium')).launch()
        page = browser.new_page()
        page.clock.install(time=START)
        page.goto(urljoin(BASE_URL, 'finish.html'))
        page.clock.pause_at(START + 10_000)  # time only moves with fast_forward from here
        page.evaluate('localStorage.clear()')
        yield page
        browser.close()


def puzzle(group, caption, close=None, thumbnail=None, ending=None):
    p = {'statistics': {'group': group, 'caption': caption}}
    if close is not None:
        p['statistics']['close_group'] = {'thumbnail': thumbnail}
        if close:
            p['statistics']['close_group']['caption'] = close
    if ending:
        p['ending'] = ending
    return p


def test_rooms_times_hints_and_ending(page):
    door = puzzle('cell', 'Tür', close='Zelle', thumbnail='cell.jpeg')
    colors = puzzle('colors', 'Bunte Steine', close='', thumbnail='colors.jpeg')
    page.evaluate("""([door, colors]) => {
        window.rec = new RunStats.RunRecorder('alex');
        window.p = {door, colors};
    }""", [door, colors])
    page.clock.fast_forward(90_000)
    page.evaluate("rec.hintTaken(p.door, 0); rec.hintTaken(p.door, 2); rec.hintTaken(p.door, 0)")
    page.clock.fast_forward(30_000)
    page.evaluate("rec.puzzleSolved(p.door)")           # room 1 after 2:00
    page.clock.fast_forward(15 * 60_000)
    page.evaluate("rec.puzzleSolved(p.door)")           # solving again changes nothing
    page.clock.fast_forward(5 * 60_000)
    page.evaluate("rec.puzzleSolved(p.colors)")         # room 2 after 20:00
    page.evaluate("rec.puzzleSolved({ending: 'Rebel'})")

    run = page.evaluate('RunStats.load()')
    assert run['character'] == 'alex'
    assert run['ending'] == 'Rebel'
    assert run['endedAt'] - run['startedAt'] == 1320_000

    summary = page.evaluate('RunStats.summarize(RunStats.load())')
    assert summary == {
        'rooms': [
            {'caption': 'Zelle', 'thumbnail': 'cell.jpeg', 'seconds': 120,
             'puzzles': [{'caption': 'Tür', 'hints': [0, 2]}]},
            {'caption': 'Bunte Steine', 'thumbnail': 'colors.jpeg', 'seconds': 1200,
             'puzzles': [{'caption': 'Bunte Steine', 'hints': []}]},
        ],
        'totalSeconds': 1320,
    }


def test_ending_is_kept_once(page):
    page.evaluate("""() => {
        const rec = new RunStats.RunRecorder('john');
        rec.puzzleSolved({ending: 'Wrong Floor'});
        rec.puzzleSolved({ending: 'Rebel'});
    }""")
    assert page.evaluate('RunStats.load().ending') == 'Wrong Floor'


def test_new_game_starts_a_new_run(page):
    page.evaluate("""() => {
        const rec = new RunStats.RunRecorder('emma');
        rec.puzzleSolved({statistics: {group: 'g', caption: 'c', close_group: {}}, ending: 'x'});
        new RunStats.RunRecorder('alex');
    }""")
    run = page.evaluate('RunStats.load()')
    assert run['character'] == 'alex'
    assert run['endedAt'] is None
    assert [e['group'] for e in run['events']] == ['start']
    # the finished run is kept for the statistics page
    assert page.evaluate('RunStats.loadFinished().character') == 'emma'


def test_puzzles_without_statistics_are_not_recorded(page):
    page.evaluate("""() => {
        const rec = new RunStats.RunRecorder('alex');
        rec.puzzleSolved({code: 'x'});
        rec.hintTaken({hints: ['a']}, 0);
    }""")
    assert len(page.evaluate('RunStats.load().events')) == 1


def test_no_rooms_without_finished_room(page):
    page.evaluate("new RunStats.RunRecorder('alex')")
    assert page.evaluate('RunStats.summarize(RunStats.load())') == {'rooms': [], 'totalSeconds': 0}


def test_storage_unavailable_does_not_break_the_game(page):
    page.evaluate("""() => {
        Object.defineProperty(window, 'localStorage', {get () { throw new Error('denied') }});
        const rec = new RunStats.RunRecorder('alex');
        rec.puzzleSolved({statistics: {group: 'g', caption: 'c'}});
    }""")
    assert page.evaluate('RunStats.load()') is None


@pytest.mark.parametrize('seconds,text', [(0, '00:00:00'), (59, '00:00:59'), (3661, '01:01:01'), (36000, '10:00:00')])
def test_format_seconds(page, seconds, text):
    assert page.evaluate(f'RunStats.formatSeconds({seconds})') == text


def test_statistics_page_shows_last_run(page):
    page.evaluate("""() => {
        const rec = new RunStats.RunRecorder('john');
        rec.hintTaken({statistics: {group: 'cell', caption: 'Tür'}}, 1);
        rec.puzzleSolved({statistics: {group: 'cell', caption: 'Tür', close_group: {caption: 'Zelle', thumbnail: 'john_cell.jpeg'}}});
        rec.puzzleSolved({ending: 'Rebel'});
    }""")
    page.clock.fast_forward(1000)
    page.reload()
    page.wait_for_selector('#run:not([hidden])')
    assert page.locator('.stat-row h5').inner_text().startswith('Zelle')
    assert page.locator('.stat-row .badge.active').all_inner_texts() == ['??']
    assert 'game/assets/background/john_cell.jpeg' in page.locator('.stat-row img').get_attribute('src')
    assert page.locator('#feedback-link').get_attribute('href').startswith('mailto:escapeoverhan@gmail.com?')
    assert 'John' in page.locator('#feedback-link').get_attribute('href')
    donation = page.locator('#donation a')
    assert donation.is_visible()
    assert donation.get_attribute('href').startswith('https://www.aktion-deutschland-hilft.de/')


def test_statistics_page_keeps_finished_run_after_new_game(page):
    page.evaluate("""() => {
        const rec = new RunStats.RunRecorder('john');
        rec.puzzleSolved({statistics: {group: 'cell', caption: 'Tür', close_group: {caption: 'Zelle', thumbnail: 'john_cell.jpeg'}}});
        rec.puzzleSolved({ending: 'Rebel'});
        new RunStats.RunRecorder('alex');
    }""")
    page.reload()
    page.wait_for_selector('#run:not([hidden])')
    assert page.locator('.stat-row h5').inner_text().startswith('Zelle')
    assert 'John' in page.locator('#feedback-link').get_attribute('href')
