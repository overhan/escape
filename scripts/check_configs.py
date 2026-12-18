"""Checks the game configs for broken references and missing files.

For each playable game (merged with its includes, like the game page does):
  * stages, scenes, objects, puzzles, procedures and audio keys that are
    referenced actually exist
  * `enter_code` actions use the correct answer of their puzzle
  * background images, audio files and statistics thumbnails exist on disk
  * every action and guard type is one the game understands
  * every stage can be reached from the first one

    docker compose run --rm tools python3 scripts/check_configs.py
Exit code 1 if anything is wrong.
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'docs', 'game')
CONFIGS = os.path.join(ROOT, 'configs')
GAMES = ['overhan_alex', 'overhan_john', 'overhan_emma', 'demo']
ARROWS = {'left', 'right', 'up', 'down'}
GLOBAL_AUDIO = {'wrong_code': ['wrong_code.mp3', 'wrong_code.ogg']}
ACTIONS = {
    'go_to_scene', 'enter_code', 'show_text', 'blocking_text', 'alternative', 'set_game_parameter',
    'set_variable', 'increment_variable', 'background_fade_tween', 'set_background_music',
    'background_music_tween', 'play_audio', 'stop_audio', 'grouped_actions', 'run_procedure',
    'delayed_actions', 'hide_interactive_elements', 'show_interactive_elements', 'redirect'}
GUARDS = {'variable', 'puzzle_solved', 'scene_visited', 'stage_loaded'}
ACTION_LISTS = ('load_actions', 'first_entry_actions', 'entry_actions', 'wrong_code_actions')


def load_merged(game_id):
    with open(os.path.join(CONFIGS, game_id + '.json'), encoding='utf-8') as f:
        config = json.load(f)
    puzzles = {}
    for include in config.pop('includes', []):
        with open(os.path.join(CONFIGS, include), encoding='utf-8') as f:
            included = json.load(f)
        puzzles.update(included['puzzles'])
        config['stages'] = config['stages'] + included['stages']
    puzzles.update(config['puzzles'])
    config['puzzles'] = puzzles
    return config


def answers(puzzle):
    """{answer: stage} for a puzzle in navkolo format."""
    if 'code' in puzzle:
        return {puzzle['code']: puzzle['stage']}
    return dict(puzzle.get('codes', {}))


def game_character(config):
    """The value the first stage gives the `character` variable (None for the demo)."""
    for a in config['stages'][0].get('load_actions', []):
        if a.get('type') == 'set_variable' and a.get('variable') == 'character':
            return a['value']
    return None


def ruled_out(guard, character):
    """True if the guard can never pass for this character (shared stages serve all three)."""
    if character is None or not guard:
        return False
    if 'and' in guard:
        return not guard.get('not') and any(ruled_out(g, character) for g in guard['and'])
    if guard.get('type') == 'variable' and guard.get('variable') == 'character':
        return (guard['value'] == character) == bool(guard.get('not'))
    return False


def iter_action_lists(stage, character=None):
    """Yields (where, [actions]) for every action list in a stage, nested ones included.
    Actions whose guard rules out this character are left out."""
    def nested(where, actions):
        actions = [a for a in actions if not (isinstance(a, dict) and ruled_out(a.get('guard'), character))]
        yield where, actions
        for a in actions:
            if not isinstance(a, dict):
                continue
            if a.get('type') in ('grouped_actions', 'delayed_actions', 'blocking_text'):
                yield from nested(where + '>' + a['type'], a.get('next', []))
            if a.get('type') == 'alternative':
                for i, alt in enumerate(a.get('alternatives', [])):
                    yield from nested(f'{where}>alternative[{i}]', alt)

    for key in ACTION_LISTS:
        if key in stage:
            yield from nested(f'stage {stage["id"]}.{key}', stage[key])
    for scene in stage.get('scenes', []):
        for key in ACTION_LISTS:
            if key in scene:
                yield from nested(f'scene {scene["id"]}.{key}', scene[key])
        for obj, actions in scene.get('interactive', {}).items():
            yield from nested(f'scene {scene["id"]}.interactive.{obj}', actions)
        for name, actions in scene.get('procedures', {}).items():
            yield from nested(f'scene {scene["id"]}.procedures.{name}', actions)


def iter_guards(guard):
    yield guard
    for g in guard.get('and', []):
        yield from iter_guards(g)


def check(game_id):
    errors, notes = [], []
    config = load_merged(game_id)
    stages = {}
    for stage in config['stages']:
        if stage['id'] in stages:
            errors.append(f'duplicate stage {stage["id"]}')
        stages[stage['id']] = stage
    scenes, objects, procedures = {}, set(ARROWS), set()
    audio = dict(GLOBAL_AUDIO)
    for stage in config['stages']:
        audio.update(stage.get('audio', {}))
        for scene in stage.get('scenes', []):
            if scene['id'] in scenes:
                errors.append(f'duplicate scene {scene["id"]}')
            scenes[scene['id']] = scene
            objects.update(o['id'] for o in scene.get('objects', []))
            procedures.update(scene.get('procedures', {}))
    puzzles = config['puzzles']

    # files on disk
    for scene in scenes.values():
        if not os.path.exists(os.path.join(ROOT, 'assets', 'background', scene['background'])):
            errors.append(f'scene {scene["id"]}: missing background {scene["background"]}')
    for key, files in audio.items():
        for name in files:
            if not os.path.exists(os.path.join(ROOT, 'assets', 'audio', name)):
                errors.append(f'audio {key}: missing file {name}')
    for pid, puzzle in puzzles.items():
        thumb = puzzle.get('statistics', {}).get('close_group', {}).get('thumbnail')
        if thumb and not os.path.exists(os.path.join(ROOT, 'assets', 'background', thumb)):
            errors.append(f'puzzle {pid}: missing thumbnail {thumb}')
        for stage_id in answers(puzzle).values():
            if stage_id not in stages:
                errors.append(f'puzzle {pid}: unknown stage {stage_id}')
        if not answers(puzzle):
            errors.append(f'puzzle {pid}: no answer')

    # scenes
    for scene in scenes.values():
        if 'puzzle' in scene and scene['puzzle'] not in puzzles:
            errors.append(f'scene {scene["id"]}: unknown puzzle {scene["puzzle"]}')
        for dep in scene.get('puzzle_depends_on', []):
            if dep not in puzzles:
                errors.append(f'scene {scene["id"]}: unknown puzzle_depends_on {dep}')
        for obj in scene.get('interactive', {}):
            if obj not in objects:
                errors.append(f'scene {scene["id"]}: unknown object {obj}')
        base = scene.get('interactive_inherit')
        if base and base not in scenes:
            errors.append(f'scene {scene["id"]}: unknown interactive_inherit {base}')
    # places: rooms the player moves between fade in (OverhanGame.changeScene)
    outside = {}
    for scene in scenes.values():
        if 'place' not in scene:
            errors.append(f'scene {scene["id"]}: no place (null: none, e.g. endings with their own fades)')
        place = scene.get('place')
        if not place:
            continue
        if outside.setdefault(place, bool(scene.get('outside'))) != bool(scene.get('outside')):
            errors.append(f'scene {scene["id"]}: place {place} is both inside and outside')

    # actions
    character = game_character(config)
    edges = {}  # stage -> stages it can load
    for stage in config['stages']:
        targets = edges.setdefault(stage['id'], set())
        for where, actions in iter_action_lists(stage, character):
            for i, a in enumerate(actions):
                t = a.get('type')
                if t not in ACTIONS:
                    errors.append(f'{where}: unknown action type {t}')
                for g in iter_guards(a.get('guard', {})) if 'guard' in a else []:
                    if 'type' in g and g['type'] not in GUARDS:
                        errors.append(f'{where}: unknown guard type {g["type"]}')
                    if g.get('type') == 'puzzle_solved' and g['puzzle'] not in puzzles:
                        errors.append(f'{where}: guard on unknown puzzle {g["puzzle"]}')
                    if g.get('type') == 'scene_visited' and g['scene'] not in scenes:
                        errors.append(f'{where}: guard on unknown scene {g["scene"]}')
                    if g.get('type') == 'stage_loaded' and g['stage'] not in stages:
                        errors.append(f'{where}: guard on unknown stage {g["stage"]}')
                if t == 'go_to_scene' and a['scene'] not in scenes:
                    errors.append(f'{where}: go_to_scene unknown scene {a["scene"]}')
                if t == 'run_procedure' and a['procedure'] not in procedures:
                    errors.append(f'{where}: unknown procedure {a["procedure"]}')
                for key in ('audio',):
                    if key in a and a[key] is not None and a[key] not in audio:
                        errors.append(f'{where}: {t} unknown audio {a[key]}')
                if t == 'enter_code':
                    puzzle = puzzles.get(a['puzzle'])
                    if puzzle is None:
                        errors.append(f'{where}: enter_code unknown puzzle {a["puzzle"]}')
                        continue
                    match = {k.upper(): v for k, v in answers(puzzle).items()}.get(a['code'].strip().upper())
                    if match is None:
                        errors.append(f'{where}: enter_code wrong answer for {a["puzzle"]}')
                    else:
                        targets.add(match)
                        target = stages.get(match, {})
                        sync = not target.get('scenes') and 'audio' not in target and target.get('load_actions')
                        if sync and i < len(actions) - 1:
                            notes.append(f'{where}: enter_code {a["puzzle"]} loads stage {match} at once, '
                                         f'before the {len(actions) - 1 - i} action(s) after it')
                if t == 'alternative' and len(a.get('alternatives', [])) != len(a.get('buttons', [])):
                    errors.append(f'{where}: alternative needs one button per alternative')
                if t == 'redirect' and a['url'].startswith('/'):
                    errors.append(f'{where}: absolute redirect {a["url"]} breaks on GitHub Pages')
    for scene in scenes.values():
        if 'puzzle' in scene:
            owner = next(s['id'] for s in config['stages'] if scene in s.get('scenes', []))
            edges[owner].update(answers(puzzles[scene['puzzle']]).values())

    # reachability from the first stage
    seen, todo = set(), [config['stages'][0]['id']]
    while todo:
        s = todo.pop()
        if s not in seen:
            seen.add(s)
            todo.extend(edges.get(s, ()))
    for s in stages:
        if s not in seen:
            errors.append(f'stage {s} cannot be reached from {config["stages"][0]["id"]}')
    return errors, notes


def main():
    failed = False
    for game_id in GAMES:
        errors, notes = check(game_id)
        print(f'{game_id}: {"OK" if not errors else str(len(errors)) + " problem(s)"}')
        for e in errors:
            print('  ERROR', e)
        for n in notes:
            print('  note ', n)
        failed = failed or bool(errors)
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
