use std::io;

#[cfg(windows)]
mod native {
    use super::io;
    use std::ffi::c_void;
    use std::ptr::null_mut;
    #[link(name = "bcrypt")]
    unsafe extern "system" {
        fn BCryptGenRandom(handle: *mut c_void, buffer: *mut u8, len: u32, flags: u32) -> i32;
    }
    #[link(name = "shell32")]
    unsafe extern "system" {
        fn ShellExecuteW(
            hwnd: *mut c_void,
            op: *const u16,
            path: *const u16,
            params: *const u16,
            cwd: *const u16,
            show: i32,
        ) -> isize;
    }
    #[link(name = "user32")]
    unsafe extern "system" {
        fn MessageBoxW(
            hwnd: *mut c_void,
            message: *const u16,
            title: *const u16,
            flags: u32,
        ) -> i32;
    }
    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain([0]).collect()
    }
    pub fn random() -> io::Result<[u8; 32]> {
        let mut data = [0; 32];
        // BCRYPT_USE_SYSTEM_PREFERRED_RNG, with a buffer of exactly 32 bytes.
        if unsafe { BCryptGenRandom(null_mut(), data.as_mut_ptr(), 32, 2) } < 0 {
            return Err(io::Error::other("Oturum anahtarı oluşturulamadı."));
        }
        Ok(data)
    }
    pub fn open(url: &str) -> bool {
        // Only a validated numeric loopback address and a hexadecimal fragment.
        unsafe {
            ShellExecuteW(
                null_mut(),
                wide("open").as_ptr(),
                wide(url).as_ptr(),
                null_mut(),
                null_mut(),
                1,
            ) > 32
        }
    }
    pub fn alert(text: &str) {
        unsafe {
            MessageBoxW(
                null_mut(),
                wide(text).as_ptr(),
                wide("SBF Plan").as_ptr(),
                0x10,
            );
        }
    }
}
#[cfg(windows)]
pub use native::*;

#[cfg(not(windows))]
pub fn random() -> io::Result<[u8; 32]> {
    use std::io::Read;
    let mut a = [0; 32];
    std::fs::File::open("/dev/urandom")?.read_exact(&mut a)?;
    Ok(a)
}
#[cfg(not(windows))]
pub fn open(url: &str) -> bool {
    let tool = if cfg!(target_os = "macos") {
        "open"
    } else {
        "xdg-open"
    };
    std::process::Command::new(tool).arg(url).spawn().is_ok()
}
#[cfg(not(windows))]
pub fn alert(text: &str) {
    eprintln!("{text}");
}
