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
