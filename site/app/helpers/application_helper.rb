module ApplicationHelper
  def price_with_discount(price, discount)
    return price if discount.nil?

    (price.to_f - price.to_f / 100.0 * Setting.discount_percent.to_f).round(2)
  end

  def format_stat_seconds(t)
    Time.at(t).utc.strftime("%H:%M:%S")
  end

  def render_text_template(text, additional_replaces = [])
    text = TextTemplate.parse(text)
    text.gsub!('{images.alex}', image_tag("alex.jpg"))
    text.gsub!('{images.john}', image_tag("john.jpg"))
    text.gsub!('{images.emma}', image_tag("emma.jpg"))
    text.gsub!('{images.hannover_logo}', image_tag("logo_region_hannover.jpeg", class: 'hannover_logo'))
    text.gsub!('{images.escape_logo_black_small}', image_tag("logo_black.png", width: 200))
    additional_replaces.each do |ar|
      text.gsub!(ar[:find], ar[:replace])
    end
    text
  end
end
