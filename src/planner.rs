//! Both manual validation and automatic planning use the same interval checks.
use crate::model::*;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::time::{Duration, Instant};

#[derive(Debug, Serialize)]
pub struct Issue {
    pub mode: Mode,
    pub course: Id,
    pub reason: String,
}

struct Job<'a> {
    course: &'a Course,
    section: String,
    staff: HashSet<String>,
    length: u16,
}
impl<'a> Job<'a> {
    fn new(c: &'a Course, mode: Mode) -> Self {
        Self {
            course: c,
            section: normalize(&c.section),
            staff: c.staff(mode),
            length: c.duration(mode),
        }
    }
    fn same_group(&self, other: &Self) -> bool {
        self.course.department == other.course.department
            && self.course.year == other.course.year
            && (self.section.is_empty()
                || other.section.is_empty()
                || self.section == other.section)
    }
}
#[derive(Clone)]
struct Busy {
    id: Id,
    start: u16,
    end: u16,
    rooms: Vec<Id>,
    cross: bool,
}
struct Ban {
    start: u16,
    end: u16,
    room: Option<Id>,
    staff: Option<String>,
}
struct Day {
    key: String,
    bans: Vec<Ban>,
    busy: Vec<Busy>,
}
// A group of linked lessons shares one weekday regardless of insertion order.
// Differences are symmetric, including links against any member of the group.
#[derive(Default)]
struct DayRules {
    group: HashMap<Id, Id>,
    blocked: HashMap<Id, HashSet<u8>>,
    different: HashMap<Id, HashSet<Id>>,
    assigned: HashMap<Id, usize>,
}
impl DayRules {
    fn new(courses: &[Course]) -> Self {
        let mut rules = Self::default();
        for c in courses {
            rules.group.insert(c.id, c.id);
        }
        for c in courses {
            if let Some(other) = c.rules.linked
                && c.rules.relation == Relation::Same
            {
                let (a, b) = (rules.group[&c.id], rules.group[&other]);
                for x in rules.group.values_mut() {
                    if *x == b {
                        *x = a;
                    }
                }
            }
        }
        for c in courses {
            let a = rules.group[&c.id];
            if c.lesson > 0 {
                rules
                    .blocked
                    .entry(a)
                    .or_default()
                    .extend(c.rules.blocked.iter().copied());
            }
            if let Some(other) = c.rules.linked
                && c.rules.relation == Relation::Different
            {
                let b = rules.group[&other];
                rules.different.entry(a).or_default().insert(b);
                rules.different.entry(b).or_default().insert(a);
            }
        }
        rules
    }
    fn check(&self, id: Id, index: usize, day: u8) -> Fit<()> {
        let g = self.group[&id];
        if self.blocked.get(&g).is_some_and(|s| s.contains(&day)) {
            return Err(Failure::Excluded);
        }
        if self.assigned.get(&g).is_some_and(|i| *i != index) {
            return Err(Failure::Same);
        }
        if self.different.get(&g).is_some_and(|set| {
            set.iter()
                .any(|x| *x == g || self.assigned.get(x) == Some(&index))
        }) {
            return Err(Failure::Different);
        }
        Ok(())
    }
}
struct Engine<'a> {
    rules: DayRules,
    mode: Mode,
    cal: &'a Calendar,
    other_gap: u16,
    limit: usize,
    rooms: Vec<(Id, u16)>,
    jobs: HashMap<Id, Job<'a>>,
    other: HashMap<Id, Job<'a>>,
    days: Vec<Day>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
