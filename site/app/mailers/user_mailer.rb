class UserMailer < ApplicationMailer
  default from: Setting.info_email,
          bcc: Setting.info_email

  def code_email(user_email, name, code, character, sum, currency)
    @code = code
    @name = name
    @char = character
    @sum = sum
    @cur = currency
    mail(to: user_email, subject: 'Overhan Escape – Dein Link zum Spiel')
  end
end