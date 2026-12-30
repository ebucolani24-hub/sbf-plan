use sbf_plan::{model::*, planner::*, sample};
fn pair() -> Document {
    let mut d = sample::example().unwrap();
    d.courses.truncate(2);
    d.lesson.entries.clear();
    d.exam.entries.clear();
    d.lesson.days = vec![1];
    d.lesson.starts = vec![510];
    d.exam.starts = vec![540];
    d.until = d.from;
    d
}
fn entry(id: Id, room: Id) -> Entry {
    Entry {
        course: id,
        start: 510,
        day: "1".into(),
        rooms: vec![room],
        locked: true,
    }
}
#[test]
fn demo_is_valid() {
    let d = sample::example().unwrap();
    assert_eq!(d.exam.entries.len(), d.courses.len());
    validate_schedule(&d).unwrap();
}
#[test]
fn room_conflicts_even_across_departments() {
    let mut d = pair();
    d.lesson.entries = vec![entry(1, 2), entry(2, 2)];
    assert!(validate_schedule(&d).unwrap_err().contains("salon"));
}
#[test]
fn staff_normalized_and_busy_across_departments() {
    let mut d = pair();
    d.courses[1].teacher = " DENİZ  KAYA ".into();
    let issues = solve(&mut d, Mode::Lesson).unwrap();
    assert_eq!(issues.len(), 1);
    assert!(issues[0].reason.contains("gözetmen"));
}
#[test]
fn invigilators_are_busy_too() {
    let mut d = pair();
    d.courses[0].supervisors = "Ali; Ece Akın".into();
    assert_eq!(solve(&mut d, Mode::Exam).unwrap().len(), 1);
}
#[test]
fn common_section_blocks_all_but_distinct_sections_can_meet() {
    let mut d = pair();
    d.courses[1].department = 0;
    d.courses[1].year = 1;
    d.courses[1].section = "A".into();
    assert_eq!(solve(&mut d, Mode::Lesson).unwrap().len(), 1);
    d.courses[0].section = "B".into();
    assert!(solve(&mut d, Mode::Lesson).unwrap().is_empty());
}
#[test]
fn overlaps_and_required_gaps_are_exact() {
    let mut d = pair();
    d.lesson.entries = vec![entry(1, 1), entry(2, 1)];
    d.lesson.break_start = 0;
    d.lesson.break_end = 0;
    d.lesson.starts.extend([600, 610, 619, 620]);
    for t in [600, 610, 619] {
        d.lesson.entries[1].start = t;
        assert!(validate_schedule(&d).is_err());
    }
    d.lesson.entries[1].start = 620;
    validate_schedule(&d).unwrap();
    d.lesson.gap = 0;
    d.lesson.entries[1].start = 610;
    validate_schedule(&d).unwrap();
}
#[test]
fn exam_can_split_but_lessons_need_one_room() {
    let mut d = pair();
    d.courses.truncate(1);
    d.courses[0].size = 90;
    assert_eq!(solve(&mut d, Mode::Lesson).unwrap().len(), 1);
    assert!(solve(&mut d, Mode::Exam).unwrap().is_empty());
    assert_eq!(d.exam.entries[0].rooms.len(), 3);
    d.exam.entries[0].rooms = vec![1, 1, 1];
    assert!(validate_schedule(&d).is_err());
}
#[test]
fn unavailable_room_and_dates_are_respected() {
    let mut d = pair();
    d.until = d.from.succ_opt().unwrap();
    d.blocks.push(Block {
        mode: Mode::Exam,
        day: d.from.to_string(),
        start: 0,
        end: 1440,
        target: Target::All,
        value: String::new(),
        note: "Tatil".into(),
    });
    d.blocks.push(Block {
        mode: Mode::Exam,
        day: "*".into(),
        start: 550,
        end: 570,
        target: Target::Room,
        value: "1".into(),
        note: String::new(),
    });
    assert!(solve(&mut d, Mode::Exam).unwrap().is_empty());
    assert!(
        d.exam
            .entries
            .iter()
            .all(|e| e.day == d.until.to_string() && !e.rooms.contains(&1))
    );
}
#[test]
fn staff_unavailable_midway() {
    let mut d = pair();
    d.blocks.push(Block {
        mode: Mode::Lesson,
        day: "1".into(),
        start: 590,
        end: 620,
        target: Target::Staff,
        value: "Ece Akın".into(),
        note: String::new(),
    });
    assert_eq!(solve(&mut d, Mode::Lesson).unwrap()[0].course, 2);
}
#[test]
fn daily_limit_and_inclusive_date_range() {
    let mut d = pair();
    d.courses[1].department = 0;
    d.courses[1].year = 1;
    d.daily_limit = 1;
    d.exam.starts.push(630);
    assert_eq!(solve(&mut d, Mode::Exam).unwrap().len(), 1);
    d.until = d.from.succ_opt().unwrap();
    assert!(solve(&mut d, Mode::Exam).unwrap().is_empty());
    assert_ne!(d.exam.entries[0].day, d.exam.entries[1].day);
}
#[test]
fn manual_lock_survives_regeneration() {
    let mut d = pair();
    d.lesson.entries = vec![entry(2, 1)];
    solve(&mut d, Mode::Lesson).unwrap();
    assert!(d.lesson.entries.contains(&entry(2, 1)));
    d.rooms[0].lesson = 20;
    d.rooms[0].exam = 10;
    assert_eq!(review(&mut d).unwrap().len(), 1);
    assert!(!d.lesson.entries.iter().any(|e| e.course == 2));
}
#[test]
fn weekly_and_dated_events_can_be_checked_together() {
    let mut d = pair();
    d.lesson.entries.push(entry(1, 1));
    d.simultaneous = true;
    let issues = solve(&mut d, Mode::Exam).unwrap();
    assert_eq!(issues.len(), 1);
    assert_eq!(issues[0].course, 1);
    assert!(!d.exam.entries[0].rooms.contains(&1));
    d.simultaneous = false;
    assert!(solve(&mut d, Mode::Exam).unwrap().is_empty());
}
#[test]
fn breaks_never_silently_overrun() {
    let mut d = pair();
    d.lesson.starts = vec![690];
    assert_eq!(solve(&mut d, Mode::Lesson).unwrap().len(), 2);
}
#[test]
fn invalid_data_never_imports() {
    let mut d = pair();
    d.exam.days.clear();
    assert!(d.validate().is_err());
    let mut d = pair();
    d.from = d.until.succ_opt().unwrap();
    assert!(d.validate().is_err());
    let mut d = pair();
    d.rooms[0].exam = 99;
    assert!(d.validate().is_err());
    let mut d = pair();
    d.courses[1].id = 1;
    assert!(d.validate().is_err());
}
#[test]
fn daily_limit_applies_to_each_section_independently() {
    let mut d = pair();
    d.courses[1].department = 0;
    d.courses[1].year = 1;
    let mut common = d.courses[0].clone();
    common.id = 3;
    common.teacher = "Ali".into();
    d.courses[0].section = "1".into();
    d.courses[1].section = "2".into();
    d.courses.push(common);
    d.daily_limit = 2;
    d.exam.starts.push(630);
    d.exam.entries = vec![
        (1, 540, vec![1, 2]),
        (2, 540, vec![3, 4]),
        (3, 630, vec![1, 2]),
    ]
    .into_iter()
    .map(|(course, start, rooms)| Entry {
        course,
        start,
        rooms,
        locked: true,
        day: d.from.to_string(),
    })
    .collect();
    validate_schedule(&d).unwrap();
    d.daily_limit = 1;
    assert!(validate_schedule(&d).is_err());
}

