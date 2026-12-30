#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]
mod platform;
mod storage;
use sbf_plan::{model::*, planner, sample};
use serde::Deserialize;
use serde_json::{Value, json};
use std::{
    env,
    io::{self, Read, Write},
    path::PathBuf,
    time::{Duration, Instant},
};
use storage::Storage;
use tiny_http::{Header, Method, Request, Response, Server};

const MAX_BYTES: u64 = 4 * 1024 * 1024;
const VERSION: &str = env!("CARGO_PKG_VERSION");

fn browser_url(url: &str) -> io::Result<()> {
    let valid = url
        .strip_prefix("http://127.0.0.1:")
        .and_then(|x| x.split_once("/#"))
        .is_some_and(|(port, key)| {
            port.parse::<u16>().is_ok()
                && key.len() == 64
                && key.bytes().all(|c| c.is_ascii_hexdigit())
        });
    if !valid {
        return Err(io::Error::other(
            "Uygulama başlatılıyor. Birkaç saniye sonra yeniden deneyin.",
        ));
    }
    if !platform::open(url) {
        return Err(io::Error::other(format!(
            "Tarayıcı açılamadı. Bu adresi açın\n{url}"
        )));
    }
    Ok(())
}
fn respond(req: Request, status: u16, mime: &str, data: impl AsRef<[u8]>) {
    let mut res = Response::from_data(data.as_ref()).with_status_code(status);
    for (key, val) in [
        ("Content-Type", mime),
        ("Cache-Control", "no-store"),
        ("X-Content-Type-Options", "nosniff"),
        ("Referrer-Policy", "no-referrer"),
        ("X-Frame-Options", "DENY"),
        (
            "Content-Security-Policy",
            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.github.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        ),
    ] {
        res.add_header(Header::from_bytes(key, val).unwrap());
    }
    let _ = req.respond(res);
}
fn reply(req: Request, result: Check<Value>) {
    let (status, body) = match result {
        Ok(val) => (200, val),
        Err(e) => (400, json!({"error":e})),
    };
    respond(
        req,
        status,
        "application/json; charset=utf-8",
        body.to_string(),
    );
}
#[derive(Deserialize)]
struct Command {
    doc: Document,
    revision: u64,
    mode: Option<Mode>,
}
fn api(req: &mut Request, db: &mut Storage) -> Check<Value> {
    if req.method() == &Method::Get {
        return match req.url() {
            "/api/state" => Ok(
                json!({"doc":db.doc,"revision":db.revision,"version":VERSION,
                "repo":option_env!("SBF_REPOSITORY"),"backup":db.dir.join("onceki.json").is_file()}),
            ),
            "/api/ping" => Ok(json!(true)),
            "/api/blank" => Ok(json!(sample::blank())),
            "/api/previous" => Ok(json!(db.previous()?)),
            "/api/example" => Ok(json!(sample::example()?)),
            _ => Err("Bilinmeyen istek.".into()),
        };
    }
    if req.method() != &Method::Post {
        return Err("Geçersiz işlem.".into());
    }
    let mut bytes = Vec::new();
    req.as_reader()
        .take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err("Veri boyutu 4 MB'ı aşıyor.".into());
    }
    let Command {
        mut doc,
        revision,
        mode,
    } = serde_json::from_slice(&bytes).map_err(|e| format!("Kayıt biçimi geçersiz. {e}"))?;
    match req.url() {
        "/api/review" => {
            let issues = planner::review(&mut doc)?;
            Ok(json!({"doc":doc,"issues":issues}))
        }
        "/api/solve" => {
            let issues = planner::solve(&mut doc, mode.ok_or("Program türü eksik.")?)?;
            Ok(json!({"doc":doc,"issues":issues}))
        }
        "/api/save" => {
            db.save(doc, revision)?;
            Ok(json!({"revision":db.revision}))
        }
        _ => Err("Bilinmeyen işlem.".into()),
    }
}

