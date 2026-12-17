require 'api_constraints'

KannadaVachana::Application.routes.draw do

  match '/sitemap.xml' => 'sitemap#index', :as => 'sitemap', :via => :get

  root :to => "home#index"

  get "home/index"
  match "/about_us" => "home#about_us"
  match "/help" => "home#help"
  match "/ngram" => "home#ngram", :as => 'ngram'
  match "/ngram/data" => "home#ngram_data", :as => 'ngram_data'
  match "/ngram/vachanas" => "home#ngram_vachanas", :as => 'ngram_vachanas'
  match "/admin_panel" => "home#admin_panel"
  match "/admin_panel/static_pages/:id/edit" => "home#edit_static_page", :as => 'edit_static_page', :via => :get
  match "/admin_panel/static_pages/:id" => "home#update_static_page", :as => 'update_static_page', :via => :put
  match "/feedbacks" => "home#feedbacks", :as => 'feedbacks', :via => :get
  match "/feedbacks/:id/update" => "home#update_feedback", :as => 'update_feedback', :via => :post
  match "/feedbacks/:id/destroy" => "home#destroy_feedback", :as => 'destroy_feedback', :via => :post
  resources :user_feedbacks, only: [:create]


  devise_for :users, :skip => [:registrations]                                          
  as :user do
    get 'users/edit' => 'devise/registrations#edit', :as => 'edit_user_registration'    
    put 'users/:id' => 'devise/registrations#update', :as => 'user_registration'            
  end
  devise_scope :user do
    get "/login" => "devise/sessions#new"
  end
  resources :users do
    member do
      get :assign_new_vachanakaaras
      post :assign_vachanakaaras
    end
    resources :review_vachanas do
      collection do
        get :reviewed_vachanas
      end
    end
    resources :publishers do
      collection do
        get :published_vachanas
        get :publish_all_vachanas
      end
    end
    
  end

  resources :researches
  resources :vachanas do
    collection do
      get :vachana_concord
      get :search_vachana_number
      get :search_vachana
      get :download_vachana_csv
      get :ai_search
      post :ai_search
      get :autocomplete
      get :saved
      get :export_bibtex
    end
    member do
      get :cite
    end
  end

  resources :vachanakaaras do
    collection do
      get :search_vachanakaara_name
      get :download_vachanakaara_csv
      get :download_all_vachana_csv
    end
    member do 
      get :vachanas
    end
  end

  resources :word_lists do
    collection do
      get :download_keyword_csv
      get :download_vachanakaara_keyword_csv
    end
  end

  resources :glossaries do
    collection do
      post :search
    end
  end

  resources :books, only: [:index]

  resources :reference_books
  resources :activities

  # Donations
  resources :donations, only: [:create]
  match 'donations/webhook' => 'donations#webhook', :as => 'donations_webhook', :via => :post
  match 'donations/reminder' => 'donations#create_reminder', :as => 'donation_reminder', :via => :post
  match '/admin/donation_reminders' => 'home#donation_reminders', :as => 'admin_donation_reminders', :via => :get

# for web ends here

  #for API starts

  namespace :api, defaults: {format: 'json'} do


#for version 1
scope module: :v1, constraints: ApiConstraints.new(version: 1, default: :true) do



  resources :homes
  match "/today_vachana" => "homes#today_vachana"
  match "/about_scripts" => "homes#about_scripts"

  resources :vachanas do
    collection do
      get :pada
    end
  end 

  resources :vachanakaaras



end




end




  # The priority is based upon order of creation:
  # first created -> highest priority.

  # Sample of regular route:
  #   match 'products/:id' => 'catalog#view'
  # Keep in mind you can assign values other than :controller and :action

  # Sample of named route:
  #   match 'products/:id/purchase' => 'catalog#purchase', :as => :purchase
  # This route can be invoked with purchase_url(:id => product.id)

  # Sample resource route (maps HTTP verbs to controller actions automatically):
  #   resources :products

  # Sample resource route with options:
  #   resources :products do
  #     member do
  #       get 'short'
  #       post 'toggle'
  #     end
  #
  #     collection do
  #       get 'sold'
  #     end
  #   end

  # Sample resource route with sub-resources:
  #   resources :products do
  #     resources :comments, :sales
  #     resource :seller
  #   end

  # Sample resource route with more complex sub-resources
  #   resources :products do
  #     resources :comments
  #     resources :sales do
  #       get 'recent', :on => :collection
  #     end
  #   end

  # Sample resource route within a namespace:
  #   namespace :admin do
  #     # Directs /admin/products/* to Admin::ProductsController
  #     # (app/controllers/admin/products_controller.rb)
  #     resources :products
  #   end

  # You can have the root of your site routed with "root"
  # just remember to delete public/index.html.
  # root :to => 'welcome#index'

  # See how all your routes lay out with "rake routes"

  # This is a legacy wild controller route that's not recommended for RESTful applications.
  # Note: This route will make all actions in every controller accessible via GET requests.
  # match ':controller(/:action(/:id))(.:format)'
end
