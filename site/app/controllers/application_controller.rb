class ApplicationController < ActionController::Base
  def entered_code?
    redirect_to '/code' and return if session[:access_code].nil?
    access_code = AccessCode.where(token: session[:access_code].downcase).first
    if access_code.nil? || access_code.expired_at.present?
      session[:access_code] = nil
      redirect_to '/code' and return
    end
  end
end
