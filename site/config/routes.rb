Rails.application.routes.draw do
  devise_for :admin_users, ActiveAdmin::Devise.config
  ActiveAdmin.routes(self)
  
  root 'home#home'
  get '/about', to: 'home#about'
  get '/story', to: 'home#story'
  get '/presse', to: 'home#press'
  get '/agb', to: 'home#agb'
  get '/data_protection', to: redirect('/datenschutzerklarung')
  get '/imprint', to: redirect('/impressum')
  get '/datenschutzerklarung', to: 'home#data_protection'
  get '/impressum', to: 'home#imprint'

  # Game
  get '/code', to: 'access_codes#new'
  post '/enter_code', to: 'access_codes#enter'
  get '/intro', to: 'games#intro'
  get '/demo', to: 'games#demo'
  get '/finish_game', to: 'games#finish'
  post '/enter_discount', to: 'access_codes#enter_discount'
  get '/rate_game', to: 'game_feedbacks#create'
  get '/like_puzzle', to: 'puzzle_feedbacks#like'
  get '/dislike_puzzle', to: 'puzzle_feedbacks#dislike'
  post '/send_feedback', to: 'games#send_feedback'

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
