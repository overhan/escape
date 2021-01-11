class ChangeStripeToPaypal < ActiveRecord::Migration[6.0]
  def change
    rename_column :payments, :stripe_session_id, :paypal_order_id
  end
end
