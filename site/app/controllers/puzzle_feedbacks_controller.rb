class PuzzleFeedbacksController < ApplicationController
  before_action :entered_code?

  def like
    @game_event = GameEvent.find(params[:game_event_id])
    return if @game_event.blank?
    @puzzle_feedback = PuzzleFeedback.find_or_create_by(
      access_code_id: @access_code.id, game_event_id: params[:game_event_id], session_id: session[:session_id]
    )
    @puzzle_feedback.update(mark: 1)
    respond_to do |format|
      format.js
    end
  end

  def dislike
    @game_event = GameEvent.find(params[:game_event_id])
    return if @game_event.blank?
    @puzzle_feedback = PuzzleFeedback.find_or_create_by(
      access_code_id: @access_code.id, game_event_id: params[:game_event_id], session_id: session[:session_id]
    )
    @puzzle_feedback.update(mark: -1)
    respond_to do |format|
      format.js
    end
  end
end
