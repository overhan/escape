ActiveAdmin.register GameFeedback do
  config.clear_action_items!
  index do
    id_column
    column :access_code
    column :mark
    column :created_at
    column :updated_at
  end
end
