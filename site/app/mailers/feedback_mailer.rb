class FeedbackMailer < ApplicationMailer
  default from: Setting.info_email

  def feedback_email(code, text, email, source)
    @code = code
    @text = text
    @email = email
    @source = source
    mail(to: Setting.info_email, subject: 'Overhan Escape – Feedback')
  end
end