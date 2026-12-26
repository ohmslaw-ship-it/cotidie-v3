//! Real webview, disposable profile. No testing commands in the application.
#[allow(dead_code)]
#[path = "../src/main.rs"]
mod desktop;
#[path = "support/library.rs"]
mod library;
use std::{
    io::{BufRead, BufReader, Write},
    process::{Command, Stdio},
    sync::atomic::{AtomicBool, Ordering},
    thread,
    time::{Duration, Instant},
};
use tauri::{Manager, WebviewWindow};

fn launch(phase: &str, token: &str) -> Command {
    let mut child = Command::new(std::env::current_exe().unwrap());
    child.args([phase, token]);
    child
}
fn run(token: &str) {
    let mut contenders: Vec<_> = (0..3)
        .map(|_| launch("race", token).spawn().unwrap())
        .collect();
    let mut codes: Vec<_> = contenders
        .iter_mut()
        .map(|c| c.wait().unwrap().code().unwrap())
        .collect();
    codes.sort();
    assert_eq!(codes, [0, 9, 9]);
    println!("PASS simultaneous launch and activation during initialization");
    let mut closing = launch("closing", token)
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut output = BufReader::new(closing.stdout.take().unwrap()).lines();
    assert!(output.any(|line| line.unwrap() == "closing"));
    let mut successor = launch("successor", token).spawn().unwrap();
    assert!(closing.wait().unwrap().success());
    assert!(successor.wait().unwrap().success());
    println!("PASS launch during shutdown");
    for phase in [
        "locked",
        "crash",
        "reopen",
        "media",
        "media_restart",
        "large",
    ] {
        let mut child = launch(phase, token).stdout(Stdio::piped()).spawn().unwrap();
        let mut killed = false;
        for line in BufReader::new(child.stdout.take().unwrap()).lines() {
            let msg = line.unwrap();
            if msg == "terminate" {
                child.kill().unwrap();
                killed = true;
                break;
            }
            if msg.starts_with("PASS ") {
                println!("{msg}")
            }
        }
        let result = child.wait().unwrap();
        assert_eq!(killed, phase == "crash");
        assert_eq!(result.success(), !killed, "{phase}");
        println!("PASS {phase}");
    }
}
fn wait(label: &str, f: impl Fn() -> bool) {
    let start = Instant::now();
    while !f() {
        if start.elapsed() > Duration::from_secs(25) {
            panic!("timeout at {label}")
        }
        thread::sleep(Duration::from_millis(10))
    }
}
fn script(w: &WebviewWindow, label: &str, body: &str) {
    let start = Instant::now();
    w.eval(format!(
        r#"(async()=>{{
      const $=s=>document.querySelector(s)
      const until=async test=>{{while(!test())await new Promise(r=>setTimeout(r,10));return test()}}
      const find=s=>until(()=>$(s))
      const fill=(el,value)=>{{
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value)
        el.dispatchEvent(new Event('input',{{bubbles:true}}))
      }}
      const saved=()=>find('.save svg')
      const file=(size,name)=>{{
        const dt=new DataTransfer()
        dt.items.add(new File([new Uint8Array(size)],name))
        const input=$('.document input[type=file]')
        input.files=dt.files
        input.dispatchEvent(new Event('change',{{bubbles:true}}))
      }}
      try {{
        {body}
        history.replaceState(null,'','?done-{label}'+location.hash)
      }} catch {{
        history.replaceState(null,'','?failed-{label}'+location.hash)
      }}
    }})()"#
    ))
    .unwrap();
    wait(label, || {
        let url = w.url().unwrap();
        assert_ne!(
            url.query(),
            Some(format!("failed-{label}").as_str()),
            "check failed at {label}"
        );
        url.query() == Some(format!("done-{label}").as_str())
    });
    println!("PASS {label} {:?}", start.elapsed());
}
fn verify(w: WebviewWindow, phase: &str, token: &str) {
    wait("ready", || w.state::<AtomicBool>().load(Ordering::Acquire));
    script(&w, "home", "await find('.home')");
    let app = w.app_handle();
    let tray = app.state::<desktop::tray::Tray>();
    let db = rusqlite::Connection::open_with_flags(
        app.path()
            .app_local_data_dir()
            .unwrap()
            .join("cotidie.sqlite3"),
        rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE,
    )
    .unwrap();
    let activate = || {
        assert!(launch("activate", token).status().unwrap().success());
        wait("restored", || {
            w.is_visible().unwrap() && !w.is_minimized().unwrap()
        });
    };
    match phase {
        "closing" => {
            w.hide().unwrap();
            println!("closing");
            std::io::stdout().flush().unwrap();
            wait("handoff signal", || w.is_visible().unwrap());
        }
        "successor" => {}
        "large" => {
            script(
                &w,
                "quick-partial",
                r#"
              $('.sidebar .side-search').click()
              fill(await find('.quick-search input'),'distinctive5000')
              await find('.quick-search .search-hit mark')
            "#,
            );
            script(
                &w,
                "index-complete",
                r#"
              await until(()=>!$('.quick-search').textContent.includes('Indexing') && $('.quick-search .search-hit mark'))
              if($('.quick-search').textContent.includes('could not')) throw Error()
            "#,
            );
            script(
                &w,
                "indexed-query",
                r#"
              fill($('.quick-search input'),'distinctive4999')
              await until(()=>$('.quick-search .search-hit mark')?.textContent==='distinctive4999')
            "#,
            );
            script(
                &w,
                "large-open",
                r#"
              $('.quick-search .search-hit').click()
              await find('.document:not([inert]) .tiptap')
              if(document.querySelectorAll('.note-row').length!==100)throw Error()
            "#,
            );
            script(
                &w,
                "large-save",
                r#"
              fill($('.note-title'),'Updated demo')
              window.dispatchEvent(new KeyboardEvent('keydown',{key:'s',ctrlKey:true}))
              await until(()=>$('.note-row b')?.textContent==='Updated demo')
              await saved()
            "#,
            );
            script(
                &w,
                "incremental",
                r#"
              $('.sidebar .side-search').click()
              fill(await find('.quick-search input'),'Updated demo')
              await find('.search-hit mark')
              $('[aria-label="Close search"]').click()
            "#,
            );
            library::idle();
        }
        "race" => {
            w.minimize().unwrap();
            wait("minimized", || w.is_minimized().unwrap());
            activate();
            tray.close.store(true, Ordering::Release);
            w.close().unwrap();
            wait("tray", || !w.is_visible().unwrap());
            activate();
            tray.close.store(false, Ordering::Release);
            println!("PASS minimized and hidden activation");
        }
        "locked" => {
            script(
                &w,
                "create",
                r#"
                $('.action.primary').click()
                await find('.document:not([inert]) .tiptap')
                await saved()
            "#,
            );
            thread::sleep(Duration::from_millis(300));
            db.execute_batch("BEGIN IMMEDIATE").unwrap();
            script(
                &w,
                "pending",
                "fill($('.note-title'),'Recovery example'); await until(()=>!$('.save svg'))",
            );
            desktop::tray::menu_action(app, tauri::menu::MenuEvent { id: "quit".into() }, &tray);
            activate();
            script(
                &w,
                "protected",
                r#"
              await find('.save-error')
              if($('.note-title').value!=='Recovery example')throw Error()
            "#,
            );
            wait("quit cancelled", || !tray.quitting.load(Ordering::Acquire));
            db.execute_batch("ROLLBACK").unwrap();
            script(&w, "retry", "$('.save-error button').click();await saved()");
        }
        "crash" => {
            script(
                &w,
                "durable",
                r#"
              $('.highlights.notes .entry').click()
              const editor=await find('.document:not([inert]) .tiptap')
              editor.focus()
              document.execCommand('insertText',false,'Committed example')
              await until(()=>!$('.save svg'))
              await saved()
            "#,
            );
            script(
                &w,
                "unsaved",
                "fill($('.note-title'),'Not committed');await until(()=>!$('.save svg'))",
            );
            println!("terminate");
            std::io::stdout().flush().unwrap();
            thread::sleep(Duration::from_secs(10));
            panic!("parent did not terminate child")
        }
        "reopen" => {
            assert_eq!(
                db.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))
                    .unwrap(),
                "ok"
            );
            script(
                &w,
                "recovered",
                r#"
              $('.highlights.notes .entry').click()
              const editor=await find('.document:not([inert]) .tiptap')
              if($('.note-title').value!=='Recovery example'||!editor.textContent.includes('Committed example'))throw Error()
              editor.focus()
              document.execCommand('insertText',false,' plus')
              await until(()=>editor.textContent.includes('plus'))
            "#,
            );
            script(
                &w,
                "undo",
                r#"
              ;(await find('[aria-label^="Undo"]:not(:disabled)')).click()
              await until(()=>!$('.tiptap').textContent.includes('plus'))
            "#,
            );
            script(
                &w,
                "redo",
                r#"
              ;(await find('[aria-label^="Redo"]:not(:disabled)')).click()
              await until(()=>$('.tiptap').textContent.includes('plus'))
              await saved()
            "#,
            );
            script(
                &w,
                "calendar",
                r#"
              $('a[aria-label="Home"]').click()
              ;(await find('.prompt > button')).click()
              const title=await find('.document div:not([inert]) .note-title')
              fill(title,'Date check')
              $('[aria-label="Entry actions"]').click()
              $('.pop button').click()
              const input=await find('dialog[open] input[name=date]')
              const date=new Date()
              date.setDate(date.getDate()-1)
              input.value=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
              input.form.requestSubmit()
              $('a[aria-label="Calendar"]').click()
              ;(await find('[aria-label="Previous day"]')).click()
              await until(()=>$('.day-card')?.textContent.includes('Date check'))
            "#,
            )
        }
        "media" => {
            script(
                &w,
                "media-add",
                r#"
              $('.highlights.notes .entry').click()
              await find('.document:not([inert]) .tiptap')
              file(8*1024*1024,'one.bin')
              file(4*1024*1024,'two.bin')
              await until(()=>document.querySelectorAll('.tiptap a[download]').length===2)
            "#,
            );
        }
        "media_restart" => {
            script(
                &w,
                "media-read",
                r#"
              $('.highlights.notes .entry').click()
              await find('.document:not([inert]) .tiptap')
              if(document.querySelectorAll('.tiptap a[download]').length!==2)throw Error()
              $('.document summary').click()
              ;[...document.querySelectorAll('.pop button')].find(b=>b.textContent==='Duplicate').click()
              await until(()=>$('.note-title')?.value.includes('(copy)'))
              await find('.document:not([inert]) .tiptap')
              if(document.querySelectorAll('.tiptap a[download]').length!==2)throw Error()
            "#,
            );
        }
        _ => panic!("unexpected owner"),
    }
    w.close().unwrap();
}
fn main() {
    let args: Vec<_> = std::env::args().collect();
    if args.len() == 1 {
        run(&format!(
            "{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        return;
    }
    let token = args[2].clone();
    assert!(token.chars().all(|c| c.is_ascii_digit() || c == '-'));
    let suffix = if args[1] == "large" { ".large" } else { "" };
    let id = format!("local.cotidie.notescheck.reliability{token}{suffix}");
    let Some(owner) = desktop::instance::acquire(&id).unwrap() else {
        assert!(matches!(args[1].as_str(), "race" | "activate"));
        std::process::exit(if args[1] == "race" { 9 } else { 0 });
    };
    assert_ne!(args[1], "activate");
    if args[1] == "large" {
        library::seed(&id)
    }
    let start = Instant::now();
    let mut context = tauri::generate_context!();
    context.config_mut().identifier = id;
    let app = desktop::builder(owner).build(context).unwrap();
    let handle = app.handle().clone();
    thread::spawn(move || {
        let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            wait("window", || handle.get_webview_window("main").is_some());
            let window = handle.get_webview_window("main").unwrap();
            wait("ready", || {
                window.state::<AtomicBool>().load(Ordering::Acquire)
            });
            println!("PASS startup {:?}", start.elapsed());
            verify(handle.get_webview_window("main").unwrap(), &args[1], &token)
        }));
        if result.is_err() {
            std::process::exit(3)
        }
    });
    thread::spawn(|| {
        thread::sleep(Duration::from_secs(70));
        std::process::exit(2)
    });
    std::process::exit(app.run_return(|_, _| {}))
}
