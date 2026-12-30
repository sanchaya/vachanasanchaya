class UsersController < ApplicationController
 # before_filter :authenticate_user_role! 
 load_and_authorize_resource

 def index
  @users = User.not_is_admin(current_user)
  set_meta_tags(title: "ಬಳಕೆದಾರರು - ವಚನ ಸಂಚಯ")
end

def show
  @user = User.find(params[:id])
  @user_vachanakaaras = @user.user_vachanakaaras
  set_meta_tags(title: "#{@user.name} - ಬಳಕೆದಾರರ ಪುಟ - ವಚನ ಸಂಚಯ")
end


def new
  @user = User.new
end

def create
 @user = User.new(params[:user])
 @user.role_id = params[:role_id] if params[:role_id].present?
 if @user.save
  flash[:notice] = "User created successfully"
  redirect_to @user
else
  render "new"
end
end

def edit
  @user = User.find(params[:id])
end

def update
  @user = User.find(params[:id])
  params[:user].delete(:password)  if params[:user][:password].blank?
  @user.role_id = params[:role_id] if params[:role_id].present?
  if @user.update_attributes(params[:user])
    flash[:notice] = "User updated successfully"
    redirect_to @user
  else
    render "edit"
  end

end

def assign_new_vachanakaaras
  @user = User.find(params[:id])
  @vachanakaaras = Vachanakaara.not_in_user_vachanakaaras
end

def assign_vachanakaaras
  if params[:vachanakaaras] and !params[:vachanakaaras].blank?
    @user = User.find(params[:id])
    User.assign_vachanakaara(@user, params[:vachanakaaras])
    flash[:notice] = "Vachanakaara assignment for user successfull"
    redirect_to @user
  else
    flash[:error] = "Please select atleast one vaachanakaara"
    redirect_to :back
  end
end

def destroy
  @user = User.find(params[:id])
  @user.destroy
  flash[:error] = "User deleted."
  redirect_to users_path
end

end
