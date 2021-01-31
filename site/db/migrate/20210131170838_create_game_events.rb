class CreateGameEvents < ActiveRecord::Migration[6.0]
  def change
    create_table :game_events do |t|
      t.references :access_code, foreign_key: true
      t.string :event_name
      t.string :group_name
      t.string :caption
      t.string :thumbnail
      t.string :hint_name
      t.string :puzzle_id
      t.timestamps
    end
  end
end
