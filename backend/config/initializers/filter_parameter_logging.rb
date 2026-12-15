# Be sure to restart your server when you modify this file.

Rails.application.config.filter_parameters += [
  :passw, :email, :secret, :token, :_key, :crypt,
  :salt, :certificate, :otp, :ssn, :cvv, :cvc,
  :authorization, :stripe_session_id,
  :stripe_signature, :"data.object"
]