fn run(no_open: bool) -> io::Result<()> {
    let args = env::args_os().collect::<Vec<_>>();
    let dir = if let Some(i) = args.iter().position(|s| s == "--data-dir") {
        PathBuf::from(
            args.get(i + 1)
                .ok_or_else(|| io::Error::other("Veri klasörü eksik."))?,
        )
    } else {
        let home = env::var_os("LOCALAPPDATA")
            .or_else(|| env::var_os("HOME"))
            .ok_or_else(|| io::Error::other("Kullanıcı klasörü bulunamadı."))?;
        PathBuf::from(home).join("SbfPlan")
    };
    let mut lock = storage::session_file(&dir)?;
    match lock.try_lock() {
        Ok(()) => (),
        Err(std::fs::TryLockError::WouldBlock) => {
            // An exclusive file lock lets a second launch reopen the existing session.
            let mut url = String::new();
            std::fs::File::open(dir.join("adres.txt"))?
                .take(160)
                .read_to_string(&mut url)?;
            if no_open {
                println!("{url}");
                return Ok(());
            }
            return browser_url(&url);
        }
        Err(std::fs::TryLockError::Error(e)) => return Err(e),
    }
    lock.set_len(0)?;
    lock.write_all(VERSION.as_bytes())?;
    let mut db = Storage::load(dir.clone()).map_err(|e| {
        io::Error::other(format!(
            "Program verileri açılamadı.\n{e}\n\nKayıtlar değiştirilmedi. Yedek klasörü\n{}",
            dir.display()
        ))
    })?;
    let server = Server::http("127.0.0.1:0").map_err(|e| io::Error::other(e.to_string()))?;
    let host = server.server_addr().to_string();
    let key = platform::random()?
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    let url = format!("http://{host}/#{key}");
    let address = dir.join("adres.txt");
    std::fs::write(&address, &url)?;
    if no_open {
        println!("{url}");
        io::stdout().flush()?;
    } else {
        browser_url(&url)?;
    }
    let mut last = Instant::now();
    while last.elapsed() < Duration::from_secs(300) {
        let Some(mut req) = server.recv_timeout(Duration::from_secs(3))? else {
            continue;
        };
        let header = |name: &str| {
            req.headers()
                .iter()
                .find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(name))
                .map(|h| h.value.as_str())
        };
        if header("Host") != Some(host.as_str())
            || header("Origin").is_some_and(|v| v != format!("http://{host}"))
        {
            respond(req, 403, "text/plain", "403");
            continue;
        }
        if req.url().starts_with("/api/") {
            if header("X-Sbf-Token") != Some(key.as_str()) {
                respond(req, 403, "text/plain", "403");
                continue;
            }
            last = Instant::now();
            if req.method() == &Method::Post && req.url() == "/api/stop" {
                reply(req, Ok(json!(true)));
                break;
            }
            let result = api(&mut req, &mut db);
            reply(req, result);
        } else if req.method() == &Method::Get {
            match req.url() {
                "/" => respond(
                    req,
                    200,
                    "text/html; charset=utf-8",
                    include_str!("../ui/index.html"),
                ),
                "/app.js" => respond(
                    req,
                    200,
                    "text/javascript; charset=utf-8",
                    concat!(
                        include_str!("../ui/common.js"),
                        "\n",
                        include_str!("../ui/views.js"),
                        "\n",
                        include_str!("../ui/forms.js"),
                        "\n",
                        include_str!("../ui/files.js"),
                        "\n",
                        include_str!("../ui/app.js")
                    ),
                ),
                "/style.css" => respond(
                    req,
                    200,
                    "text/css; charset=utf-8",
                    include_str!("../ui/style.css"),
                ),
                "/mark.svg" => respond(req, 200, "image/svg+xml", include_str!("../ui/mark.svg")),
                _ => respond(req, 404, "text/plain", "404"),
            }
        } else {
            respond(req, 405, "text/plain", "405");
        }
    }
    let _ = std::fs::remove_file(address);
    Ok(())
}
fn main() {
    let no_open = env::args_os().any(|s| s == "--no-open");
    if let Err(e) = run(no_open) {
        if no_open {
            eprintln!("{e}");
        } else {
            platform::alert(&e.to_string());
        }
        std::process::exit(1)
    }
}
