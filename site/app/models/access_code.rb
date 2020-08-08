class AccessCode < ApplicationRecord
  validates :token, presence: true
end
