//! Twenty-one real WebView2 processes, isolated from the owner's profile. Build the frontend first.
#[allow(dead_code)]
#[path = "../src/main.rs"]
mod desktop;
use std::{process::Command, thread, time::Duration};
use tauri::Manager;

fn main() {
    let start = std::time::Instant::now();
    let args: Vec<_> = std::env::args().collect();
    if args.len() == 1 {
        let id = format!(
            "local.cotidie.notescheck.p{}t{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_millis()
        );
        for phase in [
            "create",
            "restart",
            "search",
            "search_restart",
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
            "preferences",
            "personalized",
            "reset",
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
    let Some(owner) = desktop::instance::acquire(&args[2]).unwrap() else {
        assert!(args[1] == "activate");
        return;
    };
    assert_ne!(args[1], "activate", "second process became an owner");
    let tray_check = args[1] == "preferences";
    let pending_note = args[1] == "create";
    let appearance_script;
    let profiling = args[1] == "profile";
    let script = if profiling {
        include_str!("profile.js")
    } else if args[1] == "folder" {
        r#"
document.querySelector('a[aria-label="Settings"]').click()
;(await find('[data-section="Data & Recovery"]')).click()
const open=await find('.setting-panel .card:not(.options) button')
if(open.textContent!=='Open Data Folder')throw Error()
open.click()
await new Promise(r=>setTimeout(r,1000))
if(document.querySelector('dialog[open]'))throw Error()
"#
    } else if args[1] == "reminder" {
        r#"
await new Promise(r=>setTimeout(r,2500))
let delivered=0
window.addEventListener('cotidie-reminder-shown',()=>delivered++)
document.querySelector('a[aria-label="Settings"]').click()
;(await find('[data-section="Notifications"]')).click()
await find('input[type=time]')
const [desktop,,daily]=document.querySelectorAll('.setting input[role=switch]')
desktop.click()
while(!desktop.checked)await new Promise(r=>setTimeout(r,25))
daily.click()
while(!daily.checked)await new Promise(r=>setTimeout(r,25))
const time=document.querySelector('input[type=time]')
const now=new Date()
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(time,[now.getHours(),now.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':'))
time.dispatchEvent(new Event('input',{bubbles:true}))
for(let i=0;i<120&&!delivered&&!document.querySelector('dialog[open]');i++)await new Promise(r=>setTimeout(r,80))
if(delivered!==1){
  history.replaceState(null,'','?'+(document.querySelector('dialog[open]')?'reminder-denied':'reminder-timeout')+location.hash)
  throw Error()
}
desktop.click()
while(desktop.checked)await new Promise(r=>setTimeout(r,25))
"#
    } else if args[1] == "preferences" {
        r#"
document.querySelector('a[aria-label="Settings"]').click()
const name=await find('[aria-label="Display name"]')
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(name,'Demo')
name.dispatchEvent(new Event('input',{bubbles:true}))
await new Promise(r=>setTimeout(r,50))
document.querySelector('form.setting button').click()
const field=async title=>{for(;;){const l=[...document.querySelectorAll('.setting')].find(e=>e.textContent.includes(title));if(l)return l.querySelector('input,select');await new Promise(r=>setTimeout(r,25))}}
const startup=await field('Startup workspace')
startup.value='Notes'
startup.dispatchEvent(new Event('change',{bubbles:true}))
for(const title of ['Minimize to system tray','Close to system tray']){
 const sw=await field(title);sw.click()
 while(!sw.checked)await new Promise(r=>setTimeout(r,25))
}
document.querySelector('[data-section="Appearance"]').click()
const motion=await field('Reduce motion')
motion.value='Reduce motion'
motion.dispatchEvent(new Event('change',{bubbles:true}))
await find('html[data-motion="Reduce motion"] .side-toggle:enabled')
if(!document.querySelector('.shell[data-narrow]')){
 window.dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,key:'\\'}))
 await find('.shell[data-sidebar="collapsed"]')
}
const sidebar=document.querySelector('.sidebar')
if(sidebar.offsetWidth!==68||sidebar.getAnimations({subtree:true}).length)throw Error()
document.querySelector('[data-section="Editor & Writing"]').click()
const spell=await field('Spell checking');spell.click()
while(!spell.checked)await new Promise(r=>setTimeout(r,25))
document.querySelector('[data-section="Data & Recovery"]').click()
await find('.setting-panel button')
while(!document.querySelector('.setting-panel').textContent.includes('Open Data Folder'))await new Promise(r=>setTimeout(r,25))
document.querySelector('a[aria-label="Home"]').click()
await find('.home')
if(!document.querySelector('h1').textContent.includes('Demo'))throw Error()
document.querySelector('.action.primary').click()
const input=await find('.note-title')
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Settings test')
input.dispatchEvent(new Event('input',{bubbles:true}))
"#
    } else if args[1] == "personalized" {
        r#"
const editor=await find('.paper [spellcheck="true"]')
if(!document.querySelector('.shell[data-sidebar="collapsed"]')||document.querySelector('.sidebar').offsetWidth!==68)throw Error()
if(!editor.spellcheck||document.querySelector('.note-title').value!=='Settings test')throw Error()
document.querySelector('a[aria-label="Settings"]').click()
await find('form.setting')
;[...document.querySelectorAll('.settings button')].find(b=>b.textContent==='Reset all preferences').click()
await find('dialog[open]')
;[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Reset').click()
await find('form.setting input[value=""]')
"#
    } else if args[1] == "reset" {
        r#"
if(!document.querySelector('.shell[data-sidebar="expanded"],.shell[data-narrow]'))throw Error()
if(document.querySelector('h1').textContent.includes('Demo'))throw Error()
const note=await find('.highlights.notes .entry')
if(!note.textContent.includes('Settings test'))throw Error()
document.querySelector('.sidebar .side-search').click()
await find('.quick-search input')
if(document.querySelector('.history-row,.quick-search .search-hit'))throw Error()
document.querySelector('[aria-label="Close search"]').click()
await new Promise(r=>setTimeout(r,25))
note.click()
await find('.paper [spellcheck="false"]')
"#
    } else if args[1] == "recovery" {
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
 document.querySelector('a[aria-label="Trash"]').click()
 await find('#collection-1[aria-selected="true"]')
 ;(await find('.recovery-preview')).click()
 if(!(await find('.tag-details section')).textContent.includes('Revised check'))throw Error()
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
 ;(await find('[data-section="Appearance"]')).click()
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
 ;(await find('[data-section="Appearance"]')).click()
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
    } else if args[1] == "search" {
        r#"
 const fill=(input,value)=>{
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value)
 input.dispatchEvent(new Event('input',{bubbles:true}))
 }
 document.querySelector('.sidebar .side-search').click()
 fill(await find('.quick-search input'),'sample.txt')
 ;(await find('.quick-search .search-hit')).click()
 const editor=await find('.tiptap')
 editor.dispatchEvent(new KeyboardEvent('keydown',{key:'f',ctrlKey:true,bubbles:true,cancelable:true}))
 fill(await find('[aria-label="Find in document"]'),'Restart')
 await find('.find-current')
 fill(await find('[aria-label="Replace with"]'),'Revised')
 ;[...document.querySelectorAll('.find-bar button')].find(el=>el.textContent.startsWith('Replace all')).click()
 while(!editor.textContent.includes('Revised check'))await new Promise(r=>setTimeout(r,20))
 "#
    } else if args[1] == "search_restart" {
        r#"
 document.querySelector('.sidebar .side-search').click()
 const query=await find('.history-row button')
 if(query.textContent!=='sample.txt')throw Error()
 await find('.quick-search .search-hit')
 const input=await find('.quick-search input')
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Revised check')
 input.dispatchEvent(new Event('input',{bubbles:true}))
 ;(await find('.quick-search mark')).click()
 const editor=await find('.tiptap')
 if(!editor.textContent.includes('Revised check')||!editor.querySelector('a[download="sample.txt"]'))throw Error()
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
    let app = desktop::builder(owner).build(context).unwrap();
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
        if profiling {
            println!("Process main to ready {:?}", start.elapsed());
            window.eval(script).unwrap();
            for _ in 0..1000 {
                if let Some(times) = window
                    .url()
                    .unwrap()
                    .fragment()
                    .and_then(|f| f.strip_prefix("timing-"))
                {
                    assert!(times.chars().all(|c| c.is_ascii_digit() || c == '-'));
                    println!("ms Home Journal Calendar Tags Archive Settings Notes create type flush media create switch Quick query: {times}");
                    window.close().unwrap();
                    return;
                }
                thread::sleep(Duration::from_millis(25));
            }
            std::process::exit(4)
        }
        window.eval(format!(r#"(async()=>{{
 async function find(selector){{while(!document.querySelector(selector))await new Promise(r=>setTimeout(r,15));return document.querySelector(selector)}}
 await find('.home,.writing')
 await new Promise(r=>setTimeout(r,150))
 {script}
 history.replaceState(null,'','#check-complete')
 }})()"#)).unwrap();
        for _ in 0..700 {
            match window.url().unwrap().query() {
                Some("reminder-denied") => std::process::exit(5),
                Some("reminder-timeout") => std::process::exit(6),
                _ => {}
            }
            if window.url().unwrap().fragment() == Some("check-complete") {
                assert!(window.is_visible().unwrap());
                if tray_check {
                    let option = handle.state::<desktop::tray::Tray>();
                    assert!(option.hide_on_close());
                    window.minimize().unwrap();
                    for _ in 0..200 {
                        if !window.is_visible().unwrap() {
                            break;
                        }
                        thread::sleep(Duration::from_millis(25))
                    }
                    assert!(!window.is_visible().unwrap());
                    desktop::tray::menu_action(
                        &handle,
                        tauri::menu::MenuEvent { id: "show".into() },
                        &option,
                    );
                    thread::sleep(Duration::from_millis(300));
                    assert!(window.is_visible().unwrap());
                    window.close().unwrap();
                    for _ in 0..200 {
                        if !window.is_visible().unwrap() {
                            break;
                        }
                        thread::sleep(Duration::from_millis(25));
                    }
                    assert!(!window.is_visible().unwrap());
                    desktop::tray::menu_action(
                        &handle,
                        tauri::menu::MenuEvent { id: "quit".into() },
                        &option,
                    );
                    return;
                }
                if pending_note && !window.is_decorated().unwrap() {
                    // Exercise the caption's actual close path with a pending title.
                    // The next launch checks the saved title, text and attachment.
                    window
                        .eval("document.querySelector('.caption-close')?.click()")
                        .unwrap();
                } else {
                    window.close().unwrap();
                }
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