enum Failure {
    Excluded,
    Same,
    Different,
    Incomplete,
    Hours,
    Closed,
    StaffClosed,
    Staff,
    Group,
    Limit,
    Capacity,
    Room,
    InvalidRoom,
    Period,
    Disabled,
    Duplicate,
}
impl Failure {
    fn reason(self) -> &'static str {
        match self {
            Self::Excluded => "Bu gün ders veya aynı gün yapılacak bağlantılı ders için kapalı.",
            Self::Same => "Bağlantılı dersler aynı gün yapılmalı.",
            Self::Different => "Bağlantılı dersler farklı günlerde yapılmalı.",
            Self::Incomplete => {
                "Öğretim elemanını ve öğrenci mevcudunu Dersler ekranından tamamlayın."
            }
            Self::Hours => {
                "Saat uygun değil, oturum ara saatiyle kesişiyor veya gün bitimini aşıyor."
            }
            Self::Closed => "Bu zaman aralığı tüm fakülteye kapalı.",
            Self::StaffClosed => "Öğretim elemanı veya gözetmen bu aralıkta müsait değil.",
            Self::Staff => {
                "Öğretim elemanı veya gözetmenin başka bir görevi var ya da ara süresi yetersiz."
            }
            Self::Group => {
                "Aynı bölüm, sınıf ve şube için başka bir oturum var ya da ara süresi yetersiz."
            }
            Self::Limit => "Bu öğrenci grubunun günlük sınav sınırı doldu.",
            Self::Capacity => "Salon kapasitesi yetersiz. Mevcudu ve kapasiteyi kontrol edin.",
            Self::Room => {
                "Uygun kapasitede boş salon yok. Salon kısıtlarını veya saatleri kontrol edin."
            }
            Self::InvalidRoom => {
                "Salon seçimi geçersiz. Ders için tek, sınav için bir veya birden fazla farklı salon seçin."
            }
            Self::Period => "Gün veya tarih, takvimin dışında.",
            Self::Disabled => "Bu ders silinmiş veya bu programdaki süresi sıfır.",
            Self::Duplicate => "Aynı ders kaydı takvimde iki kez kullanılamaz.",
        }
    }
}
type Fit<T> = Result<T, Failure>;
struct Choice {
    rooms: Vec<Id>,
    score: u64,
}
fn overlaps(a: u16, b: u16, c: u16, d: u16, gap: u16) -> bool {
    a < d + gap && c < b + gap
}

