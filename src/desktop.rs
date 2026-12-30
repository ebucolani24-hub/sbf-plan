use std::{io, path::Path, process::Child};

#[cfg(windows)]
pub fn launch(dir: &Path) -> io::Result<Child> {
    use std::{fs, process::Command};
    macro_rules! binary {
        ($name:literal) => {
            (
                $name,
                include_bytes!(concat!(env!("OUT_DIR"), "/", $name)).as_slice(),
            )
        };
    }
    let dir = dir.canonicalize()?;
    let runtime = dir.join("runtime").join(env!("CARGO_PKG_VERSION"));
    fs::create_dir_all(&runtime)?;
    for (name, bytes) in [
        binary!("Window.exe"),
        binary!("Microsoft.Web.WebView2.Core.dll"),
        binary!("Microsoft.Web.WebView2.WinForms.dll"),
        binary!("WebView2Loader.dll"),
        binary!("WebView2-LICENSE.txt"),
    ] {
        let path = runtime.join(name);
        if fs::read(&path).as_deref().ok() != Some(bytes) {
            let tmp = runtime.join(format!("{name}.tmp"));
            fs::write(&tmp, bytes)?;
            fs::rename(tmp, path)?;
        }
    }
    // Strip Windows extended path prefix for .NET Framework. Pass no session secret on the command line.
    let normal = |path: &Path| {
        let s = path.to_string_lossy();
        if let Some(unc) = s.strip_prefix(r"\\?\UNC\") {
            format!(r"\\{unc}")
        } else {
            s.trim_start_matches(r"\\?\").to_string()
        }
    };
    let mut child = Command::new(runtime.join("Window.exe"));
    child
        .current_dir(&runtime)
        .arg(normal(&dir))
        .arg(std::process::id().to_string())
        .arg(env!("CARGO_PKG_VERSION"));
    if std::env::args_os().any(|arg| arg == "--data-dir") {
        child.arg("isolated");
    }
    child.spawn()
}

#[cfg(not(windows))]
pub fn launch(_dir: &Path) -> io::Result<Child> {
    Err(io::Error::other(
        "Masaüstü penceresi Windows 10/11 x64 gerektirir.",
    ))
}
