class FeedbackMailer < ApplicationMailer
  default from: Setting.info_email

  def feedback_email(code, text, email)
    @code = code
    @text = text
    @email = email
    mail(to: Setting.info_email, subject: 'Overhan Escape – Feedback')
  end
end