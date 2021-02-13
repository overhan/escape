pages = ['home', 'story', 'about', 'agb', 'data_protection', 'imprint']
pages.each do |page|
  if Setting.send("#{page}_page_text").blank?
    Setting.send(
      "#{page}_page_text=",
      File.read(File.join(Rails.root, 'config', 'initializers', 'texts', "#{page}.html"))
    )
  end
end
