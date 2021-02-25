# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `rails
# db:schema:load`. When creating a new database, `rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema.define(version: 2021_02_25_153900) do

  # These are extensions that must be enabled in order to support this database
  enable_extension "plpgsql"

  create_table "access_codes", force: :cascade do |t|
    t.string "token", null: false
    t.datetime "expired_at"
    t.integer "entered_times", default: 0
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.string "game_id"
    t.datetime "ended_at"
    t.string "ending_stage"
    t.integer "used_discount_id"
    t.integer "generated_discount_id"
  end

  create_table "active_admin_comments", force: :cascade do |t|
    t.string "namespace"
    t.text "body"
    t.string "resource_type"
    t.bigint "resource_id"
    t.string "author_type"
    t.bigint "author_id"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["author_type", "author_id"], name: "index_active_admin_comments_on_author_type_and_author_id"
    t.index ["namespace"], name: "index_active_admin_comments_on_namespace"
    t.index ["resource_type", "resource_id"], name: "index_active_admin_comments_on_resource_type_and_resource_id"
  end

  create_table "admin_users", force: :cascade do |t|
    t.string "email", default: "", null: false
    t.string "encrypted_password", default: "", null: false
    t.string "reset_password_token"
    t.datetime "reset_password_sent_at"
    t.datetime "remember_created_at"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["email"], name: "index_admin_users_on_email", unique: true
    t.index ["reset_password_token"], name: "index_admin_users_on_reset_password_token", unique: true
  end

  create_table "discounts", force: :cascade do |t|
    t.string "token", null: false
    t.datetime "used_at"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
  end

  create_table "game_events", force: :cascade do |t|
    t.bigint "access_code_id"
    t.string "event_name"
    t.string "group_name"
    t.string "caption"
    t.string "thumbnail"
    t.string "hint_name"
    t.string "puzzle_id"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.text "session_id"
    t.index ["access_code_id"], name: "index_game_events_on_access_code_id"
  end

  create_table "game_feedbacks", force: :cascade do |t|
    t.bigint "access_code_id"
    t.integer "mark"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.text "session_id"
    t.index ["access_code_id"], name: "index_game_feedbacks_on_access_code_id"
  end

  create_table "payments", force: :cascade do |t|
    t.string "paypal_order_id", null: false
    t.integer "access_code_id"
    t.string "status"
    t.decimal "sum"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.decimal "fee", default: "0.0"
  end

  create_table "puzzle_feedbacks", force: :cascade do |t|
    t.bigint "access_code_id"
    t.bigint "game_event_id"
    t.integer "mark"
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.text "session_id"
    t.index ["access_code_id"], name: "index_puzzle_feedbacks_on_access_code_id"
    t.index ["game_event_id"], name: "index_puzzle_feedbacks_on_game_event_id"
  end

  create_table "settings", force: :cascade do |t|
    t.string "var", null: false
    t.text "value"
    t.integer "thing_id"
    t.string "thing_type", limit: 30
    t.datetime "created_at", precision: 6, null: false
    t.datetime "updated_at", precision: 6, null: false
    t.index ["thing_type", "thing_id", "var"], name: "index_settings_on_thing_type_and_thing_id_and_var", unique: true
  end

  add_foreign_key "game_events", "access_codes"
  add_foreign_key "game_feedbacks", "access_codes"
  add_foreign_key "puzzle_feedbacks", "access_codes"
  add_foreign_key "puzzle_feedbacks", "game_events"
end
