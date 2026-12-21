use tauri::{PhysicalPosition, PhysicalSize, WebviewWindow};

// Physical pixels throughout. Use wide intermediates for stale coordinates.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Rect {
    x: i64,
    y: i64,
    w: i64,
    h: i64,
}

fn fit(win: Rect, areas: &[Rect]) -> Option<Rect> {
    let overlap = |area: &&Rect| {
        let w = ((area.x + area.w).min(win.x + win.w) - area.x.max(win.x)).max(0);
        let h = ((area.y + area.h).min(win.y + win.h) - area.y.max(win.y)).max(0);
        w.saturating_mul(h)
    };
    let best = areas
        .iter()
        .filter(|a| a.w > 0 && a.h > 0)
        .max_by_key(overlap)?;
    let area = if overlap(&best) == 0 {
        areas.iter().find(|a| a.w > 0 && a.h > 0)?
    } else {
        best
    };
    let w = win.w.clamp(1, area.w);
    let h = win.h.clamp(1, area.h);
    Some(Rect {
        x: win.x.clamp(area.x, area.x + area.w - w),
        y: win.y.clamp(area.y, area.y + area.h - h),
        w,
        h,
    })
}

pub(super) fn recover(window: &WebviewWindow) -> tauri::Result<()> {
    if window.is_maximized()? || window.is_minimized()? {
        return Ok(());
    }
    let pos = window.outer_position()?;
    let size = window.outer_size()?;
    let win = Rect {
        x: pos.x.into(),
        y: pos.y.into(),
        w: size.width.into(),
        h: size.height.into(),
    };
    let mut monitors = window.available_monitors()?;
    if let Some(primary) = window.primary_monitor()? {
        monitors.sort_by_key(|m| m.position() != primary.position());
    }
    let areas = monitors
        .iter()
        .map(|m| {
            let a = m.work_area();
            Rect {
                x: a.position.x.into(),
                y: a.position.y.into(),
                w: a.size.width.into(),
                h: a.size.height.into(),
            }
        })
        .collect::<Vec<_>>();
    if let Some(target) = fit(win, &areas) {
        if target.w != win.w || target.h != win.h {
            let inner = window.inner_size()?;
            window.set_size(PhysicalSize::new(
                inner.width.saturating_sub((win.w - target.w) as u32).max(1),
                inner
                    .height
                    .saturating_sub((win.h - target.h) as u32)
                    .max(1),
            ))?;
        }
        if target.x != win.x || target.y != win.y {
            window.set_position(PhysicalPosition::new(target.x as i32, target.y as i32))?;
        }
    }
    Ok(())
}

#[test]
fn recovers_lost_displays_and_honors_negative_origins() {
    let main = Rect {
        x: 0,
        y: 0,
        w: 1920,
        h: 1040,
    };
    let left = Rect {
        x: -2560,
        y: -250,
        w: 2560,
        h: 1400,
    };
    let valid = Rect {
        x: -2200,
        y: -100,
        w: 1350,
        h: 850,
    };
    assert_eq!(fit(valid, &[main, left]), Some(valid));
    assert_eq!(
        fit(valid, &[main]),
        Some(Rect {
            x: 0,
            y: 0,
            ..valid
        })
    );
    assert_eq!(
        fit(
            Rect {
                x: i32::MAX.into(),
                y: -500,
                w: 4000,
                h: 3000
            },
            &[main]
        ),
        Some(main)
    );
    assert_eq!(
        fit(
            Rect {
                x: -10,
                y: -20,
                ..valid
            },
            &[main, left]
        ),
        Some(Rect {
            x: 0,
            y: 0,
            ..valid
        })
    );
    assert_eq!(fit(valid, &[]), None);
}