impl<'a> Engine<'a> {
    fn new(doc: &'a Document, mode: Mode) -> Self {
        let mut rooms = doc
            .rooms
            .iter()
            .filter(|r| r.capacity(mode) > 0)
            .map(|r| (r.id, r.capacity(mode)))
            .collect::<Vec<_>>();
        rooms.sort_by_key(|&(id, n)| (std::cmp::Reverse(n), id));
        let jobs = doc
            .courses
            .iter()
            .map(|c| (c.id, Job::new(c, mode)))
            .collect();
        let other: HashMap<_, _> = doc
            .courses
            .iter()
            .map(|c| (c.id, Job::new(c, mode.other())))
            .collect();
        let mut days = vec![];
        for key in doc.days(mode) {
            let bans = doc
                .blocks
                .iter()
                .filter(|b| b.mode == mode && (b.day == "*" || b.day == key))
                .map(|b| Ban {
                    start: b.start,
                    end: b.end,
                    room: if matches!(b.target, Target::Room) {
                        b.value.parse().ok()
                    } else {
                        None
                    },
                    staff: if matches!(b.target, Target::Staff) {
                        Some(staff_key(&b.value))
                    } else {
                        None
                    },
                })
                .collect();
            let mut busy = vec![];
            if doc.simultaneous {
                for e in &doc.calendar(mode.other()).entries {
                    if day_number(&key, mode) == day_number(&e.day, mode.other())
                        && let Some(j) = other.get(&e.course)
                    {
                        busy.push(Busy {
                            id: e.course,
                            start: e.start,
                            end: e.start + j.length,
                            rooms: e.rooms.clone(),
                            cross: true,
                        });
                    }
                }
            }
            days.push(Day { key, bans, busy });
        }
        Self {
            mode,
            rules: DayRules::new(&doc.courses),
            cal: doc.calendar(mode),
            other_gap: doc.calendar(mode.other()).gap,
            limit: doc.daily_limit as usize,
            rooms,
            jobs,
            other,
            days,
        }
    }
    fn reset(&mut self) {
        self.rules.assigned.clear();
        for d in &mut self.days {
            d.busy.retain(|b| b.cross);
        }
    }
    fn place(&mut self, idx: usize, e: &Entry) {
        if self.mode == Mode::Lesson {
            self.rules.assigned.insert(self.rules.group[&e.course], idx);
        }
        self.days[idx].busy.push(Busy {
            id: e.course,
            start: e.start,
            end: e.start + self.jobs[&e.course].length,
            rooms: e.rooms.clone(),
            cross: false,
        });
    }
    fn verify(&mut self, e: &Entry) -> Fit<()> {
        let Some(j) = self.jobs.get(&e.course).filter(|j| j.length > 0) else {
            return Err(Failure::Disabled);
        };
        let index = self
            .days
            .iter()
            .position(|d| d.key == e.day)
            .ok_or(Failure::Period)?;
        self.check(index, j, e.start, Some(&e.rooms))?;
        self.place(index, e);
        Ok(())
    }
    fn check(&self, index: usize, j: &Job, start: u16, requested: Option<&[Id]>) -> Fit<Choice> {
        let day = &self.days[index];
        if !j.course.ready() {
            return Err(Failure::Incomplete);
        }
        if self.mode == Mode::Lesson {
            self.rules
                .check(j.course.id, index, day.key.as_bytes()[0] - b'0')?;
        }
        let end = start + j.length;
        if !self.cal.fits(start, end) {
            return Err(Failure::Hours);
        }
        let mut blocked = Vec::new();
        for b in &day.bans {
            if !overlaps(start, end, b.start, b.end, 0) {
                continue;
            }
            if let Some(id) = b.room {
                blocked.push(id);
            } else if let Some(ref name) = b.staff {
                if j.staff.contains(name) {
                    return Err(Failure::StaffClosed);
                }
            } else {
                return Err(Failure::Closed);
            }
        }
        let mut same_day = 0;
        // A common exam counts once for every section. Disjoint sections
        // contribute their maximum individual load, not their sum.
        let mut by_section = HashMap::<&str, usize>::new();
        let mut simultaneous = 0;
        let mut nearest = 1440;
        for b in &day.busy {
            let other = if b.cross {
                &self.other[&b.id]
            } else {
                &self.jobs[&b.id]
            };
            let group = j.same_group(other);
            if group && !b.cross {
                if self.mode == Mode::Exam && j.section.is_empty() && !other.section.is_empty() {
                    *by_section.entry(other.section.as_str()).or_default() += 1;
                } else {
                    same_day += 1;
                }
                nearest = nearest.min(if b.end <= start {
                    start - b.end
                } else {
                    b.start.saturating_sub(end)
                });
            }
            let gap = if b.cross {
                self.cal.gap.max(self.other_gap)
            } else {
                self.cal.gap
            };
            if overlaps(start, end, b.start, b.end, gap) {
                if group {
                    return Err(Failure::Group);
                }
                if !j.staff.is_disjoint(&other.staff) {
                    return Err(Failure::Staff);
                }
                blocked.extend_from_slice(&b.rooms);
                simultaneous += 1;
            }
        }
        same_day += by_section.values().copied().max().unwrap_or(0);
        if self.mode == Mode::Exam && same_day >= self.limit {
            return Err(Failure::Limit);
        }
        let size = u32::from(j.course.size);
        let (rooms, cap) = if let Some(ids) = requested {
            if ids.is_empty() || !unique(ids) || (self.mode == Mode::Lesson && ids.len() != 1) {
                return Err(Failure::InvalidRoom);
            }
            let mut cap = 0;
            for id in ids {
                let n = self
                    .rooms
                    .iter()
                    .find(|r| r.0 == *id)
                    .ok_or(Failure::InvalidRoom)?
                    .1;
                if blocked.contains(id) {
                    return Err(Failure::Room);
                }
                cap += u32::from(n);
            }
            if cap < size {
                return Err(Failure::Capacity);
            }
            (ids.to_vec(), cap)
        } else {
            choose_rooms(&self.rooms, &blocked, size, self.mode).ok_or(Failure::Room)?
        };
        // Prioritize fewer rooms and distribute each cohort across days. In a tie,
        // prefer a short gap between classes and spread the faculty's room load.
        let distance = if self.mode == Mode::Lesson && same_day > 0 {
            nearest as u64
        } else {
            0
        };
        let score = (rooms.len() as u64 - 1) * 150_000
            + same_day as u64 * 10_000
            + simultaneous * 500
            + distance
            + u64::from(cap - size) * 4
            + day.busy.len() as u64 * 60
            + start as u64 / 8;
        Ok(Choice { rooms, score })
    }
    fn find(&self, id: Id, pass: usize) -> Result<(usize, Entry), String> {
        let j = &self.jobs[&id];
        if !j.course.ready() {
            return Err(Failure::Incomplete.reason().into());
        }
        let mut best = None;
        let mut low = u64::MAX;
        let mut reasons: Vec<(Failure, u32)> = vec![];
        if choose_rooms(&self.rooms, &[], u32::from(j.course.size), self.mode).is_none() {
            return Err(Failure::Capacity.reason().to_owned());
        }
        for (idx, day) in self.days.iter().enumerate() {
            for &start in &self.cal.starts {
                match self.check(idx, j, start, None) {
                    Ok(choice) => {
                        let noise = if pass == 0 {
                            0
                        } else {
                            mix(id, pass * 7919 + idx * 97 + start as usize) % 650
                        };
                        let score = choice.score + noise;
                        if score < low {
                            low = score;
                            best = Some((
                                idx,
                                Entry {
                                    course: id,
                                    day: day.key.clone(),
                                    start,
                                    rooms: choice.rooms,
                                    locked: false,
                                },
                            ));
                        }
                    }
                    Err(cause) => {
                        if let Some((_, count)) = reasons.iter_mut().find(|r| r.0 == cause) {
                            *count += 1
                        } else {
                            reasons.push((cause, 1));
                        }
                    }
                }
            }
        }
        best.ok_or_else(|| {
            reasons.sort_by_key(|a| std::cmp::Reverse(a.1));
            let mut parts = reasons
                .iter()
                .filter(|a| a.0 != Failure::Hours)
                .take(2)
                .map(|r| r.0.reason())
                .collect::<Vec<_>>();
            if parts.is_empty() {
                parts.push(Failure::Hours.reason());
            }
            parts.join(" ")
        })
    }
}

