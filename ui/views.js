function render(){
  const nav=(id,symbol,n='')=>btn('nav',names[id]+(n!==''?`<span class="count">${n}</span>`:''),symbol,page===id?'active':'',id);
  $('#nav').innerHTML=`<div class="brand"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M1 32 18 5h7L8 32zm11 0 15-24 4 7-11 17zm12 0 9-14 7 14z" fill="#91efc2"/></svg><div><strong>EBYU Ders Programı ve Sınav Tarih</strong><small>Spor Bilimleri Fakültesi</small></div></div>
    <div class="nav-title">PLANLAMA</div>${nav('programs','folder')}${nav('lesson','calendar')}${nav('exam','exam')}
    <div class="nav-title">TANIMLAR</div>${nav('catalog','cap')}${nav('defaults','copy')}${nav('courses','book',doc.courses.length)}${nav('rooms','room',doc.rooms.length)}${nav('rules','sliders')}
    <div class="foot">${nav('data','data')}${nav('updates','download',updateState.status==='new'?'Yeni':'')}${btn('help','Kullanım kılavuzu','help')}<div class="campus">${icon('school')}<div><b>Erzincan Binali Yıldırım</b>Üniversitesi</div></div></div>`;
  $('#header').innerHTML=`<div class="row">${btn('menu','','menu','flat','','Menü').replace('type=', 'id="menu" type=')}
    ${btn('nav',esc(doc.program_name),'folder','flat program-link','programs')}${btn('term',esc(doc.term)+icon('down'),'calendar','flat term')}
    ${doc.demo?btn('new','Örnek veriler','','demo','','Kendi çalışma alanınızı oluşturun'):''}</div>
    <div class="row"><span class="row local">${icon('check')} ${doc.demo?'Örnek çalışma':'Yerel kayıt'}</span>
    ${btn('export','<span class="wide-text">Dışa aktar</span>','download','small','','Dışa aktar')}</div>`;
  $('#main').innerHTML=({courses:courseView,rooms:roomView,rules:rulesView,data:dataView,programs:programsView,catalog:catalogView,defaults:catalogView,updates:updateView}[page]||planView)();
  document.title=names[page]+' · EBYU Ders Programı ve Sınav Tarih';
}
const heading=(sub,actions='')=>`<div class="headline spread"><div><h1>${names[page]}</h1>${sub}</div><div class="actions">${actions}</div></div>`;
const empty=(title,detail,action='')=>`<div class="empty">${icon('calendar')}<h2>${title}</h2><p>${detail}</p>${action}</div>`;
function matches(c,e){
  return (filters.dept===''||c.department===+filters.dept)&&(!filters.year||c.year===+filters.year)
    &&(!filters.room||e?.rooms.includes(+filters.room))
    &&(!filters.staff||[c.teacher,...(mode==='exam'||page==='courses'?[c.supervisors]:[])].join(';').split(';').map(x=>x.trim()).includes(filters.staff))
    &&(!filters.search||[c.code,c.title,c.section,c.teacher,c.supervisors].join(' ').toLocaleLowerCase('tr').includes(filters.search.toLocaleLowerCase('tr')));
}
const filteredEntries=()=>doc[mode].entries.filter(e=>matches(getCourse(e.course),e)).sort((a,b)=>a.day.localeCompare(b.day)||a.start-b.start||a.course-b.course);
const unplaced=()=>doc.courses.filter(c=>c[mode]&&!doc[mode].entries.some(e=>e.course===c.id));
function toolbar(schedule=true){
  const extra=!!(filters.staff||filters.search||filters.room);
  const filter=(n,options,title)=>pick(n,options,filters[n],`aria-label="${title}" data-filter="${n}"`);
  const segment=(id,label,symbol)=>btn('view',`<span>${label}</span>`,symbol,view===id?'active':'',id,label);
  return `<div class="toolbar"><div class="actions">
    ${filter('dept',[['','Tüm bölümler'],...departments.map((x,i)=>[i,x])],'Bölüm')}
    ${filter('year',[['','Tüm sınıflar'],...[1,2,3,4].map(i=>[i,i+'. sınıf'])],'Sınıf')}
    ${btn('filters',extra?'Filtre etkin':'Filtreler','sliders',extra?'chosen':'')}
    ${Object.values(filters).some(Boolean)?btn('reset','','close','flat','','Filtreleri temizle'):''}
  </div>${schedule?`<div class="segment">${segment('week','Haftalık','grid')}${segment('list','Liste','list')}</div>`:`<small>${doc.courses.filter(c=>matches(c)).length} ders gösteriliyor</small>`}</div>`;
}
function planView(){
  const exam=mode==='exam',entries=filteredEntries(),all=doc.courses.filter(c=>c[mode]).length;
  const missing=unplaced().length, n=doc[mode].entries.length;
  const status=`<div class="status">${exam?`<b>${esc(doc.exam_name)}</b><span>${fmt(doc.from)} – ${fmt(doc.until,true)}</span><i class="sep"></i>`:''}
    <span><b>${n} / ${all}</b> ${exam?'sınav':'ders'} yerleşti</span>
    ${n?`<i class="sep"></i><span class="ok">${icon('check')} Çakışma yok</span>`:''}
    ${Object.values(filters).some(Boolean)?`<span>· ${entries.length} sonuç</span>`:''}</div>`;
  const actions=btn(exam?'term':'course',exam?'Sınav tarihleri':'Ders ekle',exam?'calendar':'add')+btn('solve','Otomatik planla','wand','primary');
  let banner=missing?`<div class="warning before">${icon('info')}<p>${missing} ${exam?'sınav':'ders'} henüz yerleşmedi. Elle saat seçebilir veya otomatik planlayabilirsiniz.</p>${btn('missing','Kayıtları gör','right')}</div>`:'';
  if(exam&&doc.simultaneous)banner+=`<div class="notice before">${icon('check')}Dersler devam ediyor. İki program birlikte kontrol ediliyor.</div>`;
  let body;
  if(!all)body=empty('Henüz kayıt yok','Bilgi paketinden veya varsayılan derslerinizden seçim yapın.',btn('nav','Ders bilgi paketi','book','primary','catalog')+btn('nav','Varsayılan dersler','copy','','defaults'));
  else if(!n)body=empty('Takvim hazır','Plan oluşturduğunuzda sonuçlar burada görünecek.',btn('solve','Otomatik planla','wand','primary'));
  else if(!entries.length)body=empty('Eşleşen kayıt yok','Bölüm, sınıf ve diğer filtreleri gözden geçirin.',btn('reset','Filtreleri temizle'));
  else body=view==='week'?calendar(entries):eventList(entries);
  return heading(status,actions)+banner+`<section class="card">${toolbar()}${body}<div class="legend">
    ${departments.map((s,i)=>`<span class="d${i}"><i class="dot"></i>${s}</span>`).join('')}
    <span class="right">${icon('lock')} Sabit oturum</span></div></section>`+
    (doc.demo?`<div class="notice" style="margin-top:15px">${icon('info')}<p>Dersler ve kişiler örnektir. Kendi listenizle başlamak için boş çalışma oluşturun.</p>${btn('new','Yeni çalışma','add')}</div>`:'');
}
function calendar(entries){
  const cfg=doc[mode],dates=dayKeys(mode),exam=mode==='exam';
  let shown=dates,move='';
  if(exam){
    const weeks=[];
    for(const k of dates){
      const dt=date(k);dt.setUTCDate(dt.getUTCDate()-((dt.getUTCDay()+6)%7));
      const key=dt.toISOString().slice(0,10);
      if(weeks.at(-1)?.key!==key)weeks.push({key,dates:[]});
      weeks.at(-1).dates.push(k);
    }
    offset=Math.max(0,Math.min(weeks.length-1,offset));
    shown=weeks[offset].dates;
    move=`<div class="spread pad" style="padding-block:6px">${btn('prev','','left','flat','','Önceki hafta')}<b>${offset+1}. hafta · ${fmt(shown[0])} – ${fmt(shown.at(-1),true)}</b>${btn('next','','right','flat','','Sonraki hafta')}</div>`;
  }
  const min=Math.min(...cfg.starts),step=69,px=t=>Math.round((t-min)*step/60);
  const ticks=[];
  for(let m=min;m<cfg.end;m+=60)ticks.push(`<span style="top:${px(m)+5}px">${time(m)}</span>`);
  const lane=key=>{
    let blocks=[];
    const pauses=doc.blocks.filter(b=>b.mode===mode&&b.target==='all'&&(b.day===key||b.day==='*')).map(b=>[b.start,b.end,b.note||'Kapalı']);
    pauses.push([cfg.break_start,cfg.break_end,'Ara']);
    const bands=pauses.filter(([s,e])=>s<e&&s<cfg.end&&e>min).map(([s,e,title])=>{
      let top=px(Math.max(min,s));
      return `<div class="break" title="${esc(title)}" style="top:${top}px;height:${px(Math.min(e,cfg.end))-top}px"></div>`;
    }).join('');
    for(const e of entries.filter(x=>x.day===key)){
      let last=blocks.at(-1),end=e.start+getCourse(e.course)[mode];
      if(last&&last.end>e.start){last.items.push(e);last.end=Math.max(last.end,end);}
      else blocks.push({items:[e],start:e.start,end});
    }
    return `<div class="lane">${bands}${blocks.map(block=>eventCard(block,px)).join('')}</div>`;
  };
  return move+`<div class="cal-scroll"><div class="week" style="--n:${shown.length};--height:${px(cfg.end)}px;--step:${step}px">
    <div class="clock">${icon('clock')}</div>${shown.map(key=>`<div class="wday">${dateLabel(key,mode)}</div>`).join('')}
    <div class="ticks">${ticks.join('')}</div>${shown.map(lane).join('')}</div></div>`;
}
function eventCard({items,start,end},px){
  const e=items[0],c=getCourse(e.course),multi=items.length>1,h=px(end)-px(start)-5;
  const summary=items.map(x=>label(getCourse(x.course))+' · '+roomNames(x)+' · '+time(x.start)).join('\n');
  const title=multi?items.length+' eş zamanlı oturum':esc(c.title);
  const desc=multi?items.map(x=>shortDept[getCourse(x.course).department]).join(' · '):esc(c.teacher);
  const where=multi?'Tümünü gör':esc(roomNames(e)+' · '+group(c));
  return `<button class="event ${multi?'multi':'d'+c.department} ${h<90?'compact':''}" style="top:${px(start)+3}px;height:${Math.max(5,h)}px"
    data-action="${multi?'group':'place'}" data-id="${items.map(x=>x.course).join(',')}" title="${esc(summary)}" aria-label="${esc(summary)}">
    ${h>32?`<span class="when">${time(start)} – ${time(end)} ${!multi&&e.locked?icon('lock'):''}</span>`:''}
    <strong>${title}</strong>${h>=90?`<span class="meta">${desc}</span>`:''}
    ${h>49?`<span class="room">${icon(multi?'list':'pin')}${where}</span>`:''}</button>`;
}
function eventList(entries){
  return table(['Gün / Saat','Ders','Grup','Öğretim elemanı','Salon',''],entries.map(e=>{
    const c=getCourse(e.course);
    return [`<strong class="nowrap">${dateLabel(e.day,mode)}</strong><small class="nowrap">${time(e.start)} – ${time(e.start+c[mode])}</small>`,`<strong>${esc(c.title)} ${e.locked?icon('lock'):''}</strong><small>${esc(c.code)} · ${c.size} öğrenci</small>`,tag(c),
      esc(c.teacher)+(mode==='exam'&&c.supervisors?`<small>Gözetmen · ${esc(c.supervisors)}</small>`:''),
      esc(roomNames(e)),btn('place','','edit','flat',e.course,'Oturumu düzenle')];
  }));
}
function courseView(){
  const rows=doc.courses.filter(c=>matches(c)).map(c=>[
    `<strong>${esc(c.title)}</strong><small>${esc(c.code)} · T/U/L · ${summaryHours(c.meta)} · ${c.meta?.credit??'–'} kredi · ${c.meta?.ects??'–'} AKTS</small>${ruleText(c,doc.courses)}`,tag(c),esc(c.teacher)||'<small>Eksik</small>',c.size||'—',c.lesson?c.lesson+' dk':'—',c.exam?c.exam+' dk':'—',
    btn('course','','edit','flat',c.id,'Düzenle')+btn('copy','','copy','flat',c.id,'Dersi çoğalt')+btn('del-course','','trash','flat danger',c.id,'Sil')
  ]);
  return heading('<p>Eksik mevcudu ve öğretim elemanını düzenleyerek planlamayı başlatın.</p>',btn('nav','Bilgi paketi','book','','catalog')+btn('import-csv','CSV içe aktar','upload')+btn('course','Ders ekle','add','primary'))+
    `<section class="card">${toolbar(false)}${rows.length?table(['Ders / Kod','Grup','Öğretim elemanı','Mevcut','Ders','Sınav',''],rows):empty('Ders bulunamadı','Listeyi kontrol edin veya yeni ders ekleyin.',btn('course','Ders ekle','add'))}</section>`;
}
function roomView(){
  const rows=doc.rooms.map(r=>[
    `<strong>${esc(r.name)}</strong>`,r.lesson+' kişi',r.exam?r.exam+' kişi':'Sınava kapalı',
    doc.lesson.entries.filter(e=>e.rooms.includes(r.id)).length,doc.exam.entries.filter(e=>e.rooms.includes(r.id)).length,
    btn('room','','edit','flat',r.id,'Düzenle')+btn('del-room','','trash','flat danger',r.id,'Sil')]);
  return heading('<p>Üç bölümün ortak kullanımındaki derslikler ve amfiler.</p>',btn('room','Salon ekle','add','primary'))+
    `<section class="card">${table(['Salon','Ders kapasitesi','Sınav kapasitesi','Ders sayısı','Sınav sayısı',''],rows)}</section>
    <div class="notice" style="margin-top:16px">${icon('info')}Dersler tek salona yerleşir. Sınavlar gerektiğinde birden fazla boş salona aynı saatte dağıtılır.</div>`;
}
function rulesView(){
  const item=(k,v)=>`<div class="spread details"><span class="muted">${k}</span><b>${esc(v)}</b></div>`;
  const card=m=>{
    let cfg=doc[m];
    return `<section class="card pad"><h3>${icon(m==='lesson'?'calendar':'exam')} ${names[m]}</h3>
    <div style="width:100%">${item('Günler',cfg.days.map(k=>days[k].slice(0,3)).join(' · '))}
    ${item('Başlangıçlar',cfg.starts.map(time).join(', '))}${item('Gün bitimi',time(cfg.end))}
    ${item('Ara',cfg.break_end>cfg.break_start?time(cfg.break_start)+' – '+time(cfg.break_end):'Kapalı')}
    ${item('Oturum arası',cfg.gap+' dk')}${m==='exam'?item('Günlük grup sınırı',doc.daily_limit+' sınav'):''}</div>
    ${btn('calendar','Saatleri düzenle','edit','small',m)}</section>`;
  };
  const blocks=doc.blocks.map((b,i)=>[names[b.mode],b.day==='*'?'Her gün':dateLabel(b.day,b.mode),time(b.start)+' – '+time(b.end),
    b.target==='all'?'Tüm fakülte':esc(b.target==='room'?getRoom(b.value).name:b.value),esc(b.note),
    btn('del-block','','trash','flat danger',i,'Kısıtı kaldır')]);
  return heading(`<p>${esc(doc.term)} · ${esc(doc.exam_name)} · ${fmt(doc.from,true)} – ${fmt(doc.until,true)}</p>`,btn('term','Dönem ve tarihler','calendar'))+
    `<div class="stack"><div class="rule">${card('lesson')}${card('exam')}</div><section class="card">
    <div class="toolbar"><h3>Kapalı saatler ve tarihler</h3>${btn('block','Kısıt ekle','add','primary')}</div>
    ${blocks.length?table(['Program','Gün','Saat','Kapsam','Açıklama',''],blocks):'<p class="pad muted">Tatil, salon bakım saati veya öğretim elemanının uygun olmadığı günleri buraya ekleyin.</p>'}</section></div>`;
}
function dataView(){
  return heading('<p>Çalışma dosyaları bu bilgisayarda tutulur.</p>')+`<div class="rule">
    <section class="card pad"><h3>${icon('data')} Yedekleme</h3><p>Tüm programlar, sınıflar, varsayılan dersler, salonlar ve yerleşimler tek JSON dosyasına kaydedilir.</p>
    <div class="actions">${btn('backup','Yedek indir','download','primary')}${btn('restore','Yedekten aç','upload')}</div>${backup?btn('undo','Önceki kayda dön','left','small'):''}</section>
    <section class="card pad"><h3>${icon('folder')} Çalışma alanı</h3><p>${esc(doc.term)} · ${doc.courses.length} ders · ${doc.rooms.length} salon</p><p>Yeni çalışma başlatırken mevcut salonları koruyabilirsiniz. Önce yedek almanız önerilir.</p>
    <div class="actions">${btn('new','Yeni çalışma','add')}${!doc.demo?btn('example','Örneği aç','book'):''}</div></section>
    <section class="card pad"><h3>${icon('download')} EBYU · v${esc(version)}</h3><p>Sürüm değişiminde program dosyası yenilenir. Veriler kullanıcı klasöründe ayrı tutulur.</p>${btn('updates','Güncellemeleri denetle','download','small')}</section>
    <section class="card pad"><h3>${icon('info')} Planlama kapsamı</h3><p>${doc.simultaneous?'Dersler ve sınavlar birlikte denetleniyor.':'Sınav döneminde haftalık derslere ara verildiği varsayılıyor.'} Şubesi boş dersler sınıfın tamamını kapsar.</p><div class="actions">${btn('help','Kullanım kılavuzu','help','small')}${btn('shutdown','Uygulamayı kapat','close','small')}</div></section></div>`;
}
