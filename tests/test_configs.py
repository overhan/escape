"""Game configs: references, files on disk, reachability (scripts/check_configs.py).

    docker compose run --rm tools pytest -q tests/test_configs.py
"""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'scripts'))
import check_configs  # noqa: E402


@pytest.mark.parametrize('game', check_configs.GAMES)
def test_config_is_consistent(game):
    errors, _ = check_configs.check(game)
    assert not errors, '\n'.join(errors)


@pytest.mark.parametrize('game', ['overhan_alex', 'overhan_john', 'overhan_emma'])
def test_gong_is_played_by_initial_stage(game):
    config = check_configs.load_merged(game)
    start = next(stage for stage in config['stages'] if stage['id'] == 'start')
    gong_load_actions = [
        action for action in start.get('load_actions', [])
        if action.get('type') == 'play_audio' and action.get('audio') == 'gong'
    ]
    assert len(gong_load_actions) == 1

    for stage in config['stages']:
        for scene in stage.get('scenes', []):
            gong_entry_actions = [
                action for action in scene.get('first_entry_actions', [])
                if action.get('type') == 'play_audio' and action.get('audio') == 'gong'
            ]
            assert not gong_entry_actions
