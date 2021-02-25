# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Game do
  context 'game ending' do
    it 'ends the game if the puzzle with ending entered' do
      access_code = AccessCode.create(token: 'testtoken')
      game = Game.new('overhan_john', access_code, 1)
      stage = game.enter_code('SERVICE_TO_ELEVATOR2', 'SERVICE_TO_ELEVATOR2')
      access_code.reload
      expect(stage.present?).to be true
      expect(access_code.ended_at.present?).to be true
      expect(access_code.ending_stage).to eq stage['id']
    end

    it 'returns the ending stage if the game is eneded' do
      access_code = AccessCode.create(token: 'testtoken', ended_at: Time.now, ending_stage: 'game_over')
      game = Game.new('overhan_john', access_code, 1)
      stage = game.enter_code('SERVICE_TO_ELEVATOR2', 'SERVICE_TO_ELEVATOR2')
      expect(stage.present?).to be true
      expect(stage['id']).to eq 'game_over'
    end

    it 'returns the valid_after_ending stage if the game is eneded' do
      access_code = AccessCode.create(token: 'testtoken', ended_at: Time.now, ending_stage: 'game_over')
      game = Game.new('overhan_john', access_code, 1)
      stage = game.enter_code('start', 'start')
      expect(stage.present?).to be true
      expect(stage['id']).to eq 'initial'
    end
  end
end