class AddGameIdToAccessCodes < ActiveRecord::Migration[6.0]
  def change
    add_column :access_codes, :game_id, :string
  end
end
