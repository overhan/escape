ActiveAdmin.register Payment do
  config.clear_action_items!
  index do
    id_column
    column :stripe_session_id
    column :status
    column :sum
    column :access_code do |payment|
      payment.access_code&.token
    end
    column :created_at
  end
end
