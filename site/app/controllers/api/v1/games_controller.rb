module Api
  module V1
    class GamesController < ApplicationController
      skip_before_action :verify_authenticity_token
      before_action :entered_code_json?
      before_action :get_game

      def get_hint
        hint = @game.get_hint(params[:puzzle], params[:n])
        if hint.nil?
          render json: { error: 'Hint not found' }, status: 404
        else
          render json: { hint: hint }, status: 200
        end
      end

      def enter_code
        stage = @game.enter_code(params[:puzzle], params[:code])
        if stage.nil?
          render json: { error: 'Stage not found' }, status: 404
        else
          render json: stage, status: 200
        end
      end

      private

      def get_game
        @game = Game.new(session[:game_id], @access_code, session[:session_id])
      end
    end
  end
end
