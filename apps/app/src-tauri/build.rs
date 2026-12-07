fn main() {
    // The app's own plugins (src/lib.rs), whose commands run in Kotlin: app-update (AppUpdatePlugin.kt) and auth-tab
    // (AuthTabPlugin.kt).
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .plugin(
                "app-update",
                tauri_build::InlinedPlugin::new()
                    .commands(&["install", "source", "play_update_info", "play_update"])
                    .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands),
            )
            .plugin(
                "auth-tab",
                tauri_build::InlinedPlugin::new()
                    .commands(&["open", "app_id"])
                    .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands),
            ),
    )
    .expect("the app's build script failed");
}