// Largest-first gives the minimum room count. Substitute smaller rooms if they
// still fit. The search does not claim to optimize global spare capacity.
fn choose_rooms(
    rooms: &[(Id, u16)],
    unavailable: &[Id],
    size: u32,
    mode: Mode,
) -> Option<(Vec<Id>, u32)> {
    let mut chosen = vec![];
    let mut total = 0;
    for &(id, n) in rooms {
        if unavailable.contains(&id) {
            continue;
        }
        if total < size {
            if !chosen.is_empty() && mode == Mode::Lesson {
                return None;
            }
            chosen.push((id, n));
            total += u32::from(n);
        } else if let Some(r) = chosen
            .iter_mut()
            .find(|r| r.1 > n && total - u32::from(r.1) + u32::from(n) >= size)
        {
            total = total - u32::from(r.1) + u32::from(n);
            *r = (id, n);
            chosen.sort_by_key(|r| std::cmp::Reverse(r.1));
        }
    }
    (total >= size).then(|| (chosen.into_iter().map(|r| r.0).collect(), total))
}
fn mix(id: Id, salt: usize) -> u64 {
    let x = (u64::from(id) ^ (salt as u64).wrapping_mul(0x9e3779b9)).wrapping_mul(0x45d9f3b);
    (x ^ (x >> 16)).wrapping_mul(0x45d9f3b)
}

/// Revalidate after a change. Prefer locked placements. Callers must get
/// confirmation before committing a document that lost any placements.
pub fn review(doc: &mut Document) -> Check<Vec<Issue>> {
    doc.validate()?;
    let mut issues = vec![];
    for mode in [Mode::Lesson, Mode::Exam] {
        let mut entries = std::mem::take(&mut doc.calendar_mut(mode).entries);
        entries.sort_by_key(|e| !e.locked);
        let mut engine = Engine::new(doc, mode);
        let mut seen = HashSet::new();
        entries.retain(|e| {
            let result = if !seen.insert(e.course) {
                Err(Failure::Duplicate)
            } else {
                engine.verify(e)
            };
            if let Err(fail) = result {
                issues.push(Issue {
                    mode,
                    course: e.course,
                    reason: fail.reason().to_owned(),
                });
                false
            } else {
                true
            }
        });
        doc.calendar_mut(mode).entries = entries;
    }
    Ok(issues)
}

