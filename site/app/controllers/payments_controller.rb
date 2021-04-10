include PayPalCheckoutSdk::Orders

class PaymentsController < ApplicationController
  before_action :entered_code?, only: [:success]
  before_action :find_discount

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
    price = (price.to_f - price.to_f / 100.0 * Setting.discount_percent.to_f).round(2).to_s if @discount.present?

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
    original_order = response.result

    if original_order.status != 'COMPLETED'
      Payment.create(
        paypal_order_id: original_order.id,
        status: original_order.status,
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
          paypal_order_id: original_order.id,
          access_code_id: @access_code.id,
          status: original_order.status,
          sum: order.amount.value.to_f,
          fee: order.seller_receivable_breakdown&.paypal_fee&.value&.to_f # this is nil for pending transactions
        )
        if @discount.present?
          @discount.update(used_at: Time.now)
          @access_code.update(used_discount_id: @discount.id)
          session[:discount_id] = nil
        end
        send_code_email(response)
        session[:payment_token] = nil
        session[:payment_game_id] = nil
        session[:access_code] = @access_code.token
        render json: {redirect_url: '/code'}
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

  def find_discount
    @discount = nil
    if session[:discount_id].present?
      @discount = Discount.find(session[:discount_id])
      @discount = nil if @discount.used_at.present?
    end
  end

  def send_code_email(response)
    order = response.result.purchase_units[0].payments.captures[0]
    sum = order.amount.value
    currency = order.amount.currency_code
    email = response.result.payer.email_address
    name = "#{response.result.payer.name&.given_name} #{response.result.payer.name&.surname}"
    character = @access_code.game_id.gsub('overhan_', '').capitalize
    UserMailer.code_email(email, name, @access_code.token, character, sum, currency).deliver_now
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
