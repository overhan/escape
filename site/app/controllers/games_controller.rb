class GamesController < ApplicationController
  before_action :entered_code?, only: [:intro]

  def intro
    render layout: "intro"
  end

  def demo
    access_code = AccessCode.where(token: 'demo', game_id: 'demo').first_or_create
    access_code.increment!(:entered_times)
    session[:access_code] = access_code.token
    session[:game_id] = access_code.game_id
    redirect_to '/game'
  end
end
