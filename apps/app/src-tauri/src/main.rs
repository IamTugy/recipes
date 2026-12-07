// Desktop entry point (used by `tauri dev` on a laptop); phones start from `lib.rs`.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    recipes_app_lib::run()
}
