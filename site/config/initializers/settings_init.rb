texts = [
  'home_page', 'story_page', 'about_page', 'agb_page', 
  'data_protection_page', 'imprint_page', 'code_email',
  'activate_code', 'buy_code', 'discount', 'code_bottom',
  'alex_code_description', 'john_code_description', 'emma_code_description',
  'intro_page', 'press_page'
]
texts.each do |text|
  if ActiveRecord::Base.connection.data_source_exists?('settings') && Setting.where(var: "#{text}_text").count.zero?
    Setting.send(
      "#{text}_text=",
      File.read(File.join(Rails.root, 'config', 'initializers', 'texts', "#{text}.html"))
    )
  end
end
