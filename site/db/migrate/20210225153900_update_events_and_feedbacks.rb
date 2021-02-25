class UpdateEventsAndFeedbacks < ActiveRecord::Migration[6.0]
  def change
    add_column :game_events, :session_id, :text
    add_column :game_feedbacks, :session_id, :text
    add_column :puzzle_feedbacks, :session_id, :text
  end
end
