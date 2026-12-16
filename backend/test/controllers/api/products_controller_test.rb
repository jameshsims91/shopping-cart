require "test_helper"

class Api::ProductsControllerTest < ActionDispatch::IntegrationTest
  test "returns a successful products response" do
    get api_products_url

    assert_response :success
  end

  test "returns products as JSON" do
    get api_products_url

    assert_equal "application/json", response.media_type
    assert_kind_of Array, response.parsed_body
  end

  test "returns only active products" do
    get api_products_url

    ids = response.parsed_body.map { |product| product["id"] }

    assert_equal 2, ids.length
    assert_includes ids, products(:keyboard).id
    assert_includes ids, products(:desk_mat).id
    assert_not_includes ids, products(:archived_product).id
  end

  test "returns the expected public product fields" do
    get api_products_url

    product = response.parsed_body.first

    expected_fields = %w[
      id
      name
      slug
      description
      price_cents
      category
      image_url
      featured
    ]

    assert_equal expected_fields.sort, product.keys.sort
  end

  test "returns prices as integer center" do
    get api_products_url

    assert_response :success

    product = response.parsed_body.find do |record|
      record["id"] == products(:keyboard).id
    end

    assert_not_nil product
    assert_kind_of Integer, product["price_cents"]
    assert_equal 12999, product["price_cents"]
  end

  test "returns only active featured products" do
    get api_products_featured_url

    assert_response :success

    ids = response.parsed_body.map { |product| product["id"] }

    assert_equal [ products(:keyboard).id ], ids
  end

  test "filters products by category" do
    get api_products_url, params: { category: "Workspace" }

    assert_response :success

    ids = response.parsed_body.map { |product| product["id"] }

    assert_equal [ products(:desk_mat).id ], ids
  end

  test "returns an empty array for a category without active products" do
    get api_products_url, params: { category: "Essentials" }

    assert_response :success
    assert_equal [], response.parsed_body
  end

  test "rejects an invalid category" do
    get api_products_url, params: { category: "Invalid" }

    assert_response :bad_request
    assert_equal "Invalid product category",
                 response.parsed_body["error"]
  end

  test "returns an individual product by slug" do
    product = products(:keyboard)

    get api_product_url(slug: product.slug)

    assert_response :success
    assert_equal product.id, response.parsed_body["id"]
    assert_equal product.name, response.parsed_body["name"]
    assert_equal product.slug, response.parsed_body["slug"]
    assert_equal product.price_cents, response.parsed_body["price_cents"]
  end

  test "returns not found for a nonexistent product" do
    get api_product_url(slug: "nonexistent-product")

    assert_response :not_found
    assert_equal "Product not found", response.parsed_body["error"]
  end

  test "returns not found for an inactive product" do
    product = products(:archived_product)

    get api_product_url(slug: product.slug)

    assert_response :not_found
    assert_equal "Product not found", response.parsed_body["error"]
  end

  test "allows requests from the approved frontend origin" do
    get api_products_url, headers: {
      "Origin" => "http://localhost:5173"
    }

    assert_response :success
    assert_equal "http://localhost:5173", response.headers["Access-Control-Allow-Origin"]
  end

  test "does not permit an unapproved frontend origin" do
    get api_products_url, headers: {
      "Origin" => "https://example.com"
    }

    assert_nil response.headers["Access-Control-Allow-Origin"]
  end

  test "allows product requests from the loopback frontend origin" do
    get api_products_url, headers: {
      "Origin" => "http://127.0.0.1:5173"
    }

    assert_response :success
    assert_equal "http://127.0.0.1:5173", response.headers["Access-Control-Allow-Origin"]
  end

  test "allows featured product requests from localhost" do
    get api_products_featured_url, headers: {
      "Origin" => "http://localhost:5173"
    }

    assert_response :success

    assert_equal "http://localhost:5173",
                 response.headers["Access-Control-Allow-Origin"]
  end

  test "allows featured product requests from loopback" do
    get api_products_featured_url, headers: {
      "Origin" => "http://127.0.0.1:5173"
    }

    assert_response :success

    assert_equal "http://127.0.0.1:5173",
                 response.headers["Access-Control-Allow-Origin"]
  end

  test "does not permit featured product requests from an unapproved origin" do
    get api_products_featured_url, headers: {
      "Origin" => "https://example.com"
    }

    assert_nil response.headers["Access-Control-Allow-Origin"]
  end
end
