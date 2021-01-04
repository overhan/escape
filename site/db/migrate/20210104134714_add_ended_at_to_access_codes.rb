class AddEndedAtToAccessCodes < ActiveRecord::Migration[6.0]
  def change
    add_column :access_codes, :ended_at, :datetime
    add_column :access_codes, :ending_stage, :string
  end
end
