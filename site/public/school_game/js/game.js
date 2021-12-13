class Game extends Navkolo.Game {
    constructor (gameConfigUrl) {
      super()
      super.loadGameConfig(gameConfigUrl)
    }

    defaultGameParameters () {
        const params = super.defaultGameParameters()
        params.defaultMessageBoxSingleButtonText = "Weiter"
        params.defaultWrongCodeActions = [
            {
              type: 'show_text',
              text: "Die Lösung ist leider falsch. Probiere es noch einmal."
            }
        ]
        return params
    }

    create () {
      super.create()
      document.getElementById('code_input').placeholder = "Lösung"
    }
}
