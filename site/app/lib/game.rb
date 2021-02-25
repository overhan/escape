# frozen_string_literal: true

class Game
  def initialize(game_id, access_code, session_id)
    @game_id = game_id
    @access_code = access_code
    @game = nil
    @session_id = session_id
  end

  def enter_code(puzzle, code)
    puzzle = get_puzzle(puzzle)
    return if puzzle.nil?
    return get_stage(@access_code.ending_stage) if @access_code.ended_at.present? && puzzle['valid_after_ending'].nil?
    return if puzzle['code'].downcase != code.downcase && puzzle['alternative_codes'].nil?
    return if puzzle['code'].downcase != code.downcase && !puzzle['alternative_codes'].map(&:downcase).include?(code.downcase)

    stage = get_stage(puzzle['stage'])
    if stage.present? && puzzle['ending'].present? && @access_code.ended_at.nil? && @access_code.token != 'demo'
      @access_code.update(ended_at: Time.now, ending_stage: puzzle['stage'])
    end
    save_game_event(puzzle)
    stage
  end

  def get_hint(puzzle, n)
    puzzle = get_puzzle(puzzle)
    return if puzzle.nil?

    save_hint_event(puzzle, n)
    puzzle['hints'][n.to_i]
  end

  private

  def save_game_event(puzzle)
    if puzzle['code'].downcase == 'start'
      ge = GameEvent.find_or_create_by(
        event_name: 'close_group',
        caption: 'Start',
        group_name: 'start',
        access_code_id: @access_code.id
      )
      ge.update(session_id: @session_id) if ge.session_id.nil?
      return
    end

    if puzzle['statistics'].present?
      ge = GameEvent.find_or_create_by(
        event_name: 'puzzle_solved',
        caption: puzzle['statistics']['caption'],
        group_name: puzzle['statistics']['group'],
        access_code_id: @access_code.id
      )
      ge.update(session_id: @session_id) if ge.session_id.nil?
      if puzzle['statistics']['close_group'].present?
        ge = GameEvent.find_or_create_by(
          event_name: 'close_group',
          caption: puzzle['statistics']['close_group']['caption'] || puzzle['statistics']['caption'],
          group_name: puzzle['statistics']['group'],
          thumbnail: puzzle['statistics']['close_group']['thumbnail'],
          access_code_id: @access_code.id
        )
        ge.update(session_id: @session_id) if ge.session_id.nil?
      end
    end
  end

  def save_hint_event(puzzle, hint)
    if puzzle['statistics'].present?
      ge = GameEvent.find_or_create_by(
        event_name: 'hint_taken',
        caption: puzzle['statistics']['caption'],
        group_name: puzzle['statistics']['group'],
        hint_name: hint,
        access_code_id: @access_code.id
      )
      ge.update(session_id: @session_id) if ge.session_id.nil?
    end
  end

  def read_game
    game_file_path = "#{Rails.root.join(ENV['GAME_CONFIGS_PATH'])}/#{@game_id}.json"
    raise "Game with id #{@game_id} does not exist" unless File.exist?(game_file_path)

    @game = JSON.parse(File.read(game_file_path))
    read_includes
  end

  def get_puzzle(id)
    read_game if @game.nil?

    @game['puzzles'][id]
  end

  def get_stage(id)
    @game['stages'].find { |stage| stage['id'] == id }
  end

  def read_includes
    includes = @game['includes']
    return if includes.nil?

    initial_game_puzzles = @game['puzzles'].clone
    @game['puzzles'] = {}
    includes.each do |inc|
      inc_file_path = "#{Rails.root.join(ENV['GAME_CONFIGS_PATH'])}/#{inc}"
      raise "Include file #{inc} does not exist" unless File.exist?(inc_file_path)

      inc_config = JSON.parse(File.read(inc_file_path))
      @game['puzzles'] = @game['puzzles'].merge(inc_config['puzzles'])
      @game['stages'] = @game['stages'] + inc_config['stages']
    end
    @game['puzzles'] = @game['puzzles'].merge(initial_game_puzzles)
  end
end
