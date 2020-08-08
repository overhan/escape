class GamesController < ApplicationController
  before_action :entered_code?
  before_action :get_games

  def index
  end

  def do_choose_game
    game = @games.find { |g| g["id"] == params[:game_id] }
    if game.nil?
      flash[:error] = "Sorry, the game was not found"
      redirect_to '/choose_game'
      return
    end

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
