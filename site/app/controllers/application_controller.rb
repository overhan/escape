class ApplicationController < ActionController::Base
  before_action :http_authenticate

  def entered_code?
    redirect_to '/code' and return if session[:access_code].nil?
    access_code = AccessCode.where('lower(token) = ?', session[:access_code].downcase).first
    if access_code.nil? || access_code.expired_at.present?
      session[:access_code] = nil
      redirect_to '/code' and return
    else
      @access_code = access_code
    end
  end

  def entered_code_json?
    render json: { error: 'Not Authorized' }, status: 401 and return if session[:access_code].nil?
    access_code = AccessCode.where('lower(token) = ?', session[:access_code].downcase).first
    if access_code.nil? || access_code.expired_at.present?
      session[:access_code] = nil
      render json: { error: 'Not Authorized' }, status: 401 and return if session[:access_code].nil?
    else 
      @access_code = access_code
    end
  end

  def set_admin_locale
    I18n.locale = :en
  end

  def http_authenticate
    return true if Setting.hide_site == 'show'

    authenticate_or_request_with_http_basic do |username, password|
        username == ENV['HTTP_BASIC_AUTH_LOGIN'] && password == ENV['HTTP_BASIC_AUTH_PASSWORD']
    end
  end
end
