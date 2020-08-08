class AccessCodesController < ApplicationController
  def new
  end

  def enter
    access_code = AccessCode.where(token: params[:access_code].downcase).first
    if access_code.nil?
      flash[:error] = "Sorry, your code was not found"
      redirect_to '/code'
      return
    end
    if !access_code.expired_at.nil?
      flash[:error] = "Sorry, your code has expired"
      redirect_to '/code'
      return
    end
    if access_code.present?
      access_code.increment!(:entered_times) if session[:access_code] != access_code.token
      session[:access_code] = access_code.token
      redirect_to '/choose_game'
      return
    end

    flash[:error] = "Something went wrong"
    redirect_to '/code'
  end
end
