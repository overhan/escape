(function () {
  const SELECTED = new Set()
  const CHARACTER_NAMES = { alex: 'alex', john: 'john', emma: 'emma', demo: 'demo' }

  const characterSelect = document.getElementById('character')
  const canvas = document.getElementById('map-canvas')

  async function fetchJson (url) {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Cannot load ' + url)
    return response.json()
  }

  async function loadMergedConfig (character) {
    const base = 'game/configs/'
    const fileName = character === 'demo' ? 'demo.json' : 'overhan_' + character + '.json'
    const config = await fetchJson(base + fileName)
    const includes = config.includes || []
    delete config.includes
    let puzzles = {}
    for (const include of includes) {
      const included = await fetchJson(base + include)
      puzzles = Object.assign(puzzles, included.puzzles)
      config.stages = config.stages.concat(included.stages)
    }
    config.puzzles = Object.assign(puzzles, config.puzzles)
    return config
  }

  function gameUrlForCharacter () {
    const character = new URLSearchParams(location.search).get('c')
    return CHARACTER_NAMES[character] || 'alex'
  }

  function ruledOutForCharacter (guard, character) {
    if (!guard) return false
    if (guard.and) {
      return guard.and.some(nested => ruledOutForCharacter(nested, character))
    }
    if (guard.type === 'variable' && guard.variable === 'character') {
      return (guard.value === character) === Boolean(guard.not)
    }
    return false
  }

  function collectAccessibleScenes (config, character) {
    const stages = new Map(config.stages.map(stage => [stage.id, stage]))
    const stageScenes = {}
    const sceneStages = {}
    const puzzleStages = collectPuzzleStages(config)
    for (const stage of config.stages) {
      stageScenes[stage.id] = (stage.scenes || []).map(scene => scene.id)
      for (const scene of stage.scenes || []) {
        if (!sceneStages[scene.id]) sceneStages[scene.id] = []
        sceneStages[scene.id].push(stage.id)
      }
    }

    const accessibleScenes = new Set()
    const queuedStages = new Set()
    const queuedScenes = new Set()

    function addStage (stageId) {
      if (!stageId || !stages.has(stageId) || queuedStages.has(stageId)) return
      queuedStages.add(stageId)
      walkStage(stages.get(stageId))
    }

    function addScene (sceneId) {
      if (!sceneId || !sceneStages[sceneId] || queuedScenes.has(sceneId)) return
      accessibleScenes.add(sceneId)
      queuedScenes.add(sceneId)
      for (const stageId of sceneStages[sceneId]) addStage(stageId)
      walkScene(sceneId)
    }

    function walkActions (actions) {
      if (!Array.isArray(actions)) return
      for (const action of actions) {
        if (action.guard && ruledOutForCharacter(action.guard, character)) continue
        if (action.type === 'go_to_scene') addScene(action.scene)
        if (action.type === 'enter_code') {
          const stageIds = action.stage
            ? [action.stage]
            : (action.puzzle ? (puzzleStages[action.puzzle] || []) : [])
          for (const stageId of stageIds) addStage(stageId)
        }
        if (action.type === 'grouped_actions' || action.type === 'delayed_actions') {
          walkActions(action.next)
        }
        if (action.type === 'alternative') {
          for (const alternative of action.alternatives || []) walkActions(alternative)
        }
        if (action.type === 'blocking_text') walkActions(action.next)
      }
    }

    function walkStage (stage) {
      walkActions(stage.load_actions)
    }

    function walkScene (sceneId) {
      for (const stageId of sceneStages[sceneId] || []) {
        const scene = stages.get(stageId).scenes.find(item => item.id === sceneId)
        if (!scene) continue
        if (scene.puzzle) {
          for (const destinationStageId of puzzleStages[scene.puzzle] || []) {
            addStage(destinationStageId)
          }
        }
        for (const key of ['first_entry_actions', 'entry_actions', 'wrong_code_actions']) {
          walkActions(scene[key])
        }
        for (const actions of Object.values(scene.interactive || {})) walkActions(actions)
        for (const actions of Object.values(scene.procedures || {})) walkActions(actions)
      }
    }

    if (config.stages[0]) addStage(config.stages[0].id)
    return accessibleScenes
  }

  let sharedScenesPromise
  async function getSharedScenes () {
    if (sharedScenesPromise) return sharedScenesPromise
    sharedScenesPromise = Promise.all(['alex', 'john', 'emma'].map(loadMergedConfig)).then(configs => {
      const sceneSets = configs.map(config => {
        const ids = new Set()
        for (const stage of config.stages) {
          for (const scene of stage.scenes || []) ids.add(scene.id)
        }
        return ids
      })
      return new Set([...sceneSets[0]].filter(id =>
        sceneSets[1].has(id) && sceneSets[2].has(id)))
    })
    return sharedScenesPromise
  }

  function collectPuzzleStages (config) {
    const puzzleStages = {}
    for (const [puzzleId, puzzle] of Object.entries(config.puzzles)) {
      puzzleStages[puzzleId] = []
      if (puzzle.stage) puzzleStages[puzzleId].push(puzzle.stage)
      for (const stageId of Object.values(puzzle.codes || {})) {
        if (stageId && !puzzleStages[puzzleId].includes(stageId)) puzzleStages[puzzleId].push(stageId)
      }
    }
    return puzzleStages
  }

  function collectDiscoveredStages (config, character) {
    const stages = new Map(config.stages.map(stage => [stage.id, stage]))
    const sceneStages = new Map()
    for (const stage of config.stages) {
      for (const scene of stage.scenes || []) {
        if (!sceneStages.has(scene.id)) sceneStages.set(scene.id, [])
        sceneStages.get(scene.id).push(stage.id)
      }
    }
    const puzzleStages = collectPuzzleStages(config)
    const discovered = []
    const queuedStages = new Set()
    const queuedScenes = new Set()

    function addStage (stageId) {
      if (!stageId || !stages.has(stageId) || queuedStages.has(stageId)) return
      queuedStages.add(stageId)
      const stage = stages.get(stageId)
      discovered.push(stage)
      walkActions(stage.load_actions)
      for (const scene of stage.scenes || []) walkScene(scene)
    }

    function addScene (sceneId) {
      if (!sceneId || queuedScenes.has(sceneId)) return
      queuedScenes.add(sceneId)
      for (const stageId of sceneStages.get(sceneId) || []) addStage(stageId)
    }

    function walkScene (scene) {
      if (scene.puzzle) {
        for (const stageId of puzzleStages[scene.puzzle] || []) addStage(stageId)
      }
      for (const key of ['first_entry_actions', 'entry_actions', 'wrong_code_actions']) {
        walkActions(scene[key])
      }
      for (const actions of Object.values(scene.interactive || {})) walkActions(actions)
      for (const actions of Object.values(scene.procedures || {})) walkActions(actions)
    }

    function walkActions (actions) {
      if (!Array.isArray(actions)) return
      for (const action of actions) {
        if (action.guard && ruledOutForCharacter(action.guard, character)) continue
        if (action.type === 'go_to_scene') addScene(action.scene)
        if (action.type === 'enter_code') {
          const stageIds = action.stage
            ? [action.stage]
            : (action.puzzle ? (puzzleStages[action.puzzle] || []) : [])
          for (const stageId of stageIds) addStage(stageId)
        }
        if (action.type === 'grouped_actions' || action.type === 'delayed_actions') {
          walkActions(action.next)
        }
        if (action.type === 'alternative') {
          for (const alternatives of action.alternatives || []) walkActions(alternatives)
        }
        if (action.type === 'blocking_text') walkActions(action.next)
      }
    }

    if (config.stages[0]) addStage(config.stages[0].id)
    return discovered
  }

  function collectSceneTargets (actions, character, stages, puzzleStages, seen = new Set()) {
    const targets = new Set()
    if (!Array.isArray(actions)) return targets
    for (const action of actions) {
      if (action.guard && ruledOutForCharacter(action.guard, character)) continue
      if (action.type === 'go_to_scene') targets.add(action.scene)
      if (action.type === 'enter_code') {
        const stageIds = action.stage
          ? [action.stage]
          : (action.puzzle ? (puzzleStages[action.puzzle] || []) : [])
        for (const stageId of stageIds) {
          if (seen.has(stageId)) continue
          seen.add(stageId)
          const nextStage = stages.get(stageId)
          if (nextStage) {
            for (const target of collectSceneTargets(nextStage.load_actions, character, stages, puzzleStages, seen)) {
              targets.add(target)
            }
            if (!nextStage.load_actions && (nextStage.scenes || []).length === 1) {
              targets.add(nextStage.scenes[0].id)
            }
          }
        }
      }
      if (action.type === 'grouped_actions' || action.type === 'delayed_actions') {
        for (const target of collectSceneTargets(action.next, character, stages, puzzleStages, seen)) targets.add(target)
      }
      if (action.type === 'alternative') {
        for (const alternatives of action.alternatives || []) {
          for (const target of collectSceneTargets(alternatives, character, stages, puzzleStages, seen)) targets.add(target)
        }
      }
      if (action.type === 'blocking_text') {
        for (const target of collectSceneTargets(action.next, character, stages, puzzleStages, seen)) targets.add(target)
      }
    }
    return targets
  }

  function collectGrayEdges (actions, source, character, edgeSet) {
    if (!Array.isArray(actions)) return
    for (const action of actions) {
      if (action.guard && ruledOutForCharacter(action.guard, character)) continue
      if (action.type === 'go_to_scene' && source) {
        edgeSet.add(JSON.stringify({ source, target: action.scene, kind: 'scene' }))
      }
      if (action.type === 'grouped_actions' || action.type === 'delayed_actions') {
        collectGrayEdges(action.next, source, character, edgeSet)
      }
      if (action.type === 'alternative') {
        for (const alternatives of action.alternatives || []) {
          collectGrayEdges(alternatives, source, character, edgeSet)
        }
      }
      if (action.type === 'blocking_text') {
        collectGrayEdges(action.next, source, character, edgeSet)
      }
    }
  }

  function collectEdges (config, character) {
    const stages = new Map(config.stages.map(stage => [stage.id, stage]))
    const puzzleStages = collectPuzzleStages(config)
    const edgeSet = new Set()

    for (const stage of config.stages) {
      for (const scene of stage.scenes || []) {
        for (const key of ['first_entry_actions', 'entry_actions', 'wrong_code_actions']) {
          collectGrayEdges(scene[key], scene.id, character, edgeSet)
        }
        for (const actions of Object.values(scene.interactive || {})) {
          collectGrayEdges(actions, scene.id, character, edgeSet)
        }
        for (const actions of Object.values(scene.procedures || {})) {
          collectGrayEdges(actions, scene.id, character, edgeSet)
        }
      }
    }

    for (const stage of config.stages) {
      for (const scene of stage.scenes || []) {
        if (scene.puzzle) {
          for (const stageId of puzzleStages[scene.puzzle] || []) {
            const destinationStage = stages.get(stageId)
            if (!destinationStage) continue
            let targets = collectSceneTargets(destinationStage.load_actions, character, stages, puzzleStages)
            if (!targets.size && (destinationStage.scenes || []).length === 1) {
              targets = new Set([destinationStage.scenes[0].id])
            }
            for (const target of targets) {
              edgeSet.add(JSON.stringify({ source: scene.id, target, kind: 'enter-code' }))
            }
          }
        }
      }
    }
    return Array.from(edgeSet, value => JSON.parse(value))
  }

  function mergeInheritedInteractions (config) {
    const scenes = {}
    for (const stage of config.stages) {
      for (const scene of stage.scenes || []) {
        scenes[scene.id] = scene
      }
    }
    for (const stage of config.stages) {
      for (const scene of stage.scenes || []) {
        if (scene.interactive_inherit) {
          const base = scenes[scene.interactive_inherit]
          scene.interactive = Object.assign({}, base.interactive || {}, scene.interactive || {})
        }
      }
    }
  }

  function bgUrl (scene) {
    if (/^https?:\/\//.test(scene.background)) return scene.background
    return 'game/assets/background/' + scene.background
  }

  async function render (config, character) {
    mergeInheritedInteractions(config)
    canvas.replaceChildren()
    SELECTED.clear()
    const accessibleScenes = collectAccessibleScenes(config, character)
    const sharedScenes = character === 'demo' ? new Set() : await getSharedScenes()

    const nodePositions = {}
    const columns = 4
    const nodeWidth = 220
    const nodeHeight = 150
    const columnGap = 40
    const rowGap = 48
    let y = 20
    const discoveredStages = collectDiscoveredStages(config, character)

    for (const stage of discoveredStages) {
      const scenes = (stage.scenes || []).filter(scene => accessibleScenes.has(scene.id))
      if (!scenes.length) continue
      const label = document.createElement('div')
      label.className = 'stage-label'
      label.style.left = '0'
      label.style.top = (y - 18) + 'px'
      label.textContent = stage.id
      canvas.appendChild(label)

      scenes.forEach((scene, index) => {
        const column = index % columns
        const row = Math.floor(index / columns)
        const x = 20 + column * (nodeWidth + columnGap)
        const top = y + row * (nodeHeight + 18)
        nodePositions[scene.id] = { x: x + nodeWidth / 2, y: top + nodeHeight / 2 }

        const node = document.createElement('div')
        node.className = 'scene-node'
        if (sharedScenes.has(scene.id)) node.classList.add('shared')
        node.dataset.sceneId = scene.id
        node.setAttribute('role', 'button')
        node.setAttribute('tabindex', '0')
        node.style.left = x + 'px'
        node.style.top = top + 'px'
        node.setAttribute('aria-label', 'Scene ' + scene.id)

        const image = document.createElement('img')
        image.src = bgUrl(scene)
        image.alt = ''
        const caption = document.createElement('span')
        caption.className = 'scene-caption'
        if (scene.puzzle) {
          const lock = document.createElement('span')
          lock.className = 'lock'
          lock.textContent = '🔒'
          caption.appendChild(lock)
        }
        const name = document.createElement('span')
        name.textContent = scene.id
        caption.appendChild(name)
        const copy = document.createElement('button')
        copy.type = 'button'
        copy.className = 'scene-copy'
        copy.setAttribute('aria-label', 'Copy scene ID ' + scene.id)
        copy.title = 'Copy scene ID'
        copy.innerHTML = '<i class="fas fa-copy" aria-hidden="true"></i>'
        copy.addEventListener('click', event => {
          event.stopPropagation()
          copySceneId(scene.id, copy)
        })
        caption.appendChild(copy)
        if (scene.fade_on_entry) {
          const fade = document.createElement('span')
          fade.className = 'fade-badge'
          fade.textContent = 'Fade'
          caption.appendChild(fade)
        }
        node.append(image, caption)
        node.addEventListener('click', () => {
          if (SELECTED.has(scene.id)) SELECTED.delete(scene.id)
          else SELECTED.add(scene.id)
          node.classList.toggle('selected', SELECTED.has(scene.id))
        })
        node.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            node.click()
          }
        })
        canvas.appendChild(node)
      })

      const rows = Math.ceil(scenes.length / columns)
      y += rows * (nodeHeight + 18) + rowGap
    }

    canvas.style.height = y + 'px'
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'transition-layer')
    svg.setAttribute('viewBox', '0 0 1100 ' + y)
    svg.innerHTML = '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#aaa"></path></marker></defs>'

    const edges = collectEdges(config, character)
    const edgeLines = new Map()
    for (const edge of edges) {
      const from = nodePositions[edge.source]
      const to = nodePositions[edge.target]
      if (!from || !to) continue
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
      line.setAttribute('class', 'transition-edge' + (edge.kind === 'enter-code' ? ' enter-code' : ''))
      line.dataset.source = edge.source
      line.dataset.target = edge.target
      line.setAttribute('x1', from.x)
      line.setAttribute('y1', from.y)
      line.setAttribute('x2', to.x)
      line.setAttribute('y2', to.y)
      svg.appendChild(line)
      if (!edgeLines.has(edge.source)) edgeLines.set(edge.source, [])
      edgeLines.get(edge.source).push({ edge, line })
    }
    canvas.insertBefore(svg, canvas.firstChild)

    const edgeLabels = []
    function clearOutgoingHighlight () {
      for (const entries of edgeLines.values()) {
        for (const entry of entries) entry.line.classList.remove('outgoing')
      }
      for (const label of edgeLabels) label.remove()
      edgeLabels.length = 0
    }

    function showOutgoingHighlight (sceneId) {
      clearOutgoingHighlight()
      const source = nodePositions[sceneId]
      if (!source) return
      const entries = edgeLines.get(sceneId) || []
      entries.forEach((entry, index) => {
        entry.line.classList.add('outgoing')
        const label = document.createElement('div')
        label.className = 'edge-label'
        label.textContent = entry.edge.target
        const target = nodePositions[entry.edge.target]
        if (!target) return
        const midpointX = (source.x + target.x) / 2
        const midpointY = (source.y + target.y) / 2
        const offsetY = index * 18
        const labelLeft = Math.min(1100 - 220, Math.max(4, midpointX - 105))
        const labelTop = Math.max(4, midpointY - 10 + offsetY)
        label.style.left = labelLeft + 'px'
        label.style.top = labelTop + 'px'
        label.style.transform = 'none'
        canvas.appendChild(label)
        edgeLabels.push(label)
      })
    }

    canvas.querySelectorAll('.scene-node').forEach(node => {
      const sceneId = node.dataset.sceneId
      node.addEventListener('mouseenter', () => showOutgoingHighlight(sceneId))
      node.addEventListener('mouseleave', clearOutgoingHighlight)
      node.addEventListener('focus', () => showOutgoingHighlight(sceneId))
      node.addEventListener('blur', clearOutgoingHighlight)
    })
  }

  async function loadCharacter (character) {
    characterSelect.value = character
    try {
      const config = await loadMergedConfig(character)
      await render(config, character)
    } catch (error) {
      canvas.textContent = 'The scene map could not be loaded.'
      console.error(error)
    }
  }

  async function copySceneId (sceneId, button) {
    let copied = false
    try {
      await navigator.clipboard.writeText(sceneId)
      copied = true
    } catch (_error) {
      const area = document.createElement('textarea')
      area.value = sceneId
      document.body.appendChild(area)
      area.select()
      copied = document.execCommand('copy')
      area.remove()
    }
    button.title = copied ? 'Copied' : 'Copy failed'
    button.setAttribute('aria-label', copied ? 'Scene ID copied' : 'Copy failed')
  }

  characterSelect.addEventListener('change', () => {
    const character = characterSelect.value
    const url = new URL(location.href)
    url.searchParams.set('c', character)
    history.replaceState({}, '', url)
    loadCharacter(character)
  })
  const initial = gameUrlForCharacter()
  loadCharacter(initial)
})()
