require "test_helper"

class CorsTest < ActionDispatch::IntegrationTest
  LOCALHOST_ORIGIN = "http://localhost:5173"
  LOOPBACK_ORIGIN = "http://127.0.0.1:5173"
  UNAPPROVED_ORIGIN = "https://example.com"

  test "allows the localhost frontend origin" do
    get api_health_url, headers: {
      "Origin" => LOCALHOST_ORIGIN
    }

    assert_response :success

    assert_equal LOCALHOST_ORIGIN,
                 response.headers["Access-Control-Allow-Origin"]
  end

  test "allows the loopback frontend origin" do
    get api_health_url, headers: {
      "Origin" => LOOPBACK_ORIGIN
    }

    assert_response :success

    assert_equal LOOPBACK_ORIGIN,
                 response.headers["Access-Control-Allow-Origin"]
  end

  test "does not allow an unapproved origin" do
    get api_health_url, headers: {
      "Origin" => UNAPPROVED_ORIGIN
    }

    assert_nil response.headers["Access-Control-Allow-Origin"]
  end

  test "allows checkout preflight requests from localhost" do
    options api_health_url, headers: {
      "Origin" => LOCALHOST_ORIGIN,
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" => "Content-Type"
    }

    assert_response :success

    assert_equal LOCALHOST_ORIGIN,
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

  test "allows checkout preflight requests from loopback" do
    options api_health_url, headers: {
      "Origin" => LOOPBACK_ORIGIN,
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" => "Content-Type"
    }

    assert_response :success

    assert_equal LOOPBACK_ORIGIN,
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

  test "does not allow preflight requests from an unapproved origin" do
    options api_health_url, headers: {
      "Origin" => UNAPPROVED_ORIGIN,
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" => "Content-Type"
    }

    assert_nil response.headers["Access-Control-Allow-Origin"]
  end

  test "does not permit unsupported HTTP methods" do
    options api_health_url, headers: {
      "Origin" => LOCALHOST_ORIGIN,
      "Access-Control-Request-Method" => "DELETE"
    }

    assert_nil response.headers["Access-Control-Allow-Origin"]
  end

  test "does not expose CORS permissions outside the API" do
    get "/up", headers: {
      "Origin" => LOCALHOST_ORIGIN
    }

    assert_response :success
    assert_nil response.headers["Access-Control-Allow-Origin"]
  end
end
