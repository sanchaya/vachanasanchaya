module VachanasHelper

	def get_height_for_graph
		if @vachanakaaras.count > 10
			@vachanakaaras.count * 50
		elsif @vachanakaaras.count < 5
		    @vachanakaaras.count * 200
		else
			@vachanakaaras.count * 100
		end
	end

	# Render an AI answer (untrusted text from an external model) as HTML.
	# Escape it first so any markup in the answer is inert, then apply our own
	# **bold** and paragraph formatting on the escaped text.
	def format_ai_answer(text)
		return "".html_safe if text.blank?
		html = ERB::Util.html_escape(text.to_s)        # returns an html_safe, escaped copy
		html = html.gsub(/\*\*(.+?)\*\*/, '<strong>\1</strong>')
		html = html.gsub(/\n{2,}/, '</p><p>')
		"<p>#{html}</p>".html_safe
	end
end
