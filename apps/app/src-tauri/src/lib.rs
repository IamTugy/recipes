// The Android (and later iOS) app: a native window on https://recipes.tugy.dev, so every deploy reaches the app at
// once and Clerk, cookies and the API stay on their own domain (Clerk's production keys refuse any other origin).
// Native features are Tauri plugins, allowed for that origin only (capabilities/default.json).
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_notification::init())
        .run(tauri::generate_context!())
        .expect("the app failed to start");
}
