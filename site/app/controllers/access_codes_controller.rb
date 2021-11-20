class AccessCodesController < ApplicationController
  def new
    @discount = nil
    if session[:discount_id].present?
      @discount = Discount.find(session[:discount_id])
      @discount = nil if @discount.used_at.present?
    end
    render layout: "wix"
  end

  def enter_discount
    discount = Discount.where(token: params[:discount_token].downcase.strip).first
    if discount&.used_at.present?
      discount = nil
      flash[:error] = "Entschuldigung, dieser Rabatt wird bereits verwendet"
    end
    flash[:error] = "Ihr Rabatt wurde leider nicht gefunden" if discount.blank?
    session[:discount_id] = discount.id if discount.present?
    redirect_to '/code'
  end

  def enter
    access_code = AccessCode.where('lower(token) = ?', params[:access_code].downcase.strip).first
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
      session[:game_id] = access_code.game_id
      redirect_to '/intro'
      return
    end

    flash[:error] = "Etwas ist schief gelaufen"
    redirect_to '/code'
  end
end
