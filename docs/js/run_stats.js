/*
 * Per-player statistics, kept only in this browser (localStorage).
 *
 * The game records events while it is played (see game/js/overhan_game.js):
 *   close_group   a room is finished: puzzles with statistics.close_group, plus "start"
 *   puzzle_solved a puzzle with `statistics` is solved
 *   hint_taken    a hint was opened on a puzzle with `statistics`
 * Each event is stored only the first time it happens in a run. Starting a new
 * game starts a new run. A finished run is also kept on its own, so starting another
 * game does not erase it: the stats page turns the last finished run into per-room times.
 */
(function () {
  const STORAGE_KEY = 'overhan-escape.last-run'
  const FINISHED_KEY = 'overhan-escape.last-finished-run'

  function save (run) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(run))
      if (run.endedAt !== null) {
        localStorage.setItem(FINISHED_KEY, JSON.stringify(run))
      }
    } catch (e) {
      // Storage can be unavailable (private mode, disabled); the game still works.
    }
  }

  function read (key) {
    try {
      return JSON.parse(localStorage.getItem(key))
    } catch (e) {
      return null
    }
  }

  /** The current (last started) run. */
  function load () {
    return read(STORAGE_KEY)
  }

  /** The last run that reached an ending, even if another game was started since. */
  function loadFinished () {
    return read(FINISHED_KEY)
  }

  function sameEvent (a, b) {
    return a.type === b.type && a.group === b.group && a.caption === b.caption &&
      a.hint === b.hint && a.thumbnail === b.thumbnail
  }

  class RunRecorder {
    constructor (character) {
      this.run = { character: character, startedAt: Date.now(), endedAt: null, ending: null, events: [] }
      this.add({ type: 'close_group', group: 'start', caption: 'Start' })
    }

    add (event) {
      if (this.run.events.some(e => sameEvent(e, event))) {
        return
      }
      this.run.events.push(Object.assign({ time: Date.now() }, event))
      save(this.run)
    }

    /** A correct answer was given to a puzzle (its config entry). */
    puzzleSolved (puzzleConfig) {
      const stats = puzzleConfig.statistics
      if (stats) {
        this.add({ type: 'puzzle_solved', group: stats.group, caption: stats.caption })
        if (stats.close_group) {
          this.add({
            type: 'close_group',
            group: stats.group,
            caption: stats.close_group.caption || stats.caption,
            thumbnail: stats.close_group.thumbnail
          })
        }
      }
      if (puzzleConfig.ending && this.run.endedAt === null) {
        this.run.endedAt = Date.now()
        this.run.ending = puzzleConfig.ending
        save(this.run)
      }
    }

    hintTaken (puzzleConfig, hintIndex) {
      const stats = puzzleConfig.statistics
      if (stats) {
        this.add({ type: 'hint_taken', group: stats.group, caption: stats.caption, hint: hintIndex })
      }
    }
  }

  /**
   * Turns a run into rooms: [{caption, thumbnail, seconds, puzzles: [{caption, hints: [0, 2]}]}].
   * A room's time is the time since the previous room was finished (the first since the start).
   */
  function summarize (run) {
    const events = run.events.slice().sort((a, b) => a.time - b.time)
    const groups = events.filter(e => e.type === 'close_group')
    const rooms = []
    for (let i = 1; i < groups.length; i++) {
      const group = groups[i]
      const puzzles = events
        .filter(e => e.type === 'puzzle_solved' && e.group === group.group)
        .map(p => ({
          caption: p.caption,
          hints: events
            .filter(e => e.type === 'hint_taken' && e.group === group.group && e.caption === p.caption)
            .map(e => e.hint)
        }))
      rooms.push({
        caption: group.caption,
        thumbnail: group.thumbnail,
        seconds: Math.round((group.time - groups[i - 1].time) / 1000),
        puzzles: puzzles
      })
    }
    const totalSeconds = groups.length > 1
      ? Math.round((groups[groups.length - 1].time - groups[0].time) / 1000)
      : 0
    return { rooms: rooms, totalSeconds: totalSeconds }
  }

  function formatSeconds (seconds) {
    const pad = n => String(n).padStart(2, '0')
    return pad(Math.floor(seconds / 3600)) + ':' + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60)
  }

  window.RunStats = { RunRecorder: RunRecorder, load: load, loadFinished: loadFinished, summarize: summarize, formatSeconds: formatSeconds }
})()
