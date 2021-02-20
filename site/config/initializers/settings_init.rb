texts = [
  'home_page', 'story_page', 'about_page', 'agb_page', 
  'data_protection_page', 'imprint_page', 'code_email',
  'activate_code', 'buy_code', 'discount',
  'alex_code_description', 'john_code_description', 'emma_code_description'
]
texts.each do |text|
  if Setting.send("#{text}_text").blank?
    Setting.send(
      "#{text}_text=",
      File.read(File.join(Rails.root, 'config', 'initializers', 'texts', "#{text}.html"))
    )
  end
end