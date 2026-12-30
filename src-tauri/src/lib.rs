mod commands;

use commands::WatchState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(WatchState::new())
    .invoke_handler(tauri::generate_handler![
      commands::read_file,
      commands::read_buffer,
      commands::write_file,
      commands::stat_file,
      commands::watch_start,
      commands::watch_stop,
      commands::execute_shortcut,
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
