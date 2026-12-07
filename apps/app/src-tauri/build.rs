fn main() {
    // app-update is the app's own plugin (src/lib.rs): its one command runs in Kotlin (AppUpdatePlugin.kt).
    tauri_build::try_build(tauri_build::Attributes::new().plugin(
        "app-update",
        tauri_build::InlinedPlugin::new()
            .commands(&["install"])
            .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands),
    ))
    .expect("the app's build script failed");
}
