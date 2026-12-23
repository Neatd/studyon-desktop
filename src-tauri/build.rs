fn main() {
    // 개발 중 src-tauri/binaries/llama-server-<target> 을 찾을 때 쓴다
    println!(
        "cargo:rustc-env=TARGET_TRIPLE={}",
        std::env::var("TARGET").unwrap()
    );
    tauri_build::build()
}
