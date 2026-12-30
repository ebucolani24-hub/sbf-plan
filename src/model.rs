use chrono::{Datelike, NaiveDate};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

pub type Id = u32;
pub type Check<T> = Result<T, String>;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Lesson,
    Exam,
}
impl Mode {
    pub fn other(self) -> Mode {
        match self {
            Self::Lesson => Self::Exam,
            Self::Exam => Self::Lesson,
        }
    }
    pub fn name(self) -> &'static str {
        match self {
            Self::Lesson => "Ders",
            Self::Exam => "Sınav",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Course {
    #[serde(default)]
    pub rules: CourseRules,
    #[serde(default)]
    pub meta: CourseMeta,
    pub id: Id,
    pub code: String,
    pub title: String,
    pub department: u8,
    pub year: u8,
    pub section: String,
    pub teacher: String,
    pub supervisors: String,
    pub size: u16,
    pub lesson: u16,
    pub exam: u16,
}
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct CourseRules {
    pub blocked: Vec<u8>,
    pub linked: Option<Id>,
    pub relation: Relation,
}
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Relation {
    #[default]
    Any,
    Same,
    Different,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct CourseMeta {
    pub obs: Option<Id>,
    pub theory: Option<u8>,
    pub practice: Option<u8>,
    pub lab: Option<u8>,
    pub credit: Option<f64>,
    pub ects: Option<u8>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Templates {
    pub fall: Vec<Course>,
    pub spring: Vec<Course>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ClassDef {
    pub department: u8,
    pub year: u8,
    pub section: String,
    pub label: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Season {
    #[default]
    Fall,
    Spring,
}

impl Course {
    pub fn ready(&self) -> bool {
        self.size > 0 && !self.teacher.trim().is_empty()
    }
    pub fn duration(&self, mode: Mode) -> u16 {
        if mode == Mode::Lesson {
            self.lesson
        } else {
            self.exam
        }
    }
    pub fn staff(&self, mode: Mode) -> HashSet<String> {
        let extra = if mode == Mode::Exam {
            &self.supervisors
        } else {
            ""
        };
        self.teacher
            .split(';')
            .chain(extra.split(';'))
            .map(staff_key)
            .filter(|x| !x.is_empty())
            .collect()
    }
}

/// Match an instructor even if a common academic title is omitted in
/// another department's CSV file. Do not shorten any part of the actual name.
pub fn staff_key(s: &str) -> String {
    let name = normalize(&s.replace('.', " "));
    let mut rest = name.as_str();
    for title in [
        "profesör",
        "prof",
        "doçent",
        "doç",
        "araştırma görevlisi",
        "arş gör",
        "öğretim görevlisi",
        "öğr gör",
        "doktor",
        "dr",
        "öğretim üyesi",
        "öğr üyesi",
        "öğr üy",
    ] {
        if let Some(suffix) = rest.strip_prefix(title).and_then(|s| s.strip_prefix(' ')) {
            rest = suffix;
        }
    }
    rest.to_owned()
}

pub fn normalize(s: &str) -> String {
    s.replace(['İ', 'I', 'ı'], "i")
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Room {
    pub id: Id,
    pub name: String,
    pub lesson: u16,
    pub exam: u16,
}
impl Room {
    pub fn capacity(&self, mode: Mode) -> u16 {
        if mode == Mode::Lesson {
            self.lesson
        } else {
            self.exam
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Entry {
    pub course: Id,
    pub day: String,
    pub start: u16,
    pub rooms: Vec<Id>,
    pub locked: bool,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Calendar {
    pub days: Vec<u8>,
    pub starts: Vec<u16>,
    pub end: u16,
    pub break_start: u16,
    pub break_end: u16,
    pub gap: u16,
    pub entries: Vec<Entry>,
}
impl Calendar {
    pub fn fits(&self, start: u16, end: u16) -> bool {
        self.starts.contains(&start)
            && end <= self.end
            && (self.break_start == self.break_end
                || end <= self.break_start
                || start >= self.break_end)
    }
    fn validate(&self, mode: Mode) -> Check<()> {
        if self.days.is_empty()
            || self.days.iter().any(|d| !(1..=7).contains(d))
            || !unique(&self.days)
        {
            return Err(format!("{} için geçerli günler seçin.", mode.name()));
        }
        if self.starts.is_empty()
            || self.starts.len() > 40
            || !unique(&self.starts)
            || self.starts.iter().any(|s| *s >= self.end)
            || self.end > 1440
        {
            return Err(format!(
                "{} için gün bitiminden önce, en fazla 40 farklı başlangıç saati belirleyin.",
                mode.name()
            ));
        }
        if self.break_start > self.break_end || self.break_end > 1440 || self.gap > 240 {
            return Err("Ara saatlerini ve oturumlar arası süreyi kontrol edin.".into());
        }
        if self.entries.len() > 500
            || self
                .entries
                .iter()
                .any(|e| e.rooms.len() > 50 || e.day.len() > 10 || e.start >= 1440)
        {
            return Err("Takvim verisi geçersiz.".into());
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Target {
    All,
    Room,
    Staff,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Block {
    pub mode: Mode,
    pub day: String,
    pub start: u16,
    pub end: u16,
    pub target: Target,
    pub value: String,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Document {
    pub schema: u8,
    #[serde(default)]
    pub program_name: String,
    #[serde(default)]
    pub season: Season,
    #[serde(default)]
    pub classes: Vec<ClassDef>,
    #[serde(default)]
    pub defaults: Templates,
    #[serde(default)]
    pub archives: Vec<Document>,
    pub demo: bool,
    pub term: String,
    pub exam_name: String,
    pub from: NaiveDate,
    pub until: NaiveDate,
    pub daily_limit: u8,
    pub simultaneous: bool,
    pub courses: Vec<Course>,
    pub rooms: Vec<Room>,
    pub blocks: Vec<Block>,
    pub lesson: Calendar,
    pub exam: Calendar,
}

pub fn unique<T: std::hash::Hash + Eq>(v: &[T]) -> bool {
    v.iter().collect::<HashSet<_>>().len() == v.len()
}
fn text_ok(s: &str, max: usize, required: bool) -> bool {
    (!required || !s.trim().is_empty())
        && s.chars().count() <= max
        && !s.chars().any(|c| c.is_control())
}
pub fn weekday(date: NaiveDate) -> u8 {
    date.weekday().number_from_monday() as u8
}
pub fn day_number(s: &str, mode: Mode) -> Option<u8> {
    match mode {
        Mode::Lesson => s
            .parse::<u8>()
            .ok()
            .filter(|d| (1..=7).contains(d) && d.to_string() == s),
        Mode::Exam => s
            .parse::<NaiveDate>()
            .ok()
            .filter(|d| d.to_string() == s)
            .map(weekday),
    }
}
impl Document {
    pub fn upgrade(&mut self) {
        if self.schema != 1 {
            return;
        }
        self.schema = 2;
        self.program_name = if self.demo {
            "Örnek program".into()
        } else {
            self.term.clone()
        };
        self.season = if normalize(&self.term).contains("bahar") {
            Season::Spring
        } else {
            Season::Fall
        };
        if !self.demo {
            let list = match self.season {
                Season::Fall => &mut self.defaults.fall,
                Season::Spring => &mut self.defaults.spring,
            };
            *list = self.courses.clone();
        }
    }
    pub fn calendar(&self, mode: Mode) -> &Calendar {
        if mode == Mode::Lesson {
            &self.lesson
        } else {
            &self.exam
        }
    }
    pub fn calendar_mut(&mut self, mode: Mode) -> &mut Calendar {
        if mode == Mode::Lesson {
            &mut self.lesson
        } else {
            &mut self.exam
        }
    }
    pub fn days(&self, mode: Mode) -> Vec<String> {
        match mode {
            Mode::Lesson => (1..=7)
                .filter(|d| self.lesson.days.contains(d))
                .map(|d| d.to_string())
                .collect(),
            Mode::Exam => self
                .from
                .iter_days()
                .take_while(|d| *d <= self.until)
                .filter(|d| self.exam.days.contains(&weekday(*d)))
                .map(|d| d.to_string())
                .collect(),
        }
    }
    pub fn validate(&self) -> Check<()> {
        if self.schema != 2 {
            return Err("Bu yedek sürümü desteklenmiyor.".into());
        }
        if !text_ok(&self.program_name, 100, true) || self.archives.len() > 100 {
            return Err("Program adını kontrol edin. En fazla 100 program saklanabilir.".into());
        }
        let mut names = HashSet::from([normalize(&self.program_name)]);
        for other in &self.archives {
            if !other.archives.is_empty()
                || !other.defaults.fall.is_empty()
                || !other.defaults.spring.is_empty()
                || !names.insert(normalize(&other.program_name))
            {
                return Err(
                    "Her program için benzersiz bir ad kullanın. İç içe program kaydedilemez."
                        .into(),
                );
            }
            crate::planner::validate_schedule(other)?;
        }
        let mut groups = HashSet::new();
        if self.classes.len() > 500
            || self.classes.iter().any(|c| {
                c.department > 2
                    || !(1..=4).contains(&c.year)
                    || !text_ok(&c.section, 30, false)
                    || !text_ok(&c.label, 90, true)
                    || !groups.insert((c.department, c.year, normalize(&c.section)))
            })
        {
            return Err(
                "Sınıf adı girin ve her bölüm, sınıf ve şube için tek bir tanım kullanın.".into(),
            );
        }
        if !text_ok(&self.term, 90, true) || !text_ok(&self.exam_name, 60, true) {
            return Err("Dönem ve sınav adını kontrol edin.".into());
        }
        if self.from.year() < 2000
            || self.until.year() > 2200
            || !(0..=92).contains(&(self.until - self.from).num_days())
        {
            return Err(
                "Sınav aralığı 2000–2200 yılları içinde, en fazla 93 gün olmalıdır.".into(),
            );
        }
        if !(1..=20).contains(&self.daily_limit) {
            return Err("Günlük sınav sınırı 1–20 olmalıdır.".into());
        }
        if self.courses.len() > 500 || self.rooms.len() > 50 || self.blocks.len() > 500 {
            return Err("En çok 500 ders, 50 salon ve 500 kısıt eklenebilir.".into());
        }
        self.lesson.validate(Mode::Lesson)?;
        self.exam.validate(Mode::Exam)?;
        if self.days(Mode::Exam).is_empty() {
            return Err("Tarih aralığında seçili sınav günü yok.".into());
        }
        let mut ids = HashSet::new();
        let mut names = HashSet::new();
        for r in &self.rooms {
            if r.id == 0
                || !ids.insert(r.id)
                || !names.insert(normalize(&r.name))
                || !text_ok(&r.name, 40, true)
                || r.lesson == 0
                || r.lesson > 5000
                || r.exam > r.lesson
            {
                return Err("Salon adı benzersiz, ders kapasitesi 1–5000 ve sınav kapasitesi 0 ile ders kapasitesi arasında olmalıdır.".into());
            }
        }
        for b in &self.blocks {
            if b.start >= b.end
                || b.end > 1440
                || (b.day != "*" && day_number(&b.day, b.mode).is_none())
                || !text_ok(&b.note, 120, false)
                || !text_ok(&b.value, 120, false)
            {
                return Err("Kısıt tarihini, saat aralığını ve açıklamayı kontrol edin.".into());
            }
            match b.target {
                Target::Room if !b.value.parse::<Id>().is_ok_and(|id| ids.contains(&id)) => {
                    return Err("Bu salona bağlı zaman kısıtını önce kaldırın.".into());
                }
                Target::Staff if b.value.trim().is_empty() || b.value.contains(';') => {
                    return Err(
                        "Kısıt için tek bir öğretim elemanı veya gözetmen adı girin.".into(),
                    );
                }
                _ => (),
            }
        }
        validate_courses(&self.defaults.fall)?;
        validate_courses(&self.defaults.spring)?;
        validate_courses(&self.courses)
    }
}
fn validate_courses(courses: &[Course]) -> Check<()> {
    if courses.len() > 2000 {
        return Err("Bir yarıyılda en fazla 2.000 varsayılan ders saklayabilirsiniz.".into());
    }
    let mut ids = HashSet::new();
    for c in courses {
        let r = &c.rules;
        if !unique(&r.blocked)
            || r.blocked.iter().any(|d| !(1..=7).contains(d))
            || (r.linked.is_none() && r.relation != Relation::Any)
            || r.linked
                .is_some_and(|id| id == c.id || !courses.iter().any(|t| t.id == id))
        {
            return Err("Bağlantılı ders ve yasak gün seçimlerini kontrol edin.".into());
        }
        if c.id == 0
            || !ids.insert(c.id)
            || !text_ok(&c.code, 32, true)
            || !text_ok(&c.title, 140, true)
            || !text_ok(&c.section, 30, false)
            || !text_ok(&c.teacher, 300, false)
            || !text_ok(&c.supervisors, 500, false)
            || (!c.teacher.trim().is_empty() && c.staff(Mode::Lesson).is_empty())
            || c.meta.credit.is_some_and(|n| !(0.0..=100.0).contains(&n))
            || c.department > 2
            || !(1..=4).contains(&c.year)
            || c.size > 5000
            || (c.lesson == 0 && c.exam == 0)
            || [c.lesson, c.exam]
                .iter()
                .any(|v| *v != 0 && !(5..=720).contains(v))
        {
            return Err(format!(
                "{} dersinin kod, ad, şube, öğretim elemanı, mevcut ve sürelerini kontrol edin.",
                c.code.chars().take(32).collect::<String>()
            ));
        }
    }
    Ok(())
}
