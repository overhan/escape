"""One-off conversion of the old engine's game configs to the navkolo 1.1.0 format.

Changes made:
  * puzzle `code` + `alternative_codes`  -> navkolo `codes` map {answer: stage}
  * `alternative` action {alternatives: [{caption, actions}]}
                                         -> {alternatives: [actions...], buttons: [captions...]}
  * scene `hide_code_input`              -> puzzle `hide_code_input`
  * `redirect` urls (/finish_game, /)    -> paths relative to game/index.html
  * statistics thumbnails /game/assets/background/x.jpeg -> x.jpeg
    (the stats page adds the backgrounds folder itself)
  * the `start` puzzle and `valid_after_ending` flags are removed: navkolo starts
    with the first stage, and endings are no longer enforced by a server.

Everything else (statistics, ending, fade colours, message audio, includes) is kept
and handled by docs/game/js/overhan_game.js.

    docker compose run --rm tools python3 scripts/convert_configs.py docs/game/configs
"""
import glob
import json
import os
import re
import sys

NUM = '@@NUM@@'
REDIRECTS = {'/finish_game': '../finish.html', '/': '../'}
THUMB_PREFIX = '/game/assets/background/'


def load(path):
    # Keep numbers exactly as written (e.g. 0.0730) so the diff only shows real changes.
    with open(path, encoding='utf-8') as f:
        return json.load(f, parse_float=lambda s: NUM + s, parse_int=lambda s: NUM + s)


def dump(path, data):
    text = json.dumps(data, indent=4, ensure_ascii=False)
    text = re.sub(r'"' + NUM + r'([^"]+)"', r'\1', text)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def walk_actions(node, fn):
    if isinstance(node, dict):
        if isinstance(node.get('type'), str):
            fn(node)
        for value in list(node.values()):
            walk_actions(value, fn)
    elif isinstance(node, list):
        for value in node:
            walk_actions(value, fn)


def convert(configs):
    """configs: {file name: config}. Converted in place; returns a change log."""
    log = []
    puzzle_owner = {}
    for name, cfg in configs.items():
        for pid in cfg.get('puzzles', {}):
            puzzle_owner.setdefault(pid, []).append(name)

    for name, cfg in configs.items():
        puzzles = cfg.get('puzzles', {})

        for pid, p in list(puzzles.items()):
            if 'alternative_codes' in p:
                codes = {p['code']: p['stage']}
                for alt in p.pop('alternative_codes'):
                    codes[alt] = p['stage']
                del p['code'], p['stage']
                # keep key order readable: codes first
                puzzles[pid] = {'codes': codes, **p}
                log.append(f'{name}: {pid}: alternative_codes -> codes')
            if p.pop('valid_after_ending', None) is not None:
                log.append(f'{name}: {pid}: removed valid_after_ending')
            close_group = p.get('statistics', {}).get('close_group', {})
            thumb = close_group.get('thumbnail', '')
            if thumb.startswith(THUMB_PREFIX):
                close_group['thumbnail'] = thumb[len(THUMB_PREFIX):]
                log.append(f'{name}: {pid}: thumbnail -> {close_group["thumbnail"]}')
        if puzzles.get('start', {}).get('code') == 'start':
            del puzzles['start']
            log.append(f'{name}: removed start puzzle')

        for stage in cfg.get('stages', []):
            for scene in stage.get('scenes', []):
                if 'hide_code_input' in scene:
                    pid = scene['puzzle']
                    value = scene.pop('hide_code_input')
                    for owner in puzzle_owner[pid]:
                        configs[owner]['puzzles'][pid]['hide_code_input'] = value
                    log.append(f'{name}: scene {scene["id"]}: hide_code_input -> puzzle {pid}')

        def action(a):
            if a['type'] == 'alternative' and a['alternatives'] and isinstance(a['alternatives'][0], dict):
                alts = a['alternatives']
                a['alternatives'] = [alt['actions'] for alt in alts]
                a['buttons'] = [alt['caption'] for alt in alts]
                log.append(f'{name}: alternative "{a["text"][:30]}" -> buttons {a["buttons"]}')
            elif a['type'] == 'redirect' and a['url'] in REDIRECTS:
                log.append(f'{name}: redirect {a["url"]} -> {REDIRECTS[a["url"]]}')
                a['url'] = REDIRECTS[a['url']]
        walk_actions(cfg.get('stages', []), action)
    return log


def main(folder):
    paths = sorted(glob.glob(os.path.join(folder, '*.json')))
    configs = {os.path.basename(p): load(p) for p in paths}
    for line in convert(configs):
        print(line)
    for p in paths:
        dump(p, configs[os.path.basename(p)])


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'docs/game/configs')
