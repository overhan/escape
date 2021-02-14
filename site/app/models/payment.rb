# == Schema Information
#
# Table name: payments
#
#  id              :bigint           not null, primary key
#  fee             :decimal(, )      default(0.0)
#  status          :string
#  sum             :decimal(, )
#  created_at      :datetime         not null
#  updated_at      :datetime         not null
#  access_code_id  :integer
#  paypal_order_id :string           not null
#
class Payment < ApplicationRecord
  validates :paypal_order_id, presence: true
  belongs_to :access_code, required: false
end
