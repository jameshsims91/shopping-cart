require "test_helper"

class CorsTest < ActionDispatch::IntegrationTest
  FRONTEND_ORIGIN = "http://localhost:5173"

  test "allows the configured frontend origin" do
    get api_health_url, headers: {
      "Origin" => FRONTEND_ORIGIN
    }

    assert_response :success

    assert_equal FRONTEND_ORIGIN,
                 response.headers["Access-Control-Allow-Origin"]
  end

  test "does not allow an unapproved origin" do
    get api_health_url, headers: {
      "Origin" => "https://example.com"
    }

    assert_nil response.headers["Access-Control-Allow-Origin"]
  end

  test "allows checkout preflight requests" do
    options api_health_url, headers: {
      "Origin" => FRONTEND_ORIGIN,
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" => "Content-Type"
    }

    assert_response :success

    assert_equal FRONTEND_ORIGIN,
                 response.headers["Access-Control-Allow-Origin"]

    assert_includes(
      response.headers["Access-Control-Allow-Methods"].to_s,
      "POST"
    )

    assert_includes(
      response.headers["Access-Control-Allow-Headers"].to_s.downcase,
      "content-type"
    )
  end
end
