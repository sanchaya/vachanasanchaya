# frozen_string_literal: true

module SeoHelper
  DEFAULT_TITLE       = "ವಚನ ಸಂಚಯ - ವಚನ ಸಾಹಿತ್ಯ ಸಂಶೋಧನೆ ಮತ್ತು ಅಧ್ಯಯನ ತಾಣ"
  DEFAULT_DESCRIPTION = "ವಚನ ಸಂಚಯವು ೨೫,೦೦೦ಕ್ಕೂ ಹೆಚ್ಚು ವಚನಗಳನ್ನು ಮತ್ತು ೨೫೦ಕ್ಕೂ ಹೆಚ್ಚು ವಚನಕಾರರನ್ನು ಒಳಗೊಂಡಿರುವ ಒಂದು ಉಚಿತ, ತೆರೆದ ಮೂಲ ಸಂಶೋಧನಾ ವೇದಿಕೆಯಾಗಿದೆ."
  DEFAULT_KEYWORDS    = "ವಚನ, ವಚನ ಸಾಹಿತ್ಯ, ಕನ್ನಡ ಸಾಹಿತ್ಯ, ವಚನಕಾರರು, ಬಸವಣ್ಣ, ಅಲ್ಲಮ ಪ್ರಭು, ಅಕ್ಕಮಹಾದೇವಿ, ಸಂಶೋಧನೆ, ಪದಪುಂಜ, ಕನ್ನಡ"
  SITE_NAME           = "ವಚನ ಸಂಚಯ"
  SITE_URL            = "https://vachana.sanchaya.net"
  ENGLISH_TITLE       = "Vachana Sanchaya"

  def set_meta_tags(options = {})
    @meta_tags = {
      title:       options[:title]       || DEFAULT_TITLE,
      description: options[:description] || DEFAULT_DESCRIPTION,
      keywords:    options[:keywords]    || DEFAULT_KEYWORDS,
      canonical:   hreflang_url(I18n.locale)
    }
  end

  def meta_tags
    @meta_tags ||= {
      title:       DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      keywords:    DEFAULT_KEYWORDS,
      canonical:   hreflang_url(I18n.locale)
    }
  end

  def page_title
    title = meta_tags[:title].to_s
    return title if title.include?(ENGLISH_TITLE)
    "#{title} | #{ENGLISH_TITLE}"
  end

  def page_description
    meta_tags[:description]
  end

  def page_keywords
    meta_tags[:keywords]
  end

  def page_canonical
    meta_tags[:canonical]
  end

  def page_og
    {
      title:       page_title,
      description: page_description,
      url:         page_canonical,
      site_name:   "#{ENGLISH_TITLE} — #{SITE_NAME}",
      locale:      I18n.locale == :en ? "en_US" : "kn_IN",
      type:        "website",
      image:       "#{SITE_URL}/og-image.png"
    }
  end

  def page_twitter
    {
      card:        "summary",
      title:       page_title,
      description: page_description,
      site:        "@vachanasanchaya"
    }
  end

  # What chooses the content of a page. Anything else in an address (a repeated id, trackers) is left out.
  PAGE_PARAMS = %w(start_letter page vachana search_type vachanakaara vachanakaara_name vachana_number search word q)

  # The one address of this page in a language: Kannada without a locale, English with locale=en.
  def hreflang_url(locale)
    path  = (@seo_path || request.path).chomp('/')
    query = request.query_parameters.slice(*PAGE_PARAMS).reject { |_, value| value.blank? }
    query.delete('page') if query['page'] == '1'
    # Lists open at ಅ by themselves. In a search the letter narrows the results.
    query.delete('start_letter') if query['start_letter'] == 'ಅ' && query['vachana'].blank?
    query['locale'] = 'en' if locale.to_s == 'en'
    path = '/' if path.empty?
    SITE_URL + path + (query.any? ? "?#{query.to_query}" : '')
  end
end
