require 'test_helper'

class UserTest < ActiveSupport::TestCase
  self.use_transactional_fixtures = true
  self.fixture_table_names = []
  def mkrole(name)
    r = Role.new; r.name = name; r.save!; r   # Role.name is not mass-assignable
  end

  def setup
    @admin = mkrole("Admin")
  end

  # role_id must not be assignable through mass assignment, or a lower-
  # privileged account could escalate by posting a role_id.
  test "role_id is not in the mass-assignment whitelist" do
    assert_not_includes User.accessible_attributes.to_a, "role_id"
  end

  test "role_id can still be set explicitly (the admin flow)" do
    u = User.new(email: "b@example.com", password: "password123", name: "B")
    u.role_id = @admin.id
    assert u.save, u.errors.full_messages.join(", ")
    assert_equal @admin.id, u.reload.role_id
  end
end
