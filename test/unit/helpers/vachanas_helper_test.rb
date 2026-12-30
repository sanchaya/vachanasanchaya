require 'test_helper'

class VachanasHelperTest < ActionView::TestCase
  self.use_transactional_fixtures = true
  self.fixture_table_names = []
  # The AI answer is untrusted text from an external model, rendered as HTML.
  test "format_ai_answer escapes HTML so a script in the answer is inert" do
    out = format_ai_answer(%Q{hello <script>alert('x')</script> world})
    assert out.html_safe?
    assert_not_includes out, "<script>"
    assert_includes out, "&lt;script&gt;"
  end

  test "format_ai_answer still renders our own bold and paragraph markup" do
    out = format_ai_answer("intro **bold**\n\nsecond paragraph")
    assert_includes out, "<strong>bold</strong>"
    assert_includes out, "</p><p>"
    assert out.starts_with?("<p>")
  end

  test "format_ai_answer handles blank input" do
    assert_equal "", format_ai_answer(nil)
    assert_equal "", format_ai_answer("")
  end
end
