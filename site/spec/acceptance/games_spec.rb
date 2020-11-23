require 'rails_helper'

resource "Games" do
  get "/api/v1/get_hint?puzzle=:puzzle&n=:n" do
    parameter :puzzle, 'Puzzle ID', required: true
    parameter :n, 'Hint number', required: true

    let(:puzzle) { 'john_wall' }
    let(:n) { 0 }

    example "Get hint" do
      ENV['GAME_CONFIGS_PATH'] = 'spec_game_configs'
      AccessCode.create(token: 'testtoken')
      ApplicationController.any_instance.stub(:session).and_return({
        access_code: 'testtoken',
        game_id: 'overhan_john'
      })

      do_request
      
      hint = JSON.parse(response_body)
      expect(status).to eq 200
      expect(hint['hint']).to eq('Zähle die Dreiecke.')
    end

    example "Return Not Authorized for get_config" do
      do_request

      expect(status).to eq 401
    end
  end

  get "/api/v1/enter_code?puzzle=:puzzle&code=:code" do
    parameter :puzzle, 'Puzzle ID', required: true
    parameter :code, 'Puzzle code', required: true

    example "Enter puzzle code" do
      ENV['GAME_CONFIGS_PATH'] = 'spec_game_configs'
      AccessCode.create(token: 'testtoken')
      ApplicationController.any_instance.stub(:session).and_return({
        access_code: 'testtoken',
        game_id: 'overhan_john'
      })

      do_request({ puzzle: 'start', code: 'start' })
      
      stage = JSON.parse(response_body)
      expect(status).to eq 200
      expect(stage['id']).to eq('john_start')
    end

    example "Enter wrong stage code" do
      ENV['GAME_CONFIGS_PATH'] = 'spec_game_configs'
      AccessCode.create(token: 'testtoken')
      ApplicationController.any_instance.stub(:session).and_return({
        access_code: 'testtoken',
        game_id: 'overhan_john'
      })

      do_request({ puzzle: 'start', code: 'wrongtestcode' })
      
      expect(status).to eq 404
    end

    example "Return Not Authorized for enter_code" do
      do_request

      expect(status).to eq 401
    end
  end
end