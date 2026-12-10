/*
 * Test-only instrumentation for navkolo games, injected by tests/game_bot.py
 * with page.add_init_script() before any page script runs. Never shipped.
 *
 * window.__covConfig = {shared: [stage ids from included files], game: 'alex', globalCovered: {...}}
 * must be set before this file runs (game_bot.py prepends it).
 *
 * It patches Navkolo.Game.prototype as soon as navkolo defines it, so it works for
 * every subclass (OverhanGame, the school game). It records:
 *   actions  every config action that ran (its guard passed)
 *   buttons  every message button pressed: "<action id>#<button index>"
 *   wrong    puzzles where a wrong answer was entered
 *   hints    "<puzzle>#<hint index>" opened
 *   answers  "<puzzle>=<ANSWER>" accepted
 * and offers window.__bot.state(): what is on screen and what is still uncovered.
 */
(() => {
  const cfg = window.__covConfig || { shared: [], game: '', globalCovered: {} }
  const shared = new Set(cfg.shared)
  const cov = window.__cov = {
    actions: new Set(), buttons: new Set(), wrong: new Set(), hints: new Set(), answers: new Set(),
    solvedOrder: [], hintLog: [], lastBlocking: null, universe: null
  }
  const known = {}
  for (const kind of ['actions', 'buttons', 'wrong', 'hints', 'answers']) {
    known[kind] = new Set((cfg.globalCovered || {})[kind] || [])
  }
  const isCovered = (kind, id) => cov[kind].has(id) || known[kind].has(id)
  // scenes seen in an earlier session are no work (else every session walks everywhere again)
  const knownScenes = new Set(cfg.coveredScenes || [])

  // ---- ids for every action in the config -----------------------------------
  const ACTION_LISTS = ['load_actions', 'first_entry_actions', 'entry_actions', 'wrong_code_actions']

  function tag (action, id, universe) {
    if (!action || typeof action !== 'object' || typeof action.type !== 'string') return
    Object.defineProperty(action, '__cov', { value: id, enumerable: false, configurable: true })
    universe.actions.push(id)
    if (action.type === 'blocking_text') {
      universe.buttons.push(id + '#0')
      tagList(action.next || [], id + '>next', universe)
    } else if (action.type === 'alternative') {
      (action.alternatives || []).forEach((alt, i) => {
        universe.buttons.push(id + '#' + i)
        tagList(alt, id + '>alt' + i, universe)
      })
    } else if (action.type === 'grouped_actions' || action.type === 'delayed_actions') {
      tagList(action.next || [], id + '>next', universe)
    }
  }

  function tagList (list, prefix, universe) {
    list.forEach((a, i) => tag(a, prefix + '[' + i + ']', universe))
  }

  function buildUniverse (game) {
    const universe = { actions: [], buttons: [], wrong: [], hints: [], answers: [], scenes: [], stages: [], owner: {} }
    const puzzleScenes = {}
    for (const stage of game.gameConfig.stages) {
      const owner = shared.has(stage.id) ? 'common' : cfg.game
      universe.stages.push(owner + ':' + stage.id)
      const p = owner + ':' + stage.id
      for (const key of ACTION_LISTS) tagList(stage[key] || [], p + '.' + key, universe)
      for (const scene of stage.scenes || []) {
        universe.scenes.push(owner + ':' + scene.id)
        for (const key of ACTION_LISTS) tagList(scene[key] || [], p + '/' + scene.id + '.' + key, universe)
        for (const obj in scene.interactive || {}) tagList(scene.interactive[obj], p + '/' + scene.id + '.click.' + obj, universe)
        for (const proc in scene.procedures || {}) tagList(scene.procedures[proc], p + '/' + scene.id + '.proc.' + proc, universe)
        if (scene.puzzle) (puzzleScenes[scene.puzzle] = puzzleScenes[scene.puzzle] || []).push({ shared: owner === 'common' })
      }
    }
    // Puzzles a player can type into: wrong answer, every hint, every accepted answer.
    for (const pid in puzzleScenes) {
      const pc = game.gameConfig.puzzles[pid]
      if (!pc) continue
      const owner = puzzleScenes[pid].every(s => s.shared) ? 'common' : cfg.game
      universe.owner[pid] = owner
      ;(pc.hints || []).forEach((_, i) => universe.hints.push(pid + '#' + i))
      if (!pc.hide_code_input) {
        universe.wrong.push(pid)
        const answers = 'code' in pc ? [pc.code] : Object.keys(pc.codes || {})
        for (const a of answers) universe.answers.push(pid + '=' + a.toUpperCase())
      }
    }
    return universe
  }

  // ---- patching ------------------------------------------------------------
  function patch (Game) {
    const P = Game.prototype
    if (P.__covPatched) return
    P.__covPatched = true

    const create = P.create
    P.create = function () {
      create.apply(this, arguments)
      cov.universe = buildUniverse(this)
      window.__covGame = this
    }

    const processAction = P.processAction
    P.processAction = function (action) {
      if (action && action.__cov && (!('guard' in action) || this.checkGuard(action.guard))) {
        cov.actions.add(action.__cov)
        if (action.type === 'alternative' || action.type === 'blocking_text') cov.lastBlocking = action.__cov
        // The page is about to be replaced, possibly by another site: hand the coverage to the test now.
        if (action.type === 'redirect' && window.__covPush) window.__covPush(JSON.stringify(window.__bot.coverage()))
      }
      return processAction.call(this, action)
    }

    const buttonHandler = P.messageBoxButtonHandler
    P.messageBoxButtonHandler = function (index, event) {
      if (cov.lastBlocking) cov.buttons.add(cov.lastBlocking + '#' + index)
      return buttonHandler.call(this, index, event)
    }

    const wrong = P.processWrongCode
    P.processWrongCode = function () {
      const scene = this.currentScene()
      if (scene && scene.puzzle) cov.wrong.add(scene.puzzle)
      return wrong.apply(this, arguments)
    }

    const correct = P.processCorrectCode
    P.processCorrectCode = function (puzzle, code, newStage) {
      const pc = this.gameConfig.puzzles[puzzle]
      const answers = 'code' in pc ? [pc.code] : Object.keys(pc.codes || {})
      const matched = answers.find(a => this.compareCode(code, a))
      if (matched !== undefined) cov.answers.add(puzzle + '=' + matched.toUpperCase())
      if (!this.gameState.loadedStages.has(newStage)) cov.solvedOrder.push(puzzle)
      return correct.apply(this, arguments)
    }

    const hint = P.hintButtonHandler
    P.hintButtonHandler = function (hintIndex) {
      const puzzle = this.currentScene().puzzle
      cov.hints.add(puzzle + '#' + hintIndex)
      cov.hintLog.push([puzzle, hintIndex])
      return hint.apply(this, arguments)
    }
  }

  // window.Navkolo = {} is assigned first, then .Game is set on it: trap both.
  let navkolo
  Object.defineProperty(window, 'Navkolo', {
    configurable: true,
    get: () => navkolo,
    set: (value) => {
      navkolo = value
      let game = value.Game
      if (game) patch(game)
      Object.defineProperty(value, 'Game', {
        configurable: true,
        enumerable: true,
        get: () => game,
        set: (g) => { game = g; patch(g) }
      })
    }
  })

  // ---- the bot's view of the game ------------------------------------------
  function passing (s, actions) {
    return actions.filter(a => !('guard' in a) || s.checkGuard(a.guard))
  }

  /** Uncovered actions that would run if this interaction list ran now (nested guards included). */
  function uncoveredNow (s, actions, depth = 0) {
    let n = 0
    for (const a of passing(s, actions)) {
      if (a.__cov && !isCovered('actions', a.__cov)) n++
      // a message whose buttons were not all pressed yet is work too
      if (a.__cov && a.type === 'blocking_text' && !isCovered('buttons', a.__cov + '#0')) n++
      if (a.__cov && a.type === 'alternative') {
        n += (a.alternatives || []).filter((_, i) => !isCovered('buttons', a.__cov + '#' + i)).length
      }
      if (depth < 3 && (a.type === 'grouped_actions')) n += uncoveredNow(s, a.next || [], depth + 1)
      if (depth < 3 && a.type === 'run_procedure') n += uncoveredNow(s, s.gameDescription.procedures[a.procedure] || [], depth + 1)
    }
    return n
  }

  /** Scenes this interaction list would go to now. */
  function targetsNow (s, actions, depth = 0) {
    const out = []
    for (const a of passing(s, actions)) {
      if (a.type === 'go_to_scene') out.push(a.scene)
      if (depth < 3 && a.type === 'grouped_actions') out.push(...targetsNow(s, a.next || [], depth + 1))
      if (depth < 3 && a.type === 'run_procedure') out.push(...targetsNow(s, s.gameDescription.procedures[a.procedure] || [], depth + 1))
    }
    return out
  }

  function puzzleWork (s, scene) {
    if (!scene || !scene.puzzle) return 0
    const pid = scene.puzzle
    const pc = s.gameConfig.puzzles[pid]
    if (pid in s.gameState.correctAnswers || !s.currentPuzzleUnlockedFor(scene) || pc.hide_code_input) {
      // hints can be opened even with a hidden input
      if (pc.hide_code_input && !(pid in s.gameState.correctAnswers)) {
        return (pc.hints || []).some((_, i) => !isCovered('hints', pid + '#' + i)) ? 1 : 0
      }
      return 0
    }
    return 2 // an unsolved, unlocked puzzle is always worth going to (progress)
  }

  /** A guard that only passes for another character (shared stages serve all three). */
  function otherCharacter (s, guard) {
    if (!guard) return false
    if (guard.and) return guard.and.some(g => otherCharacter(s, g))
    return guard.type === 'variable' && guard.variable === 'character' && !guard.not &&
      guard.value !== s.gameState.variables.character
  }

  /** Clicks in the current stage no session has run yet; some need the scenes visited in a certain order. */
  function stageLeft (s, sceneId) {
    const stage = s.gameConfig.stages.find(st => (st.scenes || []).some(sc => sc.id === sceneId))
    let n = 0
    for (const sc of (stage && stage.scenes) || []) {
      for (const obj in sc.interactive || {}) {
        for (const a of sc.interactive[obj]) {
          if (a.__cov && !isCovered('actions', a.__cov) && !otherCharacter(s, a.guard)) n++
        }
      }
    }
    return { stage: stage ? stage.id : null, left: n }
  }

  function sceneWork (s, sceneId, withPuzzle = true) {
    const scene = s.gameDescription.scenes[sceneId]
    if (!scene) return 0
    let work = s.gameState.visitedScenes.has(sceneId) || knownScenes.has(sceneId) ? 0 : 1
    for (const obj in scene.interactive || {}) work += uncoveredNow(s, scene.interactive[obj])
    return work + (withPuzzle ? puzzleWork(s, scene) : 0)
  }

  // An ending replaces the page (redirect): keep this page's coverage for the test to read.
  window.addEventListener('pagehide', () => {
    if (window.__covGame) sessionStorage.setItem('__cov_last', JSON.stringify(window.__bot.coverage()))
  })

  window.__bot = {
    state () {
      const g = (window.Navkolo && Navkolo.game) || window.game
      const s = window.__covGame
      if (!g || !s || !s.gameState || s.gameState.currentSceneId === null || !s.uiElements.loading) return { ready: false }
      if (!s.currentPuzzleUnlockedFor) {
        s.currentPuzzleUnlockedFor = function (scene) {
          return (scene.puzzle_depends_on || []).every(p => p in this.gameState.correctAnswers)
        }
      }
      const rect = g.canvas.getBoundingClientRect()
      const k = rect.width / s.gameWidth()
      const cur = s.currentScene()
      const curId = s.gameState.currentSceneId
      if (!cur) return { ready: false } // between scenes

      const objects = []
      for (const name in cur.interactive || {}) {
        const o = s.gameDescription.objects[name]
        if (o && o.visible) {
          objects.push({
            name,
            x: rect.left + o.x * k,
            y: rect.top + o.y * k,
            uncovered: uncoveredNow(s, cur.interactive[name]),
            targets: targetsNow(s, cur.interactive[name])
          })
        }
      }

      // Shortest path (by clicks) to the nearest other scene with work, using what is clickable now.
      // sideRoute: the nearest one with work other than its puzzle. The bot takes it before
      // answering here, since an answer can load the next stage and leave this one behind.
      let route = null
      let sideRoute = null
      const seen = new Set([curId])
      let frontier = objects.filter(o => o.targets.length).map(o => ({ first: o.name, scene: o.targets[0] }))
      while (frontier.length && !(route && sideRoute)) {
        const next = []
        for (const step of frontier) {
          if (seen.has(step.scene)) continue
          seen.add(step.scene)
          if (!sideRoute && sceneWork(s, step.scene, false) > 0) sideRoute = { first: step.first, to: step.scene }
          if (!route && sceneWork(s, step.scene) > 0) route = { first: step.first, to: step.scene }
          const sc = s.gameDescription.scenes[step.scene]
          for (const obj in (sc && sc.interactive) || {}) {
            for (const t of targetsNow(s, sc.interactive[obj])) next.push({ first: step.first, scene: t })
          }
        }
        frontier = next
      }

      const msg = s.uiElements.message
      const buttons = []
      if (msg.visible && s.gameState.nextActions) {
        const bs = document.getElementById('message_box_button_container').getElementsByTagName('button')
        for (let i = 0; i < bs.length; i++) {
          const b = bs[i]
          if (b.hidden) continue
          const r = b.getBoundingClientRect()
          const key = cov.lastBlocking + '#' + i
          buttons.push({
            index: i, key, text: b.innerText, x: r.left + r.width / 2, y: r.top + r.height / 2,
            covered: isCovered('buttons', key),
            work: uncoveredNow(s, s.gameState.nextActions[i] || [])
          })
        }
      }

      let puzzle = null
      if (cur.puzzle && s.uiElements.input.visible) {
        const pid = cur.puzzle
        const pc = s.gameConfig.puzzles[pid]
        const inp = document.getElementById('code_input')
        const answers = 'code' in pc ? [pc.code] : Object.keys(pc.codes || {})
        const hintButtons = []
        const hb = document.getElementById('code_form').getElementsByTagName('button')
        for (let i = 0; i < hb.length; i++) {
          if (hb[i].hidden || hb[i].disabled) continue
          const r = hb[i].getBoundingClientRect()
          hintButtons.push({ index: i, x: r.left + r.width / 2, y: r.top + r.height / 2, covered: isCovered('hints', pid + '#' + i) })
        }
        puzzle = {
          id: pid,
          solved: pid in s.gameState.correctAnswers,
          disabled: inp.disabled,
          hidden: inp.hidden,
          wrongCovered: isCovered('wrong', pid),
          answers: answers.map(a => ({ answer: a, covered: isCovered('answers', pid + '=' + a.toUpperCase()) })),
          hintButtons
        }
      }

      return {
        ready: true,
        progress: cov.actions.size + cov.buttons.size + cov.wrong.size + cov.hints.size +
          cov.answers.size + s.gameState.visitedScenes.size,
        loading: s.uiElements.loading.visible,
        canvas: { x: rect.left + 10, y: rect.top + 10 },
        scene: curId,
        objects,
        route,
        sideRoute,
        stageLeft: stageLeft(s, curId),
        buttons,
        message: msg.visible ? document.getElementById('message').innerText.slice(0, 60) : null,
        puzzle
      }
    },

    coverage () {
      return {
        actions: [...cov.actions], buttons: [...cov.buttons], wrong: [...cov.wrong],
        hints: [...cov.hints], answers: [...cov.answers],
        scenes: window.__covGame ? [...window.__covGame.gameState.visitedScenes] : [],
        stages: window.__covGame ? [...window.__covGame.gameState.loadedStages] : [],
        solvedOrder: cov.solvedOrder, hintLog: cov.hintLog, universe: cov.universe
      }
    }
  }
})()
