use super::desktop::{protection::transform, storage};
use rusqlite::{params, Connection};
use serde_json::json;
use windows_sys::Win32::{
    Foundation::FILETIME,
    System::{
        ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS},
        Threading::{GetCurrentProcess, GetProcessTimes},
    },
};

pub fn seed(identifier: &str) {
    assert!(identifier.starts_with("local.cotidie.notescheck.reliability"));
    let directory = dirs::data_local_dir().unwrap().join(identifier);
    std::fs::create_dir(&directory).unwrap();
    let path = directory.join("cotidie.sqlite3");
    storage::initialize(&path).unwrap();
    let mut db = Connection::open(&path).unwrap();
    let tx = db.transaction().unwrap();
    for i in 1..=5000 {
        let id = format!("{i:08}-5555-4444-3333-222222222222");
        let text = format!(
            "{} distinctive{i}",
            "A quiet morning at the café. ".repeat(i % 50 + 1)
        );
        let mut note = json!({"id":id,"status":"active","created":1,"modified":i,"revision":1,"title":format!("Example {i}"),"text":text,"tags":[],"favorite":false,"notebook":"","folder":""});
        if i % 3 == 0 {
            note["journal"] = json!({"date":"2028-02-29","dismissed":false});
        }
        let doc = json!([id,1,{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":text}]}]}]);
        let protect =
            |v: &serde_json::Value| transform(&serde_json::to_vec(v).unwrap(), true).unwrap();
        tx.execute(
            "INSERT INTO documents(id,revision,summary,document) VALUES (?,1,?,?)",
            params![id, protect(&note), protect(&doc)],
        )
        .unwrap();
    }
    tx.commit().unwrap();
}
fn cpu() -> u64 {
    let mut times = [FILETIME::default(); 4];
    unsafe {
        assert_ne!(
            GetProcessTimes(
                GetCurrentProcess(),
                &mut times[0],
                &mut times[1],
                &mut times[2],
                &mut times[3]
            ),
            0
        );
    }
    times[2..]
        .iter()
        .map(|t| ((t.dwHighDateTime as u64) << 32) + t.dwLowDateTime as u64)
        .sum()
}
pub fn idle() {
    let start = cpu();
    std::thread::sleep(std::time::Duration::from_secs(5));
    let elapsed = cpu() - start;
    let mut counters = PROCESS_MEMORY_COUNTERS::default();
    unsafe {
        assert_ne!(
            GetProcessMemoryInfo(
                GetCurrentProcess(),
                &mut counters,
                size_of::<PROCESS_MEMORY_COUNTERS>() as u32
            ),
            0
        );
    }
    println!(
        "PASS 5s idle host CPU {} ms current/peak working set MiB {}/{}",
        elapsed / 10000,
        counters.WorkingSetSize >> 20,
        counters.PeakWorkingSetSize >> 20
    );
}
