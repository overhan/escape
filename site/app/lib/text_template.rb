module TextTemplate
  class << self
    def parse(text)
      settings = [
        'code_price_easy',
        'code_price',
        'code_price_difficult',
        'info_email',
        'discount_percent'
      ]
      settings.each do |field_name|
        text.gsub!("{settings.#{field_name}}", Setting.send(field_name).to_s)
      end
      text
    end
  end
end