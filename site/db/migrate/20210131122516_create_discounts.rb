class CreateDiscounts < ActiveRecord::Migration[6.0]
  def change
    create_table :discounts do |t|
      t.string :token, null: false
      t.datetime :used_at
      t.timestamps
    end
    add_column :access_codes, :used_discount_id, :integer
    add_column :access_codes, :generated_discount_id, :integer
  end
end
