/*
 * Overhan Escape on top of navkolo 1.1.0 (https://github.com/andriikovalov/navkolo).
 *
 * Adds what the old engine and its Rails backend did that navkolo does not:
 *   - config `includes` (common_stages.json), merged when the game loads
 *   - German texts, the wrong-answer sound and a global `wrong_code` audio
 *   - audio inside messages (`audio` on show_text / blocking_text / alternative)
 *   - fade colour (`color` on background_fade_tween)
 *   - `stop_on_completion` on background_music_tween
 *   - per-player statistics (`statistics`, `ending` in puzzles), see ../js/run_stats.js
 *   - room transitions: the next room fades in after a correct answer (`transition` in puzzles)
 *   - optional scene fades: `fade_on_entry: true` fades on the first visit through Navkolo's visitedScenes
 */
(function () {
  const AUDIO_PATH = 'assets/audio/'
  const BACKGROUND_PATH = 'assets/background/'
  /** Fade-in of the next room after an answer typed by the player; `transition` on a puzzle overrides it. */
  const DEFAULT_TRANSITION = { color: '0x000000', duration: 1500 }
  const FIRST_ENTRY_FADE_DURATION = 300

  /** Loads a game config and merges its `includes` like the old server did. */
  async function loadGameConfig (url) {
    const base = url.slice(0, url.lastIndexOf('/') + 1)
    const fetchJson = async (u) => {
      const response = await fetch(u)
      if (!response.ok) {
        throw new Error('Cannot load ' + u + ': ' + response.status)
      }
      return response.json()
    }
    const config = await fetchJson(url)
    const includes = config.includes || []
    delete config.includes
    let puzzles = {}
    for (const include of includes) {
      const included = await fetchJson(base + include)
      puzzles = Object.assign(puzzles, included.puzzles)
      config.stages = config.stages.concat(included.stages)
    }
    // The game's own puzzles override included ones.
    config.puzzles = Object.assign(puzzles, config.puzzles)
    return config
  }

  function mimeType (url) {
    const extension = url.split('.').pop()
    return { mp3: 'audio/mpeg', ogg: 'audio/ogg' }[extension] || ''
  }

  class OverhanGame extends Navkolo.Game {
    /**
     * @param {Object} gameConfig merged navkolo game config
     * @param {Object} [recorder] RunStats.RunRecorder for games that keep statistics
     */
    constructor (gameConfig, recorder) {
      super(gameConfig)
      this.recorder = recorder || null
    }

    init () {
      super.init()
      /** Audio key -> list of URLs, for playing audio inside the message box. */
      this.audioUrls = {}
    }

    defaultGameParameters () {
      const parameters = super.defaultGameParameters()
      parameters.sceneBackgroundImagesPath = BACKGROUND_PATH
      parameters.audiosPath = AUDIO_PATH
      parameters.defaultMessageBoxSingleButtonText = 'Weiter'
      parameters.puzzleLockedByOtherPuzzleMessage = 'Löse erst das andere Rätsel'
      parameters.puzzleLockedByOtherPuzzlesMessage = 'Löse erst die anderen Rätsel'
      parameters.defaultWrongCodeActions = [{ type: 'show_text', text: "Falscher Code. Versuch's weiter!" }]
      parameters.defaultRediscoveredStageActions = [{ type: 'show_text', text: 'Nichts passiert.' }]
      return parameters
    }

    preload () {
      super.preload()
      // Used by every game (wrong answers and `play_audio wrong_code` in configs).
      this.preloadAudio({ wrong_code: ['wrong_code.mp3', 'wrong_code.ogg'] })
    }

    create () {
      this.createAudio({ audio: { wrong_code: null } })
      super.create()
      const input = document.getElementById('code_input')
      input.placeholder = 'Lösung'
      input.autocomplete = 'off'
    }

    // The old engine set every variable a stage mentions to false when the stage loaded; navkolo
    // leaves them undefined. Guards like {"variable": "shoes_taken", "value": false} need it.
    // Same lists as the old engine: top-level actions only, guard variables through "and".
    createStage (stage) {
      const variables = this.gameState.variables
      const guardVariables = guard => [
        ...('variable' in guard ? [guard.variable] : []),
        ...(guard.and || []).flatMap(guardVariables)
      ]
      const actions = [...(stage.load_actions || [])]
      for (const scene of stage.scenes || []) {
        for (const list of [...Object.values(scene.interactive || {}), ...Object.values(scene.procedures || {})]) {
          actions.push(...list)
        }
        actions.push(...(scene.first_entry_actions || []), ...(scene.entry_actions || []),
          ...(scene.wrong_code_actions || []))
      }
      for (const action of actions) {
        const names = [...('variable' in action ? [action.variable] : []), ...(action.guard ? guardVariables(action.guard) : [])]
        for (const name of names) {
          if (!(name in variables)) variables[name] = false
        }
      }
      super.createStage(stage)
    }

    preloadAudio (audio) {
      for (const audioKey in audio) {
        if (!(audioKey in this.audioUrls)) {
          this.audioUrls[audioKey] = audio[audioKey].map(fileName => this.getAudioUrl(fileName))
        }
      }
      super.preloadAudio(audio)
    }

    registerActionHandlers () {
      super.registerActionHandlers()

      // The old engine checked answers on the server, so the actions after an `enter_code`
      // ran before the answer's stage was loaded. The configs rely on that order, e.g.
      // floor_exit_door: [enter_code SERVICE_FLOOR_TO_OUTSIDE, go_to_scene way_to_steps if
      // outside_cells is loaded]. navkolo processes the answer at once, which would run the
      // second action too and go to a scene that is not loaded yet. Keep the old order.
      // Like the old engine, an open message is closed right away, not when the answer is processed
      // (that would close a message shown by the actions after it).
      this.actionHandlers.enter_code = action => {
        this.hideMessageIfOpen()
        setTimeout(() => {
          this.keepMessageOnce = true
          this.codeFromAction = true
          try {
            this.processCode(action.puzzle, action.code)
          } finally {
            this.codeFromAction = false
          }
        }, 0)
      }

      this.actionHandlers.show_text = action => {
        this.showText(action.text)
        this.playMessageAudio(action.audio)
      }
      this.actionHandlers.blocking_text = action => {
        const buttonName = 'button' in action ? action.button : this.gameParameters.defaultMessageBoxSingleButtonText
        this.showBlockingMessage(action.text, [action.next], [buttonName])
        this.playMessageAudio(action.audio)
      }
      this.actionHandlers.alternative = action => {
        this.showBlockingMessage(action.text, action.alternatives, action.buttons)
        this.playMessageAudio(action.audio)
      }

      this.actionHandlers.background_fade_tween = action => {
        if ('color' in action) {
          this.uiElements.fadeRectangle.setFillStyle(Number(action.color))
        }
        this.backgroundFadeTween(action.tween)
      }

      this.actionHandlers.background_music_tween = action => {
        const tween = Object.assign({}, action.tween)
        if (action.stop_on_completion) {
          const music = this.gameDescription.audio[this.gameState.backgroundAudioKey]
          tween.onComplete = () => music.stop()
        }
        this.backgroundAudioTween(tween)
      }
    }

    // --- Wrong answers, statistics -------------------------------------------------

    processWrongCode () {
      this.playAudio('wrong_code')
      super.processWrongCode()
    }

    processCorrectCode (puzzle, code, newStage) {
      const puzzleConfig = this.gameConfig.puzzles[puzzle]
      if (this.recorder) {
        this.recorder.puzzleSolved(puzzleConfig)
      }
      if (!this.gameState.loadedStages.has(newStage)) {
        // Set before the stage loads: its load_actions may change the scene right away.
        // Codes entered by config actions (doors, service codes) keep what is pending unless
        // their puzzle has its own `transition` (false: none).
        if ('transition' in puzzleConfig) {
          const transition = puzzleConfig.transition
          this.pendingTransition = transition ? Object.assign({}, DEFAULT_TRANSITION, transition) : null
        } else if (!this.codeFromAction) {
          this.pendingTransition = Object.assign({}, DEFAULT_TRANSITION)
        }
      }
      super.processCorrectCode(puzzle, code, newStage)
    }

    // --- Room transitions ----------------------------------------------------------
    // After a correct answer the next room fades in. Its scene often comes a bit later
    // (after a message button, or a delayed action), so the fade waits for the next scene
    // change. Clicking something in the room first means the answer did not lead to another
    // room (e.g. a text in the same room): then there is no fade.

    createFadeRectangle () {
      super.createFadeRectangle()
      // Above the config's own fades (background_fade_tween), so the two never fight.
      this.uiElements.transitionRectangle = this.add.rectangle(0, 0, this.gameWidth(), this.gameHeight(), 0x000000)
        .setAlpha(0)
        .setOrigin(0, 0)
        .setDepth(11)
    }

    changeScene (newSceneId) {
      const transition = this.pendingTransition
      const toOtherScene = newSceneId !== this.gameState.currentSceneId
      if (transition && toOtherScene) {
        this.pendingTransition = null
      }

      const destination = this.gameDescription.scenes[newSceneId]
      const firstEntry = !this.gameState.visitedScenes.has(newSceneId)
      const hasExplicitFade = this.actionListHasExplicitFade(this.actionListForCurrentTransition)
      const shouldFadeFirstEntry = toOtherScene && destination && destination.fade_on_entry &&
        firstEntry && !hasExplicitFade && !transition

      if (shouldFadeFirstEntry) {
        this.fadeThroughBlack(newSceneId)
      } else {
        super.changeScene(newSceneId)
      }
      if (transition && toOtherScene && !shouldFadeFirstEntry) {
        this.fadeInScene(transition)
      }
    }

    processActions (actions) {
      const previousActionList = this.actionListForCurrentTransition
      this.actionListForCurrentTransition = actions
      try {
        super.processActions(actions)
      } finally {
        this.actionListForCurrentTransition = previousActionList
      }
    }

    actionListHasExplicitFade (actions) {
      if (!Array.isArray(actions)) return false
      for (const action of actions) {
        if (action.guard && !this.checkGuard(action.guard)) continue
        if (action.type === 'background_fade_tween') return true
        if (action.type === 'grouped_actions' || action.type === 'delayed_actions') {
          if (this.actionListHasExplicitFade(action.next)) return true
        }
        if (action.type === 'blocking_text') {
          if (this.actionListHasExplicitFade(action.next)) return true
        }
        if (action.type === 'alternative') {
          for (const alternatives of action.alternatives || []) {
            if (this.actionListHasExplicitFade(alternatives)) return true
          }
        }
      }
      return false
    }

    fadeThroughBlack (newSceneId) {
      const rect = this.uiElements.transitionRectangle
      this.tweens.killTweensOf(rect)
      rect.setFillStyle(0x000000).setAlpha(0)
      this.tweens.add({
        targets: rect,
        alpha: 1,
        duration: FIRST_ENTRY_FADE_DURATION,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          super.changeScene(newSceneId)
          this.tweens.add({
            targets: rect,
            alpha: 0,
            duration: FIRST_ENTRY_FADE_DURATION,
            ease: 'Sine.easeInOut'
          })
        }
      })
    }

    fadeInScene (transition) {
      const rect = this.uiElements.transitionRectangle
      this.tweens.killTweensOf(rect)
      rect.setFillStyle(Number(transition.color)).setAlpha(1)
      this.tweens.add({ targets: rect, alpha: 0, duration: transition.duration, ease: 'Sine.easeInOut' })
    }

    objectClicked (objectName) {
      this.pendingTransition = null
      super.objectClicked(objectName)
    }

    hintButtonHandler (hintIndex) {
      if (this.recorder) {
        this.recorder.hintTaken(this.gameConfig.puzzles[this.currentScene().puzzle], hintIndex)
      }
      super.hintButtonHandler(hintIndex)
    }

    // --- Audio inside the message box ----------------------------------------------

    createMessageBox () {
      super.createMessageBox()
      const audio = document.createElement('audio')
      audio.id = 'message_audio'
      audio.controls = true
      audio.hidden = true
      const messageBox = this.uiElements.message.node.getElementsByClassName('message_box')[0] ||
        this.uiElements.message.node
      messageBox.insertBefore(audio, messageBox.firstChild)
    }

    playMessageAudio (audioKey) {
      this.stopMessageAudio()
      if (!audioKey) {
        return
      }
      const audio = document.getElementById('message_audio')
      for (const url of this.audioUrls[audioKey]) {
        const source = document.createElement('source')
        source.src = url
        source.type = mimeType(url)
        audio.appendChild(source)
      }
      audio.hidden = false
      audio.load()
      this.uiElements.message.updateSize()
    }

    stopMessageAudio () {
      const audio = document.getElementById('message_audio')
      if (!audio.hidden) {
        audio.pause()
        audio.replaceChildren()
        audio.hidden = true
      }
    }

    hideMessage () {
      this.stopMessageAudio()
      super.hideMessage()
    }

    hideMessageIfOpen () {
      if (this.keepMessageOnce) {
        // processCode() starts with this call; skip it once for a deferred enter_code
        this.keepMessageOnce = false
        return
      }
      super.hideMessageIfOpen()
    }

    messageBoxButtonHandler (index, event) {
      this.stopMessageAudio()
      super.messageBoxButtonHandler(index, event)
    }
  }

  window.Overhan = { OverhanGame: OverhanGame, loadGameConfig: loadGameConfig }
})()
