include PayPalCheckoutSdk::Orders

class PaymentsController < ApplicationController
  before_action :entered_code?, only: [:success]

  def create_order
    game_id = params[:game_id]
    game_id = 'overhan_john' unless %w{overhan_alex overhan_john overhan_emma}.include?(game_id)
    price = case game_id
            when 'overhan_alex'
              Setting.code_price_easy
            when 'overhan_john'
              Setting.code_price
            when 'overhan_emma'
              Setting.code_price_difficult
            else
              Setting.code_price
            end
    payment_token = UserFriendlySecureRandom.friendly_urlsafe_base64(20)

    body = {
      application_context: {
        brand_name: 'Overhan Escape'
      },
      intent: 'CAPTURE',
      purchase_units: [
          {
              amount: {
                  currency_code: 'EUR',
                  value: price
              },
              description: 'Overhan Escape Code',
              custom_id: payment_token
          }
      ]
    }
    request = OrdersCreateRequest::new
    request.prefer("return=representation")
    request.request_body(body)
    response = ::PaypalClient::client.execute(request)
    session[:payment_token] = payment_token
    session[:payment_game_id] = game_id
    render json: response, status: 200
  end

  def capture_order
    request = OrdersCaptureRequest::new(params[:approved_order_id])
    response = ::PaypalClient::client.execute(request)
    order = response.result

    if order.status != 'COMPLETED'
      Payment.create(
        paypal_order_id: order.id,
        status: order.status,
        sum: 0.0
      )
      session[:payment_token] = nil
      session[:payment_game_id] = nil
      render json: error_hash
    else # COMPLETED
      order = response.result.purchase_units[0].payments.captures[0]
      if session[:payment_token] == order.custom_id
        @access_code = AccessCode.create(token: random_token, game_id: session[:payment_game_id])
        Payment.create(
          paypal_order_id: order.id,
          access_code_id: @access_code.id,
          status: order.status,
          sum: order.amount.value.to_f
        )
        send_code_email(response)
        session[:payment_token] = nil
        session[:payment_game_id] = nil
        session[:access_code] = @access_code.token
        render json: {redirect_url: '/payment_success'}
      else
        render json: error_hash
      end
    end
  rescue PayPalHttp::HttpError => ioe
    render json: error_hash
  end

  def success
  end

  private

  def send_code_email(response)
    email = response.result.payer.email_address
    name = response.result.payer.name.given_name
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

  def error_hash
    {error: 'Ihre Zahlung war nicht erfolgreich! Bitte wenden Sie sich an die Verwaltung'}
  end
end
