require "test_helper"

class Api::HealthControllerTest < ActionDispatch::IntegrationTest
  test "returns a successful health response" do
    get api_health_url
    assert_response :success
  end

  test "returns JSON content" do
    get api_health_url
    assert_equal "application/json", response.media_type
  end

  test "returns the expected health status" do
    get api_health_url
    assert_equal "ok", response.parsed_body["status"]
  end

  test "identifies the shopping cart API" do
    get api_health_url
    assert_equal "shopping-cart-api", response.parsed_body["service"]
  end
end
