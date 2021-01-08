class PaymentsController < ApplicationController
  def checkout
    payment_token = UserFriendlySecureRandom.friendly_urlsafe_base64(20)
    @session = Stripe::Checkout::Session.create({
      payment_method_types: ['card', 'giropay', 'sofort'],
      line_items: [{
        price_data: {
          unit_amount: (Setting.code_price.to_f.round(2) * 100).to_i,
          currency: 'eur',
          product_data: {
            name: 'Overhan Escape Code',
            #images: ['https://i.imgur.com/EHyR2nP.png'],
          },
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: payment_success_url(payment_token: payment_token),
      cancel_url: payment_cancel_url(payment_token: payment_token),
    })
    session[:stripe_session_id] = @session.id
    session[:payment_token] = payment_token
  end

  def success
    if session[:payment_token] == params[:payment_token]
      @access_code = AccessCode.create(token: random_token)
      Payment.create(
        stripe_session_id: session[:stripe_session_id],
        access_code_id: @access_code.id,
        status: 'success',
        sum: Setting.code_price.to_f
      )
      send_code_email
      session[:payment_token] = nil
      session[:stripe_session_id] = nil
      session[:access_code] = @access_code.token
    else
      flash[:error] = "Ihre Zahlung war nicht erfolgreich! Bitte wenden Sie sich an die Verwaltung"
      redirect_to root_path
    end
  end

  def cancel
    if session[:payment_token] == params[:payment_token]
      Payment.create(
        stripe_session_id: session[:stripe_session_id],
        status: 'cancel',
        sum: 0.0
      )
      session[:payment_token] = nil
      session[:stripe_session_id] = nil
    end
    redirect_to root_path
  end

  private

  def send_code_email
    ses = Stripe::Checkout::Session.retrieve(session[:stripe_session_id])
    customer = Stripe::Customer.retrieve(ses['customer'])
    email = customer['email']
    name = customer['name']
    UserMailer.code_email(email, name, @access_code.token).deliver_now
  end

  def random_token
    random_code = UserFriendlySecureRandom.friendly_urlsafe_base64(6)
    if AccessCode.where(token: random_code).count != 0
      Rails.logger.info('Access code collision. Generating new token')
      random_token
    else
      random_code
    end
  end
end
