use std::ptr::{null, null_mut};
use windows_sys::Win32::{
    Foundation::LocalFree,
    Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    },
};

pub fn transform(data: &[u8], protect: bool) -> Result<Vec<u8>, &'static str> {
    let error = "Windows could not protect or unlock this record.";
    if data.is_empty() {
        return Err(error);
    }
    let input = CRYPT_INTEGER_BLOB {
        cbData: data.len().try_into().map_err(|_| error)?,
        pbData: data.as_ptr().cast_mut(),
    };
    let mut output = CRYPT_INTEGER_BLOB::default();
    // DPAPI reads the input during the call and returns a LocalAlloc buffer on success.
    // Never use LOCAL_MACHINE, an interactive prompt or a plaintext fallback.
    unsafe {
        let result = if protect {
            CryptProtectData(
                &input,
                null(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        } else {
            CryptUnprotectData(
                &input,
                null_mut(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        if result == 0 || output.pbData.is_null() {
            return Err(error);
        }
        let bytes = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(output.pbData.cast());
        Ok(bytes)
    }
}
