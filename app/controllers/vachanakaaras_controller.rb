class VachanakaarasController < ApplicationController
 before_filter :authenticate_user_role! , only: [:new, :edit,:create,:update,:destroy]
  def index
  	# @vachanakaaras = Vachanakaara.all
    params[:start_letter] = params[:start_letter] ? params[:start_letter] : "ಅ"
    @vachanakaaras= Vachanakaara.unscoped.order("name").start_letter(params[:start_letter]).paginate(:page => params[:page], :per_page => 20)
    set_meta_tags(
      title:       params[:start_letter] == "ಅ" ? "ವಚನಕಾರರು ಮತ್ತು ಅವರ ವಚನಗಳು - ವಚನ ಸಂಚಯ" : "#{params[:start_letter]} ಅಕ್ಷರದಿಂದ ಪ್ರಾರಂಭವಾಗುವ ವಚನಕಾರರು - ವಚನ ಸಂಚಯ",
      description: "#{params[:start_letter]} ಅಕ್ಷರದಿಂದ ಪ್ರಾರಂಭವಾಗುವ ವಚನಕಾರರ ಪಟ್ಟಿ. ವಚನ ಸಂಚಯದಲ್ಲಿ 250ಕ್ಕೂ ಹೆಚ್ಚು ವಚನಕಾರರನ್ನು ಅನ್ವೇಷಿಸಿ.",
      keywords:    "#{params[:start_letter]}, ವಚನಕಾರರು, ವಚನ ಸಂಚಯ, ಕನ್ನಡ ಸಾಹಿತ್ಯ"
    )

    respond_to do |format|
      format.html
  format.js # actually means: if the client ask for js -> return file.js
end
end

def show
  @vachanakaara = Vachanakaara.find(params[:id])
  all_vachanas = @vachanakaara.vachanas

  @vachanakaara_letter_counts = all_vachanas.where("vachana_first_letter IS NOT NULL").group(:vachana_first_letter).count

  @start_letter = params[:start_letter] || "ಅ"

  if @vachanakaara_letter_counts[@start_letter] == 0
    @vachanas = all_vachanas.paginate(:page => params[:page], :per_page => 15)
    @start_letter = nil
    @fallback_to_all = true
  else
    @vachanas = all_vachanas.start_letter(@start_letter).paginate(:page => params[:page], :per_page => 15)
  end

  vachanakaara_desc = @vachanakaara.information.to_s.truncate(160, separator: ' ')
  ankita = @vachanakaara.ankitha_naama.to_s.strip
  @seo_path = vachanakaara_path(@vachanakaara)
  set_meta_tags(
    title:       "#{@vachanakaara.name} ವಚನಗಳು ಮತ್ತು ಪರಿಚಯ - ವಚನ ಸಂಚಯ",
    description: "#{@vachanakaara.name} ಅವರ #{all_vachanas.count} ವಚನಗಳು ಮತ್ತು ಪರಿಚಯ. #{"ಅಂಕಿತನಾಮ: #{ankita}. " if ankita.present?}#{vachanakaara_desc}".strip,
    keywords:    "#{@vachanakaara.name}, #{@vachanakaara.ankitha_naama}, ವಚನಕಾರರು, ವಚನ ಸಂಚಯ"
  )
  respond_to do |format|
   format.html
   format.js
end
end


def edit
  @vachanakaaras = Vachanakaara.order("name")
  @vachanakaara = Vachanakaara.find params[:id]
end

def update
  @vachanakaara = Vachanakaara.find params[:id]
  @vachanakaara.update_attributes params[:vachanakaara]
  redirect_to vachanakaara_path(@vachanakaara), notice: "ಪ್ರೊಫೈಲ್ ನವೀಕರಿಸಲಾಗಿದೆ."
end

def search_vachanakaara_name
  @vachanakaara = params[:vachanakaara_name].to_s
  @ankitha_naama = params[:ankitha_naama].to_s
  if @vachanakaara.blank? and @ankitha_naama.blank?
    flash[:notice] = "ನೀವು ಯಾವುದೇ ಆಯ್ಕೆ ಮಾಡಿರುವುದಿಲ್ಲ"
    redirect_to :back
  else
    if @vachanakaara.blank?
      @vachanakaaras = Vachanakaara.ankitha_like(@ankitha_naama).order(:name)
    elsif @ankitha_naama.blank?
      @vachanakaaras = Vachanakaara.name_like(@vachanakaara).order(:name)
    else
      @vachanakaaras = Vachanakaara.name_or_ankitha_like(@vachanakaara, @ankitha_naama).order(:name)
    end
  end

end

def download_vachanakaara_csv
  require 'csv'
  @vachanakaaras = Vachanakaara.order("name")
  send_data(
    @vachanakaaras.to_csv,
    :type => 'text/csv',
    :filename => 'KeyWord.csv',
    :disposition => 'attachment'
    )
end

def download_all_vachana_csv
  require 'csv'
  zip = Vachana.download_all
  send_data zip, filename: "vachanakaaras.zip", type: 'application/zip'
end




end
