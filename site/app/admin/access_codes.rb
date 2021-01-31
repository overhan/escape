ActiveAdmin.register AccessCode do
  permit_params :token, :expired_at, :entered_times, :game_id, :ending_stage, :ended_at

  form do |f|
    f.semantic_errors *f.object.errors.keys
    f.inputs do
      f.input :token
      f.input :expired_at
      f.input :game_id
      f.input :ending_stage
      f.input :ended_at
    end
    f.actions
  end
end
