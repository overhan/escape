ActiveAdmin.register_page "Dashboard" do
  menu priority: 1, label: proc { I18n.t("active_admin.dashboard") }

  content title: proc { I18n.t("active_admin.dashboard") } do
    columns do
      column do
        panel "Codes" do
          table do
            tr do
              td do
                "Total:"
              end
              td do
                AccessCode.joins(:payment).count
              end
            end
            tr do
              td do
                "Finished:"
              end
              td do
                AccessCode.joins(:payment).where('ended_at IS NOT NULL').count
              end
            end
            tr do
              td do
                "Not Finished:"
              end
              td do
                AccessCode.joins(:payment).where('ended_at IS NULL').count
              end
            end
            tr do
              td do
                "Stars Avg:"
              end
              td do
                "#{GameFeedback.average(:mark)} (#{GameFeedback.count})"
              end
            end
          end
        end
      end
    
      column do
        panel "Characters" do
          table do
            tr do
              td do
                "John:"
              end
              td do
                AccessCode.joins(:payment).where(game_id: 'overhan_john').count
              end
            end
            tr do
              td do
                "Alex:"
              end
              td do
                AccessCode.joins(:payment).where(game_id: 'overhan_alex').count
              end
            end
            tr do
              td do
                "Emma:"
              end
              td do
                AccessCode.joins(:payment).where(game_id: 'overhan_emma').count
              end
            end
          end
        end
      end

      column do
        panel "Payments" do
          table do
            tr do
              td do
                "Total Income:"
              end
              td do
                Payment.where(status: 'COMPLETED').sum(:sum)
              end
            end
            tr do
              td do
                "Total Paypal Fee:"
              end
              td do
                Payment.where(status: 'COMPLETED').sum(:fee)
              end
            end
            tr do
              td do
                "Discounts used:"
              end
              td do
                Discount.where('used_at IS NOT NULL').count
              end
            end
            tr do
              td do
                "Discounts not used:"
              end
              td do
                Discount.where('used_at IS NULL').count
              end
            end
          end
        end
      end
    end

    panel "Codes by month" do
      column_chart AccessCode.joins(:payment).group("DATE_TRUNC('month', access_codes.created_at)::date").count
    end

    panel "Stars Avg by month" do
      column_chart GameFeedback.group("DATE_TRUNC('month', created_at)::date").average(:mark)
    end

  end # content
end
