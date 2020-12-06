class AccessCodesController < ApplicationController
  def new
  end

  def enter
    access_code = AccessCode.where(token: params[:access_code].downcase).first
    if access_code.nil?
      flash[:error] = "Entschuldigung, Ihr Code wurde leider nicht gefunden"
      redirect_to '/code'
      return
    end
    if !access_code.expired_at.nil?
      flash[:error] = "Entschuldigung, Ihr Code ist abgelaufen"
      redirect_to '/code'
      return
    end
    if access_code.present?
      access_code.increment!(:entered_times) if session[:access_code] != access_code.token
      session[:access_code] = access_code.token
      if access_code.game_id.nil?
        redirect_to '/choose_game'
      else
        redirect_to "/do_choose_game?game_id=#{access_code.game_id}"
      end
      return
    end

    flash[:error] = "Etwas ist schief gelaufen"
    redirect_to '/code'
  end
end
