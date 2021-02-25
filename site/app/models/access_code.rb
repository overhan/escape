# == Schema Information
#
# Table name: access_codes
#
#  id                    :bigint           not null, primary key
#  ended_at              :datetime
#  ending_stage          :string
#  entered_times         :integer          default(0)
#  expired_at            :datetime
#  token                 :string           not null
#  created_at            :datetime         not null
#  updated_at            :datetime         not null
#  game_id               :string
#  generated_discount_id :integer
#  used_discount_id      :integer
#
class AccessCode < ApplicationRecord
  validates :token, presence: true
  belongs_to :generated_discount, class_name: 'Discount', required: false
  belongs_to :used_discount, class_name: 'Discount', required: false
  has_many :game_events
  has_many :puzzle_feedbacks
  has_many :game_feedbacks
  has_one :payment
end
