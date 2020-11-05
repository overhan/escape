# frozen_string_literal: true

class UserFriendlySecureRandom
  def self.friendly_urlsafe_base64(bytes)
    20.times do
      random_code = SecureRandom.urlsafe_base64(bytes)

      return random_code.downcase if UserFriendlySecureRandom.friendly?(random_code)
    end

    raise 'UserFriendSecureRandom generate has timed out'
  end

  def self.friendly?(random_code)
    random_code.match(/[^[:alnum:]]/).nil?
  end
end
