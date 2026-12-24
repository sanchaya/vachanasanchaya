# encoding: utf-8
require 'test_helper'

class FullTextSearchTest < ActionController::TestCase
  include Devise::TestHelpers
  tests VachanasController
  self.fixture_table_names = []

  setup do
    PublicActivity.enabled = false
    author = Vachanakaara.create!({ name: "ಬಸವಣ್ಣ" }, without_protection: true)
    @both = Vachana.create!(vachana: "ಕೂಡಲಸಂಗಮದೇವ ಒಲಿದ ಭಕ್ತಿ", vachanakaara_id: author.id)
    @one = Vachana.create!(vachana: "ಭಕ್ತಿ ಎಂಬುದು 100% ನಿಜ", vachanakaara_id: author.id)
  end

  teardown { PublicActivity.enabled = true }

  test "finds vachanas holding every word, in any order" do
    get :search_vachana, search: "ಭಕ್ತಿ ಕೂಡಲಸಂಗಮದೇವ"
    assert_response :success
    assert_equal [@both], assigns(:vachanas).to_a
  end

  test "treats wildcards as plain text" do
    assert_equal [@one], Vachana.full_text_search("0%").to_a
    assert_empty Vachana.full_text_search("_").to_a
  end

  test "opens without a search" do
    get :search_vachana
    assert_response :success
  end
end
