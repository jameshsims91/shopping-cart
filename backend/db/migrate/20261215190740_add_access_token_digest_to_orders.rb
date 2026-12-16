class AddAccessTokenDigestToOrders < ActiveRecord::Migration[8.1]
  def change
    add_column :orders, :access_token_digest, :string
  end
end
