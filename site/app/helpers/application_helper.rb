module ApplicationHelper
  def price_with_discount(price, discount)
    return price if discount.nil?

    (price.to_f - price.to_f / 100.0 * Setting.discount_percent.to_f).round(2)
  end
end
