# == Schema Information
#
# Table name: game_feedbacks
#
#  id             :bigint           not null, primary key
#  mark           :integer
#  created_at     :datetime         not null
#  updated_at     :datetime         not null
#  access_code_id :bigint
#  session_id     :text
#
# Indexes
#
#  index_game_feedbacks_on_access_code_id  (access_code_id)
#
# Foreign Keys
#
#  fk_rails_...  (access_code_id => access_codes.id)
#
class GameFeedback < ApplicationRecord
  belongs_to :access_code
end
