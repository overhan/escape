class CreateAccessCodes < ActiveRecord::Migration[6.0]
  def change
    create_table :access_codes do |t|
      t.string :token, null: false
      t.datetime :expired_at
      t.integer :entered_times, default: 0
      t.timestamps
    end
  end
end
