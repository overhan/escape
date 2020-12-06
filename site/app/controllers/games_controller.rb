class GamesController < ApplicationController
  before_action :entered_code?
  before_action :get_games

  def index
    render layout: "intro"
  end

  def do_choose_game
    game_id = params[:game_id]
    game_id = @access_code.game_id if @access_code.game_id.present?
    game = @games.find { |g| g["id"] == game_id }
    if game.nil?
      flash[:error] = "Entschuldigung, das Spiel wurde nicht gefunden"
      redirect_to '/choose_game'
      return
    end
    @access_code.update(game_id: game["id"])
    session[:game_id] = game["id"]
    session[:unlocked_stages] = [
      game["stages"][0]["id"]
    ]
    redirect_to '/game'
  end

  private

  def get_games
    @games = []
    Dir["#{Rails.root.join(ENV['GAME_CONFIGS_PATH'])}/*.json"].each do |json_file|
      @games << JSON.parse(File.read(json_file))
    end
  end
end
