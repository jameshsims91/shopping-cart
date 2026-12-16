allowed_origins = ENV.fetch(
  "FRONTEND_URL",
  Rails.env.production? ? "" : "http://localhost:5173"
).split(",").map(&:strip).reject(&:empty?)

Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    origins(*allowed_origins)

    resource "/api/*",
      headers: :any,
      methods: [ :get, :post, :options, :head ]
  end
end unless allowed_origins.empty?
