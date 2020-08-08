Rails.application.routes.draw do
  devise_for :admin_users, ActiveAdmin::Devise.config
  ActiveAdmin.routes(self)
  
  root 'home#home'
  get '/about', to: 'home#about'
  get '/contact', to: 'home#contact'
  get '/code', to: 'access_codes#new'
  post '/enter_code', to: 'access_codes#enter'
end
