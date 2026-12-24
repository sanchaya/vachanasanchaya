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
      canonical:   options[:canonical]   || request.original_url
    }
  end

  def meta_tags
    @meta_tags ||= {
      title:       DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      keywords:    DEFAULT_KEYWORDS,
      canonical:   request.original_url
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

  # Build hreflang URL preserving all relevant params
  def hreflang_url(locale)
    base = request.original_url.split('?').first
    preserved = {}
    preserved[:start_letter] = params[:start_letter] if params[:start_letter].present?
    preserved[:page]          = params[:page]          if params[:page].present?
    preserved[:vachana]       = params[:vachana]       if params[:vachana].present?
    preserved[:search_type]   = params[:search_type]   if params[:search_type].present?
    preserved[:vachanakaara]  = params[:vachanakaara]  if params[:vachanakaara].present?
    preserved[:id]            = params[:id]            if params[:id].present?
    preserved[:q]             = params[:q]             if params[:q].present?

    if I18n.locale.to_s != locale.to_s
      preserved[:locale] = locale
    end

    if preserved.any?
      "#{base}?#{preserved.to_query}"
    else
      base
    end
  end
end
