texts = ['home_page', 'story_page', 'about_page', 'agb_page', 'data_protection_page', 'imprint_page', 'code_email']
texts.each do |text|
  if Setting.send("#{text}_text").blank?
    Setting.send(
      "#{text}_text=",
      File.read(File.join(Rails.root, 'config', 'initializers', 'texts', "#{text}.html"))
    )
  end
end