fn main() {
    // app-update is the app's own plugin (src/lib.rs): its commands run in Kotlin (AppUpdatePlugin.kt).
    tauri_build::try_build(tauri_build::Attributes::new().plugin(
        "app-update",
        tauri_build::InlinedPlugin::new()
            .commands(&["install", "source", "play_update_info", "play_update"])
            .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands),
    ))
    .expect("the app's build script failed");
}
