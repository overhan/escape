ENV['RAILS_ENV'] = 'test'
require 'spec_helper'
require File.expand_path('../../config/environment', __FILE__)
require 'rspec/rails'
require 'rspec_api_documentation'
require 'rspec_api_documentation/dsl'

Dir[Rails.root.join('spec/support/**/*.rb')].each { |f| require f }
ActiveRecord::Migration.maintain_test_schema!

RspecApiDocumentation.configure do |config|
  config.format = :json
end

RSpec.configure do |config|
  config.use_transactional_fixtures = false
end
