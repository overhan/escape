class GamesController < ApplicationController
  before_action :entered_code?, only: [:intro, :finish, :send_feedback]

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

  def finish
    redirect_to '/' and return if @access_code.ended_at.nil?

    @discount = @access_code.generated_discount
    if @discount.nil?
      @discount = Discount.create(token: random_token)
      @access_code.update(generated_discount_id: @discount.id)
    end
    @stat_groups = @access_code.game_events.where(event_name: 'close_group')
    render layout: "wix"
  end

  def send_feedback
    if params[:feedback_text].present?
      FeedbackMailer.feedback_email(@access_code, params[:feedback_text], params[:feedback_email], params[:feedback_source]).deliver_now
      flash[:notice] = 'Vielen Dank für dein Feedback'
    end
    redirect_to '/finish_game'
  end

  private

  def random_token
    random_code = UserFriendlySecureRandom.friendly_urlsafe_base64(6)
    if Discount.where(token: random_code).count != 0
      Rails.logger.info('Doscount token collision. Generating new token')
      random_token
    else
      random_code
    end
  end
end
