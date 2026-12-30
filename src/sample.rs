use crate::{model::*, planner};

pub fn blank() -> Document {
    let rooms = [
        ("E2-Z02", 84),
        ("E2-Z03", 56),
        ("E2-Z04", 48),
        ("E2-Z05", 56),
        ("E2-Z06", 48),
        ("E2-Z08", 48),
    ]
    .into_iter()
    .enumerate()
    .map(|(i, (name, n))| Room {
        id: i as Id + 1,
        name: name.into(),
        lesson: n,
        exam: n / 2,
    })
    .collect();
    let calendar = Calendar {
        days: vec![1, 2, 3, 4, 5],
        starts: vec![510, 570, 630, 690, 780, 840, 900, 960],
        end: 1050,
        break_start: 740,
        break_end: 780,
        gap: 10,
        entries: vec![],
    };
    Document {
        schema: 2,
        program_name: "İlk programım".into(),
        season: Season::Fall,
        classes: vec![],
        defaults: Templates::default(),
        archives: vec![],
        demo: false,
        term: "2026–2027 Güz".into(),
        exam_name: "Yarıyıl sonu".into(),
        from: "2027-01-11".parse().unwrap(),
        until: "2027-01-22".parse().unwrap(),
        daily_limit: 2,
        simultaneous: false,
        rooms,
        courses: vec![],
        blocks: vec![],
        lesson: calendar.clone(),
        exam: Calendar {
            starts: vec![540, 630, 780, 870, 960],
            gap: 15,
            ..calendar
        },
    }
}

// All sample people, course codes,
// dates and enrolments are illustrative and can be discarded without saving.
pub fn example() -> Check<Document> {
    let mut d = blank();
    d.demo = true;
    d.program_name = "Örnek program".into();
    let data = [
        (
            0,
            1,
            "SY101",
            "Spor Yönetimine Giriş",
            "Deniz Kaya",
            46,
            1,
            510,
            3,
        ),
        (
            1,
            2,
            "AN203",
            "Antrenman Bilgisi",
            "Ece Akın",
            38,
            1,
            630,
            2,
        ),
        (2, 3, "BE305", "Motor Öğrenme", "Mert Yalın", 51, 1, 780, 4),
        (0, 4, "SY401", "Spor Hukuku", "Aylin Koç", 41, 1, 900, 5),
        (
            2,
            1,
            "BE101",
            "İnsan Anatomisi",
            "İlke Demir",
            61,
            2,
            510,
            1,
        ),
        (0, 2, "SY205", "Spor Ekonomisi", "Deniz Kaya", 47, 2, 630, 6),
        (1, 1, "AN103", "Sporcu Sağlığı", "Mert Yalın", 49, 2, 900, 4),
        (
            1,
            3,
            "AN301",
            "Egzersiz Fizyolojisi",
            "İlke Demir",
            43,
            3,
            510,
            5,
        ),
        (
            2,
            2,
            "BE201",
            "Öğretim İlke ve Yöntemleri",
            "Can Öz",
            34,
            3,
            630,
            3,
        ),
        (
            0,
            3,
            "SY307",
            "Spor Pazarlaması",
            "Aylin Koç",
            57,
            3,
            780,
            1,
        ),
        (
            1,
            4,
            "AN405",
            "Performans Analizi",
            "Ece Akın",
            33,
            3,
            900,
            2,
        ),
        (0, 1, "SY103", "Genel İşletme", "Can Öz", 40, 4, 510, 2),
        (
            1,
            2,
            "AN207",
            "Spor Psikolojisi",
            "Mert Yalın",
            44,
            4,
            780,
            6,
        ),
        (2, 4, "BE403", "Sınıf Yönetimi", "Can Öz", 42, 4, 900, 3),
        (2, 2, "BE205", "Hareket Eğitimi", "Ece Akın", 46, 5, 510, 6),
        (
            1,
            1,
            "AN105",
            "Spor Bilimine Giriş",
            "İlke Demir",
            48,
            5,
            630,
            5,
        ),
        (
            0,
            2,
            "SY209",
            "Spor Sosyolojisi",
            "Deniz Kaya",
            53,
            5,
            780,
            4,
        ),
    ];
    for (i, (department, year, code, title, teacher, size, day, start, room)) in
        data.into_iter().enumerate()
    {
        let id = (i + 1) as Id;
        d.courses.push(Course {
            id,
            department,
            year,
            code: code.into(),
            title: title.into(),
            teacher: teacher.into(),
            section: String::new(),
            supervisors: String::new(),
            size,
            lesson: 100,
            exam: 60,
            rules: CourseRules::default(),
            meta: CourseMeta::default(),
        });
        d.lesson.entries.push(Entry {
            course: id,
            day: day.to_string(),
            start,
            rooms: vec![room],
            locked: i == 0,
        });
    }
    planner::solve(&mut d, Mode::Exam)?;
    Ok(d)
}
