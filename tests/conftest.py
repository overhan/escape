import os
import sys

# tests import each other (game_bot.py) and the config checker (scripts/)
sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'scripts'))
