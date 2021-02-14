class UpdatePayments < ActiveRecord::Migration[6.0]
  def change
    add_column :payments, :fee, :decimal, default: 0.00
  end
end
