// The Android (and later iOS) app: a native window around the same React bundle the website serves. Native features
// (deep links, share intent, notifications, keep-awake) arrive as Tauri plugins in later changes.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("the app failed to start");
}
