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

    pub fn alert(text: &str) {
        unsafe {
            MessageBoxW(
                null_mut(),
                wide(text).as_ptr(),
                wide("EBYU Ders Programı ve Sınav Tarih").as_ptr(),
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
pub fn alert(text: &str) {
    eprintln!("{text}");
}
