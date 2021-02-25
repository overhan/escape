ActiveAdmin.register PuzzleFeedback do
  config.clear_action_items!
  index do
    id_column
    column :access_code
    column :session_id
    column :puzzle do |feedback|
      feedback.game_event&.caption
    end
    column :mark
    column :created_at
    column :updated_at
  end
end
