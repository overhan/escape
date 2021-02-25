# == Schema Information
#
# Table name: game_events
#
#  id             :bigint           not null, primary key
#  caption        :string
#  event_name     :string
#  group_name     :string
#  hint_name      :string
#  thumbnail      :string
#  created_at     :datetime         not null
#  updated_at     :datetime         not null
#  access_code_id :bigint
#  puzzle_id      :string
#  session_id     :text
#
# Indexes
#
#  index_game_events_on_access_code_id  (access_code_id)
#
# Foreign Keys
#
#  fk_rails_...  (access_code_id => access_codes.id)
#
class GameEvent < ApplicationRecord
  validates :event_name, presence: true
  belongs_to :access_code
  has_many :puzzle_feedbacks
end
