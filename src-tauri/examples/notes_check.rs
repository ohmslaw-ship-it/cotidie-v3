//! Sixteen real WebView2 processes, isolated from the owner's profile. Build the frontend first.
#[allow(dead_code)]
#[path = "../src/main.rs"]
mod desktop;
use std::{process::Command, thread, time::Duration};
use tauri::Manager;

fn main() {
    let args: Vec<_> = std::env::args().collect();
    if args.len() == 1 {
        let id = format!("local.cotidie.notescheck.p{}", std::process::id());
        for phase in [
            "create",
            "restart",
            "journal",
            "journal_restart",
            "calendar",
            "calendar_restart",
            "tags",
            "tags_restart",
            "recovery",
            "recovery_restart",
            "recovery_verify",
            "appearance",
            "lunar-stillness",
            "soft-dawn",
            "quiet-sage",
            "amber-dusk",
        ] {
            let status = Command::new(&args[0]).args([phase, &id]).status().unwrap();
            assert!(status.success(), "failed {phase}");
            println!("PASS {phase}");
        }
        return;
    }
    let mut context = tauri::generate_context!();
    assert!(args[2].starts_with("local.cotidie.notescheck."));
    context.config_mut().identifier = args[2].clone();
    let tray_check = args[1] == "restart";
    let appearance_script;
    let script = if args[1] == "recovery" {
        r#"
 const entry=[...document.querySelectorAll('.highlights.notes .entry')].find(el=>el.textContent.includes('Disposable note'))
 entry.click()
 ;(await find('.document summary')).click()
 ;[...document.querySelectorAll('.pop button')].find(b=>b.textContent==='Archive').click()
 await find('.blank')
 document.querySelector('a[aria-label="Archive"]').click()
 ;(await find('.recovery-preview')).click()
 ;(await find('.recovery-actions .danger')).click()
 await find('.recovery-empty h2')
 await find('#collection-1')
 document.querySelector('#collection-1').click()
 await find('.recovery-preview')
 "#
    } else if args[1] == "recovery_restart" {
        r#"
 if(document.querySelector('.highlights.notes').textContent.includes('Disposable note'))throw Error()
 document.querySelector('a[aria-label="Archive"]').click()
 ;(await find('#collection-1')).click()
 ;(await find('.recovery-preview')).click()
 if(!(await find('.tag-details section')).textContent.includes('Restart check'))throw Error()
 ;(await find('.recovery-actions .tag-primary')).click()
 await find('.tag-pane .recovery-empty')
 document.querySelector('#collection-0').click()
 ;(await find('.recovery-preview')).click()
 ;(await find('.recovery-actions .tag-primary')).click()
 await find('.tag-pane .recovery-empty')
 "#
    } else if args[1] == "recovery_verify" {
        r#"
 const entry=[...document.querySelectorAll('.highlights.notes .entry')].find(el=>el.textContent.includes('Disposable note'))
 entry.click()
 await find('.tiptap a[download="sample.txt"]')
 await find('[aria-label="Remove tag Test Tag"]')
 ;(await find('.document summary')).click()
 ;[...document.querySelectorAll('.pop button')].find(b=>b.textContent==='Delete to Trash').click()
 await find('.blank')
 document.querySelector('a[aria-label="Archive"]').click()
 ;(await find('#collection-1')).click()
 ;(await find('.recovery-preview')).click()
 ;(await find('.recovery-actions .danger')).click()
 const confirm=await find('dialog[open] input')
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(confirm,'DELETE')
 confirm.dispatchEvent(new Event('input',{bubbles:true}))
 ;(await find('dialog[open] .tag-danger:not(:disabled)')).click()
 await find('.tag-pane .recovery-empty')
 document.querySelector('a[aria-label="Tags"]').click()
 if(!(await find('.tag-select')).textContent.includes('2 items'))throw Error()
 ;(await find('[aria-label="Delete tag"]')).click()
 ;(await find('dialog[open] .tag-danger')).click()
 while(document.querySelector('.tag-select'))await new Promise(r=>setTimeout(r,20))
 document.querySelector('a[aria-label="Archive"]').click()
 ;(await find('#collection-2')).click()
 ;(await find('.recovery-preview')).click()
 if(!(await find('.tag-details dl')).textContent.includes('2 linked documents'))throw Error()
 ;(await find('.recovery-actions .tag-primary')).click()
 await find('.tag-pane .recovery-empty')
 document.querySelector('a[aria-label="Tags"]').click()
 if(!(await find('.tag-select')).textContent.includes('2 items'))throw Error()
 "#
    } else if args[1] == "appearance" {
        r#"
 document.querySelector('a[aria-label="Settings"]').click()
 const input=await find('[aria-label="Soft Dawn start"]')
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'04:32')
 input.dispatchEvent(new Event('input',{bubbles:true}))
 await find('.periods input[value="04:32"]')
 document.querySelector('.options input').click()
 document.querySelector('.previews [data-theme="lunar-stillness"]').click()
 await find('html[data-theme="lunar-stillness"]')
 "#
    } else if let Some(next) = match args[1].as_str() {
        "lunar-stillness" => Some("soft-dawn"),
        "soft-dawn" => Some("quiet-sage"),
        "quiet-sage" => Some("amber-dusk"),
        "amber-dusk" => Some("lunar-stillness"),
        _ => None,
    } {
        appearance_script = format!(
            r#"
 if(document.documentElement.dataset.theme!=='{}')throw Error()
 await find('.landscapes [data-visible="true"][data-scene="{}"]')
 document.querySelector('a[aria-label="Settings"]').click()
 await find('.modes input[value="fixed"]:checked')
 if(document.querySelector('.options input').checked)throw Error()
 document.querySelector('.modes input[value="adaptive"]').click()
 await find('.periods input[value="04:32"]')
 document.querySelector('.previews [data-theme="{next}"]').click()
 await find('html[data-theme="{next}"]')
 "#,
            args[1], args[1]
        );
        &appearance_script
    } else if args[1] == "create" {
        r#"
 document.querySelector('.action.primary').click()
 const title=await find('.note-title')
 const editor=await find('.tiptap')
 editor.focus()
 document.execCommand('insertText',false,'Restart check')
 const input=await find('.document input[type=file]')
 const files=new DataTransfer()
 files.items.add(new File(['Disposable'],'sample.txt'))
 input.files=files.files
 input.dispatchEvent(new Event('change',{bubbles:true}))
 await find('.tiptap a[download]')
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title,'Disposable note')
 title.dispatchEvent(new Event('input',{bubbles:true}))
 "#
    } else if args[1] == "calendar" {
        r#"
 document.querySelector('a[aria-label="Calendar"]').click()
 await find('.day-card')
 if(document.querySelectorAll('.day-card').length!==2)throw Error()
 document.querySelector('[aria-label="Previous day"]').click()
 await find('.calendar-grid [aria-pressed="true"]:not([aria-current])')
 document.querySelector('[aria-label="Add note"]').click()
 const title=await find('.note-title')
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title,'Calendar check')
 title.dispatchEvent(new Event('input',{bubbles:true}))
 "#
    } else if args[1] == "calendar_restart" {
        r#"
 document.querySelector('a[aria-label="Calendar"]').click()
 const prev=await find('[aria-label="Previous day"]')
 await find('.calendar-grid [aria-current="date"][aria-pressed="true"]')
 prev.click()
 await find('.calendar-grid [aria-pressed="true"]:not([aria-current])')
 const card=await find('.day-card')
 if(!card.textContent.includes('Calendar check'))throw Error()
 card.click()
 const title=await find('.note-title')
 if(title.value!=='Calendar check')throw Error()
 "#
    } else if args[1] == "tags" {
        r#"
 document.querySelector('.highlights.notes .entry').click()
 ;(await find('.tags .button')).click()
 const input=await find('[aria-label="Tag name"]')
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Test Tag')
 input.dispatchEvent(new Event('input',{bubbles:true}))
 input.form.requestSubmit()
 await find('[aria-label="Remove tag Test Tag"]')
 document.querySelector('a[aria-label="Tags"]').click()
 await find('.tag-select')
 ;(await find('.tag-pane header button:nth-of-type(2)')).click()
 ;(await find('.tag-table label input[type=checkbox]')).click()
 ;(await find('.tag-table .tag-primary:not(:disabled)')).click()
 ;(await find('.assign-list input')).click()
 ;(await find('dialog button[type=submit]:not(:disabled)')).click()
 await find('.tag-table p')
 "#
    } else if args[1] == "tags_restart" {
        r#"
 document.querySelector('a[aria-label="Tags"]').click()
 const card=await find('.tag-select')
 if(!card.textContent.includes('Test Tag')||!card.textContent.includes('3 items'))throw Error()
 ;(await find('.tag-details section:last-of-type .related')).click()
 const title=await find('[aria-label="Entry title"]')
 if(title.value!=='Disposable entry')throw Error()
 "#
    } else if args[1] == "journal" {
        r#"
 document.querySelector('.prompt > button').click()
 const title=await find('[aria-label="Entry title"]')
 const editor=await find('.journal-space .tiptap')
 editor.focus()
 document.execCommand('insertText',false,'Journal restart check')
 await find('.journal-space .save svg')
 document.querySelector('[aria-label="Dismiss prompt"]').click()
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title,'Disposable entry')
 title.dispatchEvent(new Event('input',{bubbles:true}))
 "#
    } else if args[1] == "journal_restart" {
        r#"
 const item=await find('.highlights.journal .entry')
 if(!item.textContent.includes('Disposable entry'))throw Error()
 if(!document.querySelector('.highlights.notes .entry').textContent.includes('Disposable note'))throw Error()
 item.click()
 const editor=await find('.journal-space .tiptap')
 if(!editor.textContent.includes('Journal restart check')||document.querySelector('.reflection'))throw Error()
 "#
    } else {
        r#"
 const entry=await find('.highlights.notes .entry')
 if(!entry.textContent.includes('Disposable note'))throw Error()
 entry.click()
 const editor=await find('.tiptap')
 if(!editor.textContent.includes('Restart check')||!editor.querySelector('a[download="sample.txt"]'))throw Error()
 "#
    };
    let script = script.to_owned();
    let app = desktop::builder().build(context).unwrap();
    let handle = app.handle().clone();
    thread::spawn(move || {
        let window = loop {
            if let Some(window) = handle.get_webview_window("main") {
                break window;
            }
            thread::sleep(Duration::from_millis(20))
        };
        for _ in 0..400 {
            if window
                .state::<std::sync::atomic::AtomicBool>()
                .load(std::sync::atomic::Ordering::Acquire)
            {
                break;
            }
            thread::sleep(Duration::from_millis(50))
        }
        window.eval(format!(r#"(async()=>{{
 async function find(selector){{while(!document.querySelector(selector))await new Promise(r=>setTimeout(r,15));return document.querySelector(selector)}}
 await find('.home')
 {script}
 history.replaceState(null,'','#check-complete')
 }})()"#)).unwrap();
        for _ in 0..400 {
            if window.url().unwrap().fragment() == Some("check-complete") {
                assert!(window.is_visible().unwrap());
                if tray_check {
                    let option = handle.state::<tauri::menu::CheckMenuItem<tauri::Wry>>();
                    option.set_checked(true).unwrap();
                    window.close().unwrap();
                    for _ in 0..200 {
                        if !window.is_visible().unwrap() {
                            break;
                        }
                        thread::sleep(Duration::from_millis(25));
                    }
                    assert!(!window.is_visible().unwrap());
                    option.set_checked(false).unwrap();
                }
                window.close().unwrap();
                return;
            }
            thread::sleep(Duration::from_millis(25))
        }
        std::process::exit(3)
    });
    thread::spawn(|| {
        thread::sleep(Duration::from_secs(40));
        std::process::exit(2)
    });
    std::process::exit(app.run_return(|_, _| {}))
}
