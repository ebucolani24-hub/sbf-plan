use std::{env, process::Command};

fn main() {
    println!("cargo:rerun-if-changed=scripts/desktop.py");
    println!("cargo:rerun-if-changed=desktop");
    println!("cargo:rerun-if-env-changed=WEBVIEW2_NUPKG");
    println!("cargo:rerun-if-env-changed=SBF_PYTHON");
    if env::var("CARGO_CFG_TARGET_OS").unwrap() != "windows" {
        return;
    }
    let status = Command::new(env::var_os("SBF_PYTHON").unwrap_or_else(|| "python".into()))
        .args(["scripts/desktop.py", &env::var("OUT_DIR").unwrap()])
        .status()
        .expect("Python 3 could not start");
    assert!(status.success(), "Windows desktop build failed");
}
