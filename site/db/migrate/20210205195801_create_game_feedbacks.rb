class CreateGameFeedbacks < ActiveRecord::Migration[6.0]
  def change
    create_table :game_feedbacks do |t|
      t.references :access_code, foreign_key: true
      t.integer :mark
      t.timestamps
    end
  end
end
