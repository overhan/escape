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
  get '/choose_game', to: 'games#choose_game'
  get '/intro', to: 'games#intro'

  # Payment
  get '/create_order', to: 'payments#create_order'
  get '/capture_order', to: 'payments#capture_order'
  get '/payment_success', to: 'payments#success'

  namespace :api do
    namespace :v1 do
      get '/get_hint', to: 'games#get_hint'
      get '/enter_code', to: 'games#enter_code'
    end
  end
end
