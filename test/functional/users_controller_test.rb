require 'test_helper'

class UsersControllerTest < ActionController::TestCase
  self.use_transactional_fixtures = true
  self.fixture_table_names = []
  include Devise::Test::ControllerHelpers rescue include Devise::TestHelpers

  def mkrole(name)
    r = Role.new; r.name = name; r.save!; r   # Role.name is not mass-assignable
  end

  def make_user(role, email)
    u = User.new(email: email, password: "password123", name: email)
    u.role_id = role.id
    u.save!
    u
  end

  def setup
    @request.env["devise.mapping"] = Devise.mappings[:user]
    @reviewer_role  = mkrole("Reviewer")
    @admin_role     = mkrole("Admin")
    @publisher_role = mkrole("Publisher")
    @admin     = make_user(@admin_role, "admin@example.com")
    @publisher = make_user(@publisher_role, "pub@example.com")
  end

  # An admin may create a user and set their role (role_id is a top-level param).
  test "admin can create a user and set the role" do
    sign_in @admin
    assert_difference "User.count", 1 do
      post :create, user: { email: "new@example.com", password: "password123",
                            name: "New" }, role_id: @reviewer_role.id
    end
    assert_equal @reviewer_role.id, User.find_by_email("new@example.com").role_id
  end

  # A publisher has no manage-User ability and must be refused.
  test "publisher cannot create users" do
    sign_in @publisher
    assert_no_difference "User.count" do
      post :create, user: { email: "evil@example.com", password: "password123",
                            name: "Evil" }, role_id: @admin_role.id
    end
    assert_redirected_to root_url
  end
end
