class CreatePayments < ActiveRecord::Migration[6.0]
  def change
    create_table :payments do |t|
      t.string :stripe_session_id, null: false
      t.integer :access_code_id, null: true
      t.string :status
      t.decimal :sum

      t.timestamps
    end
  end
end
