module Api
  class HealthController < ApplicationController
    def show
      render json: {
        status: "ok",
        service: "shopping-cart-api"
      }
    end
  end
end