#[test]
fn staff_titles_do_not_hide_conflicts() {
    let mut d = pair();
    d.courses[0].teacher = "Dr. Öğr. Üyesi Deniz Kaya".into();
    d.courses[1].teacher = "Doç.Dr. DENİZ KAYA".into();
    assert_eq!(solve(&mut d, Mode::Lesson).unwrap().len(), 1);
    assert_eq!(
        staff_key("Öğr. Gör. Dr. Deniz Kaya"),
        staff_key(" Deniz  Kaya ")
    );
}

#[test]
fn faculty_scale_independent_pairwise_check() {
    let mut d = pair();
    d.lesson = sample::blank().lesson;
    d.exam = sample::blank().exam;
    d.until = "2027-01-22".parse().unwrap();
    let mut c = d.courses[0].clone();
    d.courses.clear();
    for i in 0..96 {
        c.id = i + 1;
        c.department = (i % 3) as u8;
        c.year = ((i / 3) % 4 + 1) as u8;
        c.teacher = format!("Hoca {}", i % 20);
        c.size = 24 + (i % 13) as u16;
        d.courses.push(c.clone());
    }
    for mode in [Mode::Lesson, Mode::Exam] {
        let issues = solve(&mut d, mode).unwrap();
        let events = &d.calendar(mode).entries;
        assert_eq!(issues.len() + events.len(), 96);
        assert!(events.len() == 96, "{} atandı", events.len());
        for (i, e) in events.iter().enumerate() {
            let a = &d.courses[e.course as usize - 1];
            let cap: u32 = e
                .rooms
                .iter()
                .map(|id| u32::from(d.rooms[*id as usize - 1].capacity(mode)))
                .sum();
            assert!(cap >= u32::from(a.size));
            for f in events.iter().skip(i + 1).filter(|f| f.day == e.day) {
                let b = &d.courses[f.course as usize - 1];
                let distance = e.start.abs_diff(f.start);
                if distance < a.duration(mode) + d.calendar(mode).gap {
                    assert_ne!(a.teacher, b.teacher);
                    assert_ne!((a.year, a.department), (b.year, b.department));
                    assert!(!e.rooms.iter().any(|r| f.rooms.contains(r)));
                }
            }
        }
    }
}

