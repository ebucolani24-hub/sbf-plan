use sbf_plan::{model::*, planner, sample};
use std::{
    fs::{self, File, OpenOptions},
    io::Write,
    path::PathBuf,
};

fn persist(path: PathBuf, bytes: &[u8]) -> std::io::Result<()> {
    let tmp = path.with_extension("tmp");
    let mut f = File::create(&tmp)?;
    f.write_all(bytes)?;
    f.sync_all()?;
    drop(f);
    fs::rename(tmp, path)
}

pub struct Storage {
    pub dir: PathBuf,
    pub doc: Document,
    pub revision: u64,
}
impl Storage {
    pub fn load(dir: PathBuf) -> Check<Self> {
        let file = dir.join("program.json");
        let doc = if file.try_exists().map_err(|e| e.to_string())? {
            let bytes = fs::read(&file).map_err(|e| e.to_string())?;
            let mut data: Document = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
            if data.schema == 1 {
                let backup = dir.join("surum-0.1.json");
                if !backup.exists() {
                    persist(backup, &bytes).map_err(|e| e.to_string())?;
                }
                data.upgrade();
            }
            planner::validate_schedule(&data)?;
            data
        } else {
            sample::blank()
        };
        Ok(Self {
            dir,
            doc,
            revision: 0,
        })
    }
    pub fn save(&mut self, doc: Document, revision: u64) -> Check<()> {
        if revision != self.revision {
            return Err(
                "Başka bir pencerede değişiklik yapıldı. Sayfayı yenileyip tekrar deneyin.".into(),
            );
        }
        planner::validate_schedule(&doc)?;
        let bytes = serde_json::to_vec_pretty(&doc).map_err(|e| e.to_string())?;
        if bytes.len() > 19 * 1024 * 1024 {
            return Err(
                "Kayıt boyutu sınırına ulaşıldı. Yedek alın ve kullanılmayan programları kaldırın."
                    .into(),
            );
        }
        let prev = serde_json::to_vec_pretty(&self.doc).map_err(|e| e.to_string())?;
        persist(self.dir.join("onceki.json"), &prev)
            .map_err(|e| format!("Önceki kayıt korunamadı. {e}"))?;
        persist(self.dir.join("program.json"), &bytes)
            .map_err(|e| format!("Kaydedilemedi. {e}"))?;
        self.doc = doc;
        self.revision += 1;
        Ok(())
    }
    pub fn previous(&self) -> Check<Document> {
        let bytes = fs::read(self.dir.join("onceki.json"))
            .map_err(|_| "Önceki kayıt bulunamadı.".to_string())?;
        let mut doc: Document = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
        doc.upgrade();
        planner::validate_schedule(&doc)?;
        Ok(doc)
    }
}
pub fn session_file(dir: &std::path::Path) -> std::io::Result<File> {
    fs::create_dir_all(dir)?;
    OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(dir.join("oturum.lockfile"))
}
