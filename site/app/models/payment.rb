class Payment < ApplicationRecord
  validates :stripe_session_id, presence: true
  belongs_to :access_code, required: false
end
