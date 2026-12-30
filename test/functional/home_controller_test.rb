require 'test_helper'

class HomeControllerTest < ActionController::TestCase
  include Devise::Test::ControllerHelpers rescue include Devise::TestHelpers
  self.use_transactional_fixtures = true
  self.fixture_table_names = []

  def setup
    @request.env["devise.mapping"] = Devise.mappings[:user]
  end

  # These admin actions must reject a visitor who is not a signed-in admin.
  test "guest is refused on edit_static_page" do
    get :edit_static_page, id: 1
    assert_redirected_to new_user_session_path
  end

  test "guest is refused on update_static_page" do
    put :update_static_page, id: 1, static_page: { body: "x" }
    assert_redirected_to new_user_session_path
  end

  test "guest is refused on destroy_feedback" do
    post :destroy_feedback, id: 1
    assert_redirected_to new_user_session_path
  end
end
