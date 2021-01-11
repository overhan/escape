# == Schema Information
#
# Table name: access_codes
#
#  id            :bigint           not null, primary key
#  ended_at      :datetime
#  ending_stage  :string
#  entered_times :integer          default(0)
#  expired_at    :datetime
#  token         :string           not null
#  created_at    :datetime         not null
#  updated_at    :datetime         not null
#  game_id       :string
#
class AccessCode < ApplicationRecord
  validates :token, presence: true
end
