class UserMailer < ApplicationMailer
  default from: Setting.info_email

  def code_email(user_email, name, code)
    @code = code
    @name = name
    mail(to: user_email, subject: 'Overhan Escape – Dein Link zum Spiel')
  end
end