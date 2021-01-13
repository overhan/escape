class GamesController < ApplicationController
  before_action :entered_code?, only: [:intro]

  def intro
    render layout: "intro"
  end

  def choose_game
  end
end
