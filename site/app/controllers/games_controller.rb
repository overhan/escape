class GamesController < ApplicationController
  before_action :entered_code?

  def index
    @games = []
    Dir["#{Rails.root.join('game_configs')}/*.json"].each do |json_file|
      @games << JSON.parse(File.read(json_file))
    end
  end

  def do_choose_game
    session[:game_id] = params[:game_id]
    redirect_to '/game'
  end
end
