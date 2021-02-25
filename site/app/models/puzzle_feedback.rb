# == Schema Information
#
# Table name: puzzle_feedbacks
#
#  id             :bigint           not null, primary key
#  mark           :integer
#  created_at     :datetime         not null
#  updated_at     :datetime         not null
#  access_code_id :bigint
#  game_event_id  :bigint
#  session_id     :text
#
# Indexes
#
#  index_puzzle_feedbacks_on_access_code_id  (access_code_id)
#  index_puzzle_feedbacks_on_game_event_id   (game_event_id)
#
# Foreign Keys
#
#  fk_rails_...  (access_code_id => access_codes.id)
#  fk_rails_...  (game_event_id => game_events.id)
#
class PuzzleFeedback < ApplicationRecord
  belongs_to :access_code
  belongs_to :game_event
end