pub fn validate_schedule(doc: &Document) -> Check<()> {
    if let Some(i) = review(&mut doc.clone())?.first() {
        let title = doc
            .courses
            .iter()
            .find(|c| c.id == i.course)
            .map(|c| c.title.as_str())
            .unwrap_or("");
        return Err(format!("{} · {} — {}", i.mode.name(), title, i.reason));
    }
    Ok(())
}

pub fn solve(doc: &mut Document, mode: Mode) -> Check<Vec<Issue>> {
    validate_schedule(doc)?;
    let mut engine = Engine::new(doc, mode);
    let pinned = doc
        .calendar(mode)
        .entries
        .iter()
        .filter(|e| e.locked)
        .cloned()
        .collect::<Vec<_>>();
    let mut order = doc
        .courses
        .iter()
        .filter(|c| c.duration(mode) > 0 && !pinned.iter().any(|e| e.course == c.id))
        .collect::<Vec<_>>();
    let weights: HashMap<Id, usize> = order
        .iter()
        .map(|c| {
            let j = &engine.jobs[&c.id];
            let rivals = engine
                .jobs
                .values()
                .filter(|k| k.length > 0 && (j.same_group(k) || !j.staff.is_disjoint(&k.staff)))
                .count();
            let bans = engine
                .days
                .iter()
                .flat_map(|d| &d.bans)
                .filter(|b| b.staff.as_ref().is_some_and(|s| j.staff.contains(s)))
                .count();
            (
                c.id,
                usize::from(j.length) * 2
                    + usize::from(c.size) * 3
                    + rivals * 4
                    + bans * 15
                    + if mode == Mode::Lesson {
                        c.rules.blocked.len() * 400 + usize::from(c.rules.linked.is_some()) * 200
                    } else {
                        0
                    },
            )
        })
        .collect();
    let mut preferred = HashSet::new();
    let mut best: Option<(Vec<Entry>, Vec<Issue>)> = None;
    let deadline = Instant::now() + Duration::from_secs(3);
    for pass in 0..12 {
        engine.reset();
        for e in &pinned {
            engine.verify(e).map_err(|f| f.reason().to_owned())?;
        }
        order.sort_by_key(|c| {
            let noise = if pass == 0 {
                0
            } else {
                (mix(c.id, pass) % 150) as usize
            };
            (
                !preferred.contains(&c.id),
                std::cmp::Reverse(weights[&c.id] + noise),
                c.id,
            )
        });
        let mut placed = pinned.clone();
        let mut missed = vec![];
        for c in &order {
            if Instant::now() > deadline {
                missed.push(Issue {
                    mode,
                    course: c.id,
                    reason: "Arama süresi doldu. Aralığı daraltın veya bazı oturumları sabitleyin."
                        .into(),
                });
                continue;
            }
            match engine.find(c.id, pass) {
                Ok((idx, e)) => {
                    engine.place(idx, &e);
                    placed.push(e);
                }
                Err(reason) => missed.push(Issue {
                    mode,
                    course: c.id,
                    reason,
                }),
            }
        }
        preferred = missed.iter().map(|i| i.course).collect();
        if best.as_ref().is_none_or(|b| missed.len() < b.1.len()) {
            best = Some((placed, missed));
        }
        if preferred.is_empty() || Instant::now() > deadline {
            break;
        }
    }
    let (mut entries, mut issues) = best.unwrap();
    let old = &doc.calendar(mode).entries;
    if old.len() > entries.len() {
        entries = old.clone();
        issues = order
            .iter()
            .filter(|c| !old.iter().any(|e| e.course == c.id))
            .map(|c| Issue {
                mode,
                course: c.id,
                reason: "Daha fazla yerleşim bulunamadı. Önceki program korundu.".into(),
            })
            .collect();
    }
    entries.sort_by_key(|e| (e.day.clone(), e.start, e.course));
    doc.calendar_mut(mode).entries = entries;
    validate_schedule(doc)?;
    Ok(issues)
}