#[test]
fn same_day_rule_is_symmetric_and_respects_exclusions() {
    let mut d = pair();
    d.lesson.days = vec![1, 2];
    d.courses[0].rules = CourseRules {
        linked: Some(2),
        blocked: vec![1],
        relation: Relation::Same,
    };
    assert!(solve(&mut d, Mode::Lesson).unwrap().is_empty());
    assert!(d.lesson.entries.iter().all(|e| e.day == "2"));
    for reversed in [true, false] {
        d.lesson.entries = vec![
            Entry {
                day: "2".into(),
                ..entry(1, 1)
            },
            entry(2, 2),
        ];
        if reversed {
            d.lesson.entries.reverse();
        }
        assert!(validate_schedule(&d).is_err());
    }
    d.lesson.entries.clear();
    assert!(solve(&mut d, Mode::Exam).unwrap().is_empty());
}
#[test]
fn different_day_and_locked_placements() {
    let mut d = pair();
    d.lesson.days = vec![1, 2];
    d.courses[1].rules = CourseRules {
        linked: Some(1),
        blocked: vec![],
        relation: Relation::Different,
    };
    d.lesson.entries = vec![entry(2, 2), entry(1, 1)];
    assert!(validate_schedule(&d).unwrap_err().contains("farklı"));
    d.lesson.entries.pop();
    assert!(solve(&mut d, Mode::Lesson).unwrap().is_empty());
    assert_eq!(
        d.lesson.entries.iter().find(|e| e.course == 1).unwrap().day,
        "2"
    );
    d.courses[0].rules.blocked = vec![2];
    assert_eq!(review(&mut d).unwrap().len(), 1);
}
#[test]
fn unassigned_courses_are_saved_but_never_placed() {
    let mut d = pair();
    d.courses[0].teacher.clear();
    d.courses[1].size = 0;
    validate_schedule(&d).unwrap();
    for m in [Mode::Lesson, Mode::Exam] {
        assert_eq!(solve(&mut d, m).unwrap().len(), 2);
        assert!(d.calendar(m).entries.is_empty());
    }
    d.lesson.entries = vec![entry(1, 1)];
    assert!(validate_schedule(&d).is_err());
}
#[test]
fn legacy_records_and_seasonal_defaults_survive_round_trip() {
    let mut data = serde_json::to_value(pair()).unwrap();
    for k in ["classes", "season", "archives", "defaults", "program_name"] {
        data.as_object_mut().unwrap().remove(k);
    }
    for c in data["courses"].as_array_mut().unwrap() {
        for k in ["rules", "meta"] {
            c.as_object_mut().unwrap().remove(k);
        }
    }
    data["schema"] = 1.into();
    data["demo"] = false.into();
    data["term"] = "2025–2026 Bahar".into();
    let mut d: Document = serde_json::from_value(data).unwrap();
    d.upgrade();
    assert_eq!(d.defaults.spring.len(), 2);
    assert!(d.defaults.fall.is_empty());
    let mut a = sample::blank();
    a.classes.push(ClassDef {
        department: 1,
        year: 2,
        section: "A".into(),
        label: "İkinci sınıf".into(),
    });
    d.archives.push(a);
    let mut d: Document = serde_json::from_slice(&serde_json::to_vec(&d).unwrap()).unwrap();
    validate_schedule(&d).unwrap();
    assert_eq!(d.archives[0].classes[0].section, "A");
    d.archives[0].archives.push(sample::blank());
    assert!(validate_schedule(&d).is_err());
    d.archives.clear();
    d.defaults.spring[0].rules.linked = Some(500);
    assert!(validate_schedule(&d).is_err());
}
