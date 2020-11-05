Rails.application.routes.draw do
  devise_for :admin_users, ActiveAdmin::Devise.config
  ActiveAdmin.routes(self)
  
  root 'home#home'
  get '/about', to: 'home#about'
  get '/contact', to: 'home#contact'
  get '/agb', to: 'home#agb'
  get '/data_protection', to: 'home#data_protection'
  get '/imprint', to: 'home#imprint'

  # Game
  get '/code', to: 'access_codes#new'
  post '/enter_code', to: 'access_codes#enter'
  get '/choose_game', to: 'games#index'
  post '/do_choose_game', to: 'games#do_choose_game'

  # Payment
  get '/checkout', to: 'payments#checkout'
  get '/payment_success', to: 'payments#success'
  get '/payment_cancel', to: 'payments#cancel'

  namespace :api do
    namespace :v1 do
      get '/get_config', to: 'games#get_config'
      post '/enter_code', to: 'games#enter_code'
    end
  end
end
