# encoding: UTF-8
require 'test_helper'

# Search engines are given one address for each page, whatever address was opened.
class PageAddressesTest < ActionDispatch::IntegrationTest
  self.fixture_table_names = []

  setup do
    PublicActivity.enabled = false
    Sunspot.session = Sunspot::Rails::StubSessionProxy.new(Sunspot.session) if defined?(Sunspot)
    @poet = Vachanakaara.create!({ name: 'ಬಸವಣ್ಣ', ankitha_naama: 'ಕೂಡಲಸಂಗಮದೇವ' }, without_protection: true)
    @vachana = Vachana.create!({ vachana: "ಕಾಯಕವೇ ಕೈಲಾಸ\nಕೂಡಲಸಂಗಮದೇವಾ.", vachanaid: 7, vachanakaara_id: @poet.id }, without_protection: true)
    @site = SeoHelper::SITE_URL
  end

  teardown { PublicActivity.enabled = true }

  def address(rel)
    css_select("link#{rel}").first['href'].gsub('&amp;', '&')
  end

  def open_page(path)
    get path
    assert_response :success
  end

  test 'a vachana has one address in each language, and its opening words as title' do
    own = "#{@site}/vachanas/#{@vachana.to_param}"
    ["/#{@vachana.id}?id=#{@vachana.id}", "/#{@vachana.to_param}?utm_source=x", "/#{@vachana.id}"].each do |path|
      open_page "/vachanas#{path}"
      assert_equal own, address('[rel=canonical]')
      assert_equal own, address('[hreflang=kn]')
      assert_equal "#{own}?locale=en", address('[hreflang=en]')
    end
    assert_match(/\Aಕಾಯಕವೇ ಕೈಲಾಸ.* - ಬಸವಣ್ಣ ವಚನ \| Vachana Sanchaya\z/, css_select('title').first.children.first.to_s)

    open_page "/vachanas/#{@vachana.id}?locale=en"
    assert_equal "#{own}?locale=en", address('[rel=canonical]')
    assert_equal own, address('[hreflang=kn]')
    assert_equal "#{own}?locale=en", address('[hreflang=en]')
  end

  test 'the citation page points to its vachana' do
    open_page "/vachanas/#{@vachana.to_param}/cite"
    assert_equal "#{@site}/vachanas/#{@vachana.to_param}", address('[rel=canonical]')
  end

  test 'a citation gives the address of the page, with the number once' do
    assert_includes CitationFormatter.new(@vachana).bibtex, "#{@site}/vachanas/#{@vachana.to_param}"
  end

  test 'lists keep the letter and page, and the first letter is the list itself' do
    # The counts beside the letters come from a table that is empty here.
    Concord.define_singleton_method(:find_by_concord_code) { |_code| Struct.new(:count).new(0) }
    begin
      open_page '/vachanakaaras?start_letter=%E0%B2%95&page=2&x=1'
      assert_equal "#{@site}/vachanakaaras?page=2&start_letter=%E0%B2%95", address('[rel=canonical]')
      open_page '/vachanakaaras?start_letter=%E0%B2%85'
      assert_equal "#{@site}/vachanakaaras", address('[rel=canonical]')
    ensure
      Concord.singleton_class.send(:remove_method, :find_by_concord_code)
    end
  end

  test 'a vachanakaara is found by name with the vachanas' do
    open_page "/vachanakaaras/#{@poet.id}"
    assert_equal "#{@site}/vachanakaaras/#{@poet.to_param}", address('[rel=canonical]')
    assert_match(/\Aಬಸವಣ್ಣ ವಚನಗಳು/, css_select('title').first.children.first.to_s)
  end
end
