ActiveAdmin.register AccessCode do
  permit_params :token, :expired_at, :entered_times
end
