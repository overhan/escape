require 'rails_helper'

resource "Games" do
  get "/api/v1/get_config" do
    example "Get current game config" do
      ENV['GAME_CONFIGS_PATH'] = 'spec_game_configs'
      AccessCode.create(token: 'testtoken')
      ApplicationController.any_instance.stub(:session).and_return({
        access_code: 'testtoken',
        game_id: 'game1',
        unlocked_stages: ['stage1','stage2']
      })

      do_request
      
      game = JSON.parse(response_body)
      expect(status).to eq 200
      expect(game['id']).to eq 'game1'
      expect(game['stages'].size).to eq 2
    end

    example "Return Not Authorized for get_config" do
      do_request

      expect(status).to eq 401
    end
  end

  post "/api/v1/enter_code" do
    parameter :code, 'Stage code', required: true

    example "Enter stage code" do
      ENV['GAME_CONFIGS_PATH'] = 'spec_game_configs'
      AccessCode.create(token: 'testtoken')
      ApplicationController.any_instance.stub(:session).and_return({
        access_code: 'testtoken',
        game_id: 'game1',
        unlocked_stages: ['stage1']
      })

      do_request({code: 'testcode'})
      
      stage = JSON.parse(response_body)
      expect(status).to eq 200
      expect(stage['id']).to eq 'stage2'
    end

    example "Enter wrong stage code" do
      ENV['GAME_CONFIGS_PATH'] = 'spec_game_configs'
      AccessCode.create(token: 'testtoken')
      ApplicationController.any_instance.stub(:session).and_return({
        access_code: 'testtoken',
        game_id: 'game1',
        unlocked_stages: ['stage1']
      })

      do_request({code: 'wrongtestcode'})
      
      expect(status).to eq 404
    end

    example "Return Not Authorized for enter_code" do
      do_request

      expect(status).to eq 401
    end
  end
end