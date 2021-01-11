ActiveAdmin.register Payment do
  config.clear_action_items!
  index do
    id_column
    column :paypal_order_id
    column :status
    column :sum
    column :access_code_id do |payment|
      payment.access_code&.id
    end
    column :access_code do |payment|
      payment.access_code&.token
    end
    column :game do |payment|
      payment.access_code&.game_id
    end
    column :created_at
  end
end
