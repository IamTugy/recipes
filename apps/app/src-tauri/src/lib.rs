// The Android (and later iOS) app: a native window on https://recipes.tugy.dev, so every deploy reaches the app at
// once and Clerk, cookies and the API stay on their own domain (Clerk's production keys refuse any other origin).
// Native features are Tauri plugins, allowed for that origin only (capabilities/default.json).
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(app_update())
        .plugin(auth_tab())
        .plugin(google_sign_in())
        .run(tauri::generate_context!())
        .expect("the app failed to start");
}

// Updates the app through the channel it came from: Google Play, or the release APK in place (AppUpdatePlugin.kt).
// Android only.
fn app_update<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("app-update")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("dev.tugy.recipes", "AppUpdatePlugin")?;
            Ok(())
        })
        .build()
}

// Opens sign-in in a Custom Tab over the app (AuthTabPlugin.kt). Android only.
fn auth_tab<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("auth-tab")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("dev.tugy.recipes", "AuthTabPlugin")?;
            Ok(())
        })
        .build()
}

// Native "Sign in with Google" through Android's Credential Manager (GoogleSignInPlugin.kt). Android only.
fn google_sign_in<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("google-sign-in")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("dev.tugy.recipes", "GoogleSignInPlugin")?;
            Ok(())
        })
        .build()
}
