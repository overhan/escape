"""The website around the game: every page and link, navigation into the game.

    docker compose run --rm tools pytest -q tests/test_site.py
"""
import json
import os
import re
import sys
from urllib.parse import urljoin, urlparse

import pytest
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'scripts'))
from check_configs import load_merged  # noqa: E402

BASE_URL = os.environ.get('BASE_URL', 'http://web/escape/')
NOISE = ('GL Driver Message', 'GPU stall due to ReadPixels', 'willReadFrequently')


@pytest.fixture(scope='module')
def browser():
    with sync_playwright() as p:
        b = getattr(p, os.environ.get('BROWSER', 'chromium')).launch()
        yield b
        b.close()


@pytest.fixture
def page(browser):
    context = browser.new_context(viewport={'width': 1366, 'height': 800})
    page = context.new_page()
    page.problems = []
    page.on('pageerror', lambda e: page.problems.append(f'pageerror: {e}'))
    page.on('console', lambda m: page.problems.append(f'console.{m.type}: {m.text}')
            if m.type in ('error', 'warning') and not any(n in m.text for n in NOISE) else None)
    page.on('response', lambda r: page.problems.append(f'http {r.status}: {r.url}') if r.status >= 400 else None)
    yield page
    context.close()


def wait_for_game(page):
    page.wait_for_function(
        '() => { const g = window.game; const s = g && g.scene && g.scene.scenes[0];'
        ' return !!(s && s.gameState && s.gameState.currentSceneId !== null); }', timeout=60000)


def test_root_redirects_to_site(page):
    page.goto(urljoin(BASE_URL, '/'))
    assert page.url == BASE_URL


def test_every_page_and_link(page):
    """Crawl from the home page: every internal page loads without errors, every link works."""
    todo, seen, checked_files = [BASE_URL], set(), set()
    while todo:
        url = todo.pop()
        if url in seen:
            continue
        seen.add(url)
        response = page.goto(url)
        assert response.ok, url
        if '/game/' in url or '/school_game/' in url:
            wait_for_game(page)
            continue
        if 'intro.html' in url:  # full-screen intro, no site header/footer (as before)
            expect(page.locator('#continue-button')).to_be_visible()
        else:
            expect(page.locator('header #logo')).to_be_visible()
            expect(page.get_by_role('contentinfo')).to_contain_text('Impressum')
        for href in page.eval_on_selector_all('a[href]', 'els => els.map(e => e.href)'):
            parsed = urlparse(href)
            if parsed.scheme not in ('http', 'https') or not href.startswith(BASE_URL):
                continue
            link = href.split('#')[0]
            if re.search(r'\.(pdf|jpe?g|png|mp3|ogg)$', parsed.path):
                if link not in checked_files:
                    checked_files.add(link)
                    assert page.request.get(link).ok, link
            else:
                todo.append(link)
    expected = {'', 'index.html', 'story.html', 'about.html', 'presse.html', 'impressum.html',
                'datenschutz.html', 'game/?c=demo', 'intro.html?c=alex', 'intro.html?c=john', 'intro.html?c=emma'}
    assert {u[len(BASE_URL):] for u in seen} >= expected
    assert len(checked_files) >= 3  # press PDFs
    assert not page.problems, page.problems


@pytest.mark.parametrize('character', ['alex', 'john', 'emma'])
def test_character_choice_leads_into_game(page, character):
    page.goto(BASE_URL)
    page.click(f'a.character[href="intro.html?c={character}"]')
    assert page.url.endswith(f'intro.html?c={character}')
    expect(page.locator('#intro-voice-audio')).to_be_visible()
    page.click('#continue-button')
    assert page.url.endswith(f'game/?c={character}')
    wait_for_game(page)
    variable = page.evaluate('window.game.scene.scenes[0].gameState.variables.character')
    assert variable == character
    assert not page.problems, page.problems


@pytest.mark.parametrize('path', ['game/', 'game/?c=nobody', 'intro.html', 'intro.html?c=demo'])
def test_unknown_character_goes_home(page, path):
    page.goto(urljoin(BASE_URL, path))
    page.wait_for_url(re.compile(r'/escape/(index\.html)?$'))


def test_scene_map(page):
    page.goto(urljoin(BASE_URL, 'map.html?c=alex'))
    expect(page.get_by_role('heading', name='Scene Map')).to_be_visible()
    expect(page.locator('.scene-node').first).to_be_visible()
    scene_ids = page.locator('.scene-node').evaluate_all("nodes => nodes.map(node => node.dataset.sceneId)")
    assert not any(scene_id in {
        'emma_private_room', 'emma_death_room', 'emma_death_trapdoor_closed',
        'john_private_room', 'john_death_room', 'john_death_door'
    } for scene_id in scene_ids)
    assert page.locator('.scene-node.shared').count() > 0
    copy_color = page.locator('.scene-copy').first.evaluate('(button) => getComputedStyle(button).color')
    assert copy_color in ('rgb(170, 170, 170)', 'rgba(170, 170, 170, 1)')
    puzzle_edge = page.locator('.transition-edge.enter-code[data-source="alex_box_closed"][data-target="alex_box_open"]')
    expect(puzzle_edge).to_have_count(1)
    assert page.locator('.transition-edge.enter-code[data-source="floor_cells"]').count() == 0
    gray_edge = page.locator('.transition-edge:not(.enter-code)[data-source="alex_box_open"][data-target="alex_box_empty"]')
    expect(gray_edge).to_have_count(1)
    gears_edge = page.locator('.transition-edge.enter-code[data-source="gears"][data-target="fanout_doors"]')
    expect(gears_edge).to_have_count(1)
    stage_labels = page.locator('.stage-label').evaluate_all("labels => labels.map(label => label.textContent)")
    assert stage_labels.index('start') < stage_labels.index('floor_cells')
    assert 'outside_cells' in stage_labels
    page.locator('.scene-node[data-scene-id="alex_box_open"]').hover()
    expect(page.locator('.edge-label')).to_contain_text('alex_box_empty')
    page.locator('.scene-node').first.click()
    expect(page.locator('.scene-node.selected')).to_have_count(1)
    assert not page.problems, page.problems


def test_school_game_starts(page):
    page.goto(urljoin(BASE_URL, 'school_game/'))
    wait_for_game(page)
    assert not page.problems, page.problems


def test_statistics_page_without_a_finished_game(page):
    page.goto(urljoin(BASE_URL, 'finish.html'))
    page.evaluate('localStorage.clear()')
    page.reload()
    expect(page.locator('#no-run')).to_be_visible()
    expect(page.locator('#run')).to_be_hidden()


def test_mobile_menu(browser):
    context = browser.new_context(viewport={'width': 375, 'height': 700})
    page = context.new_page()
    page.goto(BASE_URL)
    menu = page.locator('#navbar-nav')
    expect(menu).to_be_hidden()
    page.click('.navbar-toggler')
    expect(menu).to_be_visible()
    page.click('#navbar-nav >> text=Die Story')
    assert page.url.endswith('story.html')
    context.close()


@pytest.mark.parametrize('config', ['overhan_alex', 'overhan_john', 'overhan_emma', 'demo'])
def test_game_merges_includes_like_the_checker(page, config):
    """The game page's include merging (JS) gives the same config the checker (Python) checks."""
    page.goto(urljoin(BASE_URL, 'game/?c=demo'))
    wait_for_game(page)
    merged = page.evaluate(f"Overhan.loadGameConfig('configs/{config}.json')")
    expected = load_merged(config)
    assert json.dumps(merged, sort_keys=True) == json.dumps(expected, sort_keys=True)
