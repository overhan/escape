ActiveAdmin.register Discount do
  permit_params :token

  form do |f|
    f.semantic_errors *f.object.errors.keys
    f.inputs do
      f.input :token
      f.input :used_at
    end
    f.actions
  end
end
