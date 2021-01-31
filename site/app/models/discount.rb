# == Schema Information
#
# Table name: discounts
#
#  id         :bigint           not null, primary key
#  token      :string           not null
#  used_at    :datetime
#  created_at :datetime         not null
#  updated_at :datetime         not null
#
class Discount < ApplicationRecord
  has_one :generated_by_access_code, class_name: 'AccessCode', primary_key: "generated_discount_id"
  has_one :used_by_access_code, class_name: 'AccessCode', primary_key: "used_discount_id"
end
