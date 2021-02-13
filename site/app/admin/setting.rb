# frozen_string_literal: true

ActiveAdmin.register_page 'Setting' do
  title = 'Settings'
  menu label: title
  active_admin_settings_page(
    title: title,
    template: 'admin/settings/index.html.arb'
  )
end
