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

    createMessageBox () {
      super.createMessageBox()

      const audio = document.createElement("audio")
      audio.id = "audio"
      audio.controls = true
      audio.style.width = "100%"
      audio.style.display = "none"

      const messageBox = document.getElementsByClassName('message_box')[0]
      messageBox.insertBefore(audio, messageBox.firstChild)

      // change long message scrolling to include buttons
      const messageArea = document.getElementById('message_area')
      messageArea.style.maxHeight = null
      messageArea.style.overflowY = null
      const messageBoxContent = document.getElementsByClassName('message_box_content')[0]
      messageBoxContent.style.maxHeight = (0.6 * this.gameHeight()) + 'px'
      messageBoxContent.style.overflowY = 'auto'
    }

    registerActionHandlers () {
      super.registerActionHandlers()
      this.actionHandlers.blocking_text = action => {
        const buttonName = 'button' in action ? action.button : this.gameParameters.defaultMessageBoxSingleButtonText
        this.showBlockingMessage(action.text, [action.next], [buttonName], action.audio)
      }
    }

    showBlockingMessage (text, alternativeActions, buttonNames, audio) {
      super.showBlockingMessage(text, alternativeActions, buttonNames)
      if (audio) {
        this.loadMessageAudio(audio)
      }
    }

    messageBoxButtonHandler (index, event) {
      this.stopAudioIfNeeded()
      super.messageBoxButtonHandler(index, event)
    }

    stopAudioIfNeeded () {
      let audio = document.getElementById('audio')
      if (audio.style.display != 'none') {
          audio.pause();
          while (audio.firstChild) {
              audio.removeChild(audio.firstChild);
          }
          audio.style.display = 'none';
      }
    }

    loadMessageAudio(audioUrls) {
      let audio = document.getElementById('audio')
      audio.style.display = ''
      for (let i = 0; i < audioUrls.length; i++) {
          let source = document.createElement('source')
          const url = audioUrls[i]
          source.src = url
          const file_extension = url.split('.').pop()
          if (file_extension == 'mp3') {
              source.type = 'audio/mpeg'
          }
          if (file_extension == 'ogg') {
              source.type = 'audio/ogg'
          }
          audio.appendChild(source)
      }
      audio.load()
    }
}
