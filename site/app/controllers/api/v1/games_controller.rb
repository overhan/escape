module Api
  module V1
    class GamesController < ApplicationController
      skip_before_action :verify_authenticity_token
      before_action :entered_code_json?
      before_action :get_game

      def get_config
        @game["stages"] = @game["stages"].select { |stage| session[:unlocked_stages].include?(stage["id"]) }
        @game["stages"] = @game["stages"].map { |stage| stage["code"] = nil; stage }
        render json: @game, status: 200
      end

      def enter_code
        stage = @game["stages"].find { |stage| stage["code"].downcase == params[:code].downcase }
        if stage.nil?
          render json: { error: 'Stage not found' }, status: 404
        else
          session[:unlocked_stages] << stage["id"] unless session[:unlocked_stages].include?(stage["id"])
          stage["code"] = nil
          render json: stage, status: 200
        end
      end

      private

      def get_game
        @game = JSON.parse(File.read("#{Rails.root.join(ENV['GAME_CONFIGS_PATH'])}/#{session[:game_id]}.json"))
      end
    end
  end
end
