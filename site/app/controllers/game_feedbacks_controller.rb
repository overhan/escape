class GameFeedbacksController < ApplicationController
  before_action :entered_code?

  def create
    @game_feedback = GameFeedback.find_or_create_by(access_code_id: @access_code.id, session_id: session[:session_id])
    @game_feedback.update(mark: params[:mark]) if params[:mark].present?
    respond_to do |format|
      format.js
    end
  end
end
