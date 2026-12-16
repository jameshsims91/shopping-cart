require "digest"
require "securerandom"

class OrderAccessToken
  TOKEN_PATTERN = /\A[0-9a-f]{64}\z/

  def self.generate
    SecureRandom.hex(32)
  end

  def self.digest(token)
    Digest::SHA256.hexdigest(token)
  end

  def self.valid?(token)
    token.is_a?(String) &&
      TOKEN_PATTERN.match?(token)
  end

  def self.matches?(token, stored_digest)
    return false unless valid?(token)

    return false unless stored_digest.is_a?(String) &&
                        TOKEN_PATTERN.match?(stored_digest)

    ActiveSupport::SecurityUtils.secure_compare(
      digest(token),
      stored_digest
    )
  end
end
