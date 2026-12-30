const deptOptions=departments.map((s,i)=>[i,s]);
const years=[1,2,3,4].map(i=>[i,i+'. sınıf']);
const staffList=()=>`<datalist id="staff-list">${staffNames().map(s=>option(s,s)).join('')}</datalist>`;
const dataText=(f,k)=>String(f.get(k)||'').trim();
function courseForm(id,copy=false,seed=null,template=false){
  const source=template?doc.defaults[book.season]:doc.courses;
  const c=source.find(r=>r.id===+id)||seed||{department:+filters.dept,year:+filters.year||1,section:'',size:0,lesson:100,exam:60};
  const edit=id&&!copy,meta=c.meta||{},rules=c.rules||{};
  const stat=(name,label)=>field(label,input(name,meta[name],'number','min="0" max="100" '+(name==='credit'?'step="0.5"':'step="1"')));
  const options=source.filter(t=>!edit||t.id!==+id).map(t=>[t.id,label(t)]);
  const classes=doc.classes.map((g,i)=>[i,classText(g)]);
  const title=template?'Varsayılan dersi düzenle':edit?'Dersi düzenle':copy?'Dersi çoğalt':'Ders ekle';
  modal(title,`<div class="grid">
    ${field('Ders kodu',input('code',c.code,'text','required maxlength="32" placeholder="SY101"'))}
    ${field('Ders adı',input('title',c.title,'text','required maxlength="140"'))}
    ${classes.length&&!template?field('Tanımlı sınıf',pick('classRef',[['','Elle tanımla'],...classes],copy?'':formClass(doc.classes,c)),'full'):''}
    ${field('Bölüm',pick('department',deptOptions,c.department))}
    ${field('Sınıf',pick('year',years,c.year))}
    ${field('Şube',input('section',copy?'':c.section,'text','maxlength="30" placeholder="Tüm sınıf için boş bırakın"'))}
    ${field('Öğrenci sayısı',input('size',c.size||'','number','min="1" max="5000" placeholder="Beklemede"'))}
    ${field('Öğretim elemanı',input('teacher',c.teacher,'text','list="staff-list" maxlength="300" placeholder="Daha sonra girilebilir"'))}
    ${field('Sınav gözetmenleri',input('supervisors',c.supervisors,'text','list="staff-list" maxlength="500" placeholder="İsteğe bağlı"'))}
    ${field('Haftalık ders süresi (dk)',number('lesson',c.lesson,0,720))}
    ${field('Sınav süresi (dk)',number('exam',c.exam,0,720))}
    <div class="full meta-fields">${stat('theory','Teori')}${stat('practice','Uygulama')}${stat('lab','Laboratuvar')}${stat('credit','Kredi')}${stat('ects','AKTS')}</div>
    <h3 class="full">Haftalık yerleşim kuralları</h3>
    ${field('Bağlantılı ders',pick('linked',[['','Bağlantı yok'],...options],rules.linked??''))}
    ${field('Gün ilişkisi',pick('relation',[['any','Kısıtlama yok'],['same','Aynı gün olmalı'],['different','Farklı günlerde olmalı']],rules.relation||'any'))}
    <div class="full"><strong>Dersin konulmayacağı günler</strong><div class="tags">${days.slice(1).map((s,i)=>check('blocked',i+1,rules.blocked?.includes(i+1),s)).join('')}</div></div>
    </div>${staffList()}
    ${meta.practice===24?'<p class="warning">24 saatlik uygulamayı birden fazla bloğa bölün. Her ek blok için sınav süresini 0 yapın.</p>':''}
    <p>Öğretim elemanı ve mevcut girildiğinde planlama yapılır. Birden çok kişiyi noktalı virgülle ayırın. Oturumu devre dışı bırakmak için süresini 0 yapın.</p>
    ${template?'<p>Yalnızca varsayılan kayıt güncellenir. Mevcut programlar korunur.</p>':doc.demo?'<p>Örnek programdaki değişiklikler varsayılanlara alınmaz.</p>':check('remember',1,true,seasonTitle(doc.season)+' varsayılan ders programına da kaydet')}`,edit?'Kaydet':'Dersi ekle',async f=>{
    const next=structuredClone(doc),item={id:edit?+id:nextCourseId(doc)};
    for(const key of ['code','title','section','teacher','supervisors'])item[key]=dataText(f,key);
    for(const key of ['department','year','size','lesson','exam'])item[key]=+f.get(key);
    item.meta={obs:meta.obs??null};
    for(const key of ['theory','practice','lab','credit','ects'])item.meta[key]=dataText(f,key)===''?null:+f.get(key);
    const linked=+f.get('linked')||null;
    item.rules={linked,relation:linked?f.get('relation'):'any',blocked:f.getAll('blocked').map(Number)};
    const list=template?next.defaults[book.season]:next.courses;
    if(edit)list[list.findIndex(x=>x.id===+id)]=item;else list.push(item);
    if(f.has('remember'))remember(next,[item]);
    await review(next,edit?'Ders güncellendi.':'Ders kaydedildi.');
  },'',true);
  const controls=dialog.querySelector('form').elements;
  if(controls.classRef){
    controls.classRef.onchange=()=>{
      const g=doc.classes[controls.classRef.value];
      if(g)for(const key of ['department','year','section'])controls[key].value=g[key];
    };
    for(const key of ['department','year','section'])controls[key].onchange=()=>controls.classRef.value='';
  }
  controls.linked.onchange=()=>{controls.relation.disabled=!controls.linked.value;};
  controls.linked.onchange();
}
function roomForm(id){
  const r=getRoom(id)||{lesson:48,exam:24};
  modal(id?'Salonu düzenle':'Salon ekle',`<div class="grid">
    ${field('Salon adı',input('name',r.name,'text','required maxlength="40"'),'full')}
    ${field('Ders kapasitesi',number('lesson',r.lesson,1))}
    ${field('Sınav kapasitesi',number('exam',r.exam))}
    </div><p>Sınava kapalı bir salon için sınav kapasitesini 0 yapın.</p>`,'Kaydet',f=>{
    const next=structuredClone(doc),item={id:+id||nextId(doc.rooms),name:dataText(f,'name'),lesson:+f.get('lesson'),exam:+f.get('exam')};
    if(id)next.rooms[next.rooms.findIndex(x=>x.id===+id)]=item;else next.rooms.push(item);
    return review(next);
  });
}
function removeItem(type,id){
  const next=structuredClone(doc);
  let msg;
  if(type==='course'){
    const c=getCourse(id);
    msg=`<b>${esc(c.title)}</b> ders kaydı ve ona bağlı tüm ders ve sınav oturumları kaldırılacak.`;
    next.courses=next.courses.filter(c=>c.id!==+id);unlink(next.courses,id);
    msg+=' Varsayılan ders kaydı korunur.';
    for(const m of ['lesson','exam'])next[m].entries=next[m].entries.filter(e=>e.course!==+id);
  }else if(type==='room'){
    msg=`<b>${esc(getRoom(id).name)}</b> salonu ve bu salona ait zaman kısıtları kaldırılacak.`;
    next.rooms=next.rooms.filter(r=>r.id!==+id);
    next.blocks=next.blocks.filter(b=>!(b.target==='room'&&+b.value===+id));
  }else{msg='Seçili zaman kısıtı kaldırılacak.';next.blocks.splice(+id,1);}
  confirmAction('Kaydı sil',`<p>${msg}</p>`,'Sil',()=>review(next,'Kayıt silindi.'));
}
function termForm(){
  modal('Dönem ve sınav tarihleri',`<div class="grid">
    ${field('Eğitim yılı',input('term',doc.term.replace(/\s*(Güz|Bahar)\s*$/iu,''),'text','maxlength="80" required'))}
    ${field('Yarıyıl',pick('season',seasons,doc.season))}
    ${field('Sınav adı',input('exam_name',doc.exam_name,'text','maxlength="60" required'))}
    ${field('İlk sınav günü',input('from',doc.from,'date'))}
    ${field('Son sınav günü',input('until',doc.until,'date'))}
    ${field('Grup başına günlük en fazla sınav',number('daily_limit',doc.daily_limit,1,20),'full')}
    </div>${check('simultaneous','1',doc.simultaneous,'Sınav tarihlerinde haftalık dersler devam ediyor.')}
    <p>Seçildiğinde ders ve sınav programları birlikte denetlenir. Yarıyıl değişirse dersler yeni yarıyılın varsayılan listesine de eklenir. Ayrı ders listeleri için yeni program açın.</p>`,'Kaydet',f=>{
    const next=structuredClone(doc);
    for(const key of ['term','exam_name','from','until'])next[key]=dataText(f,key);
    next.season=f.get('season');next.term+=' '+seasonTitle(next.season);
    if(next.season!==doc.season)remember(next,next.courses);
    next.daily_limit=+f.get('daily_limit'); next.simultaneous=f.has('simultaneous');offset=0;
    return review(next);
  });
}
function calendarForm(m){
  const cfg=doc[m];
  modal(names[m]+' ayarları',`<div class="tags">${days.slice(1).map((s,i)=>check('days',i+1,cfg.days.includes(i+1),s)).join('')}</div>
    ${field('Oturum başlangıç saatleri',input('starts',cfg.starts.map(time).join(', ')))}
    <p>Her saati virgülle ayırın. Başlangıç saatleri, oturum sürelerinden bağımsızdır.</p>
    <div class="grid">
    ${field('Gün bitimi',input('end',time(cfg.end),'time'))}${field('Oturumlar arası en az süre (dk)',number('gap',cfg.gap,0,240))}
    ${field('Ara başlangıcı',input('break_start',time(cfg.break_start),'time'))}${field('Ara bitişi',input('break_end',time(cfg.break_end),'time'))}
    </div><p>Arayı kaldırmak için iki saati eşitleyin. Aynı kişiye, öğrenci grubuna veya salona ait oturumlarda asgari ara uygulanır.</p>`,'Kaydet',f=>{
    const next=structuredClone(doc),a=next[m];
    a.days=f.getAll('days').map(Number);
    a.starts=dataText(f,'starts').split(/[,;]+/).map(minutes).sort((a,b)=>a-b);
    a.gap=+f.get('gap');
    for(const k of ['end','break_start','break_end'])a[k]=minutes(f.get(k));
    return review(next);
  });
}
function blockForm(){
  modal('Zaman kısıtı ekle',`<div class="grid">
    ${field('Program',pick('mode',[['lesson','Ders programı'],['exam','Sınav programı']],mode,'id="block-mode"'))}
    <div id="block-day"></div>
    ${field('Kapsam',pick('target',[['all','Tüm fakülte'],['room','Salon'],['staff','Öğretim elemanı / Gözetmen']],'all','id="block-target"'))}
    <div id="block-value"></div>
    ${field('Başlangıç',input('start','00:00','time'))}${field('Bitiş',input('end','23:59','time'))}
    ${field('Açıklama',input('note','','text','placeholder="Ör. resmî tatil" maxlength="120"'),'full')}
    </div>${staffList()}<p>Bu aralıkla kesişen oturumlar planlanmaz. Tam gün tatil için saatleri olduğu gibi bırakın.</p>`,'Kısıtı ekle',f=>{
    const next=structuredClone(doc);
    next.blocks.push({mode:f.get('mode'),target:f.get('target'),day:f.get('day'),value:dataText(f,'value'),
      note:dataText(f,'note'),start:minutes(f.get('start')),end:minutes(f.get('end'))});
    return review(next);
  });
  function changeMode(){
    const m=$('#block-mode').value;
    $('#block-day').innerHTML=field('Gün / Tarih',pick('day',[['*','Her gün'],...dayKeys(m).map(k=>[k,dateLabel(k,m)])],'*'));
  }
  $('#block-mode').onchange=changeMode;changeMode();
  $('#block-target').onchange=()=>{
    const t=$('#block-target').value;
    $('#block-value').innerHTML=t==='all'?'':t==='staff'?field('Ad soyad',input('value','','text','list="staff-list" required maxlength="120"')):
      field('Salon',pick('value',doc.rooms.map(r=>[r.id,r.name]),'','required'));
  };
}
function filterForm(){
  modal('Filtreler',`${field('Ders kodu, ders adı veya kişi',input('search',filters.search,'search','placeholder="Ara…"'))}
    ${page!=='courses'?field('Salon',pick('room',[['','Tüm salonlar'],...doc.rooms.map(r=>[r.id,r.name])],filters.room)):''}
    ${field('Öğretim elemanı / Gözetmen',pick('staff',[['','Tüm kişiler'],...staffNames().map(s=>[s,s])],filters.staff))}`,'Uygula',f=>{
    for(const key of ['room','staff','search'])filters[key]=dataText(f,key);
    dialog.close();render();
  },btn('reset','Temizle','','flat'));
}
function placementForm(id){
  const c=getCourse(id),cfg=doc[mode],e=cfg.entries.find(x=>x.course===c.id);
  if(!c.size||!c.teacher)return courseForm(id);
  const rooms=doc.rooms.filter(r=>r[mode]>0);
  const roomList=rooms.map(r=>[r.id,r.name+' · '+r[mode]+' kişi']);
  modal(mode==='lesson'?'Ders oturumu':'Sınav oturumu',`<div class="stack">
    <div><h3>${esc(c.title)}</h3><p>${esc(c.code)} · ${departments[c.department]} · ${esc(group(c))}</p>
      <p>${esc(c.teacher)} · ${c.size} öğrenci · ${c[mode]} dk</p></div>
    <div class="grid">${field('Gün / Tarih',pick('day',dayKeys(mode).filter(k=>mode!=='lesson'||!c.rules?.blocked?.includes(+k)).map(k=>[k,dateLabel(k,mode)]),e?.day))}
    ${field('Başlangıç',pick('start',cfg.starts.map(s=>[s,time(s)]),e?.start))}</div>
    ${mode==='lesson'?field('Salon',pick('rooms',roomList,e?.rooms[0],'required')):
      `<div class="grid">${roomList.map(([id,name])=>check('rooms',id,e?.rooms.includes(id),name)).join('')}</div><small id="capacity"></small>`}
    ${check('locked','1',e?.locked??true,'Otomatik planlamada bu oturumu sabit tut.')}
    <div class="actions">${btn('course','Ders bilgisini düzenle','edit','small',c.id)}${e?btn('unplace','Takvimden çıkar','trash','small danger',c.id):''}</div>
    </div>`,'Kaydet',async f=>{
    const next=structuredClone(doc);
    next[mode].entries=next[mode].entries.filter(x=>x.course!==c.id);
    next[mode].entries.push({course:c.id,day:f.get('day'),start:+f.get('start'),rooms:f.getAll('rooms').map(Number),locked:f.has('locked')});
    await save(next,'Oturum kaydedildi.');
  });
  if(mode==='exam'){
    const update=()=>{
      const selected=[...dialog.querySelectorAll('[name=rooms]:checked')].map(el=>getRoom(el.value));
      $('#capacity').textContent='Seçilen kapasite '+selected.reduce((n,r)=>n+r.exam,0)+' / '+c.size+' öğrenci';
    };
    dialog.querySelectorAll('[name=rooms]').forEach(el=>el.onchange=update);update();
  }
}
function selectEvent(list,missing=false){
  modal(missing?'Yerleşmeyen kayıtlar':'Aynı saatteki oturumlar',list.map(c=>{
    const e=doc[mode].entries.find(e=>e.course===c.id);
    const detail=e?time(e.start)+' – '+time(e.start+c[mode])+' · '+roomNames(e):
      issues.find(i=>i.course===c.id)?.reason||'Saat ve salon seçmek için açın.';
    return btn('place',`<b>${esc(label(c))}</b><small>${esc(detail)}</small>`,'','option',c.id);
  }).join(''));
}
async function autoPlan(){
  if(!doc.courses.some(c=>c[mode]))throw Error('Önce bu program için ders ekleyin.');
  if(!doc.rooms.length)throw Error('Önce bir salon ekleyin.');
  const result=await api('solve',{doc,mode}),next=result.doc,problems=result.issues;
  const n=next[mode].entries.length,locked=next[mode].entries.filter(e=>e.locked).length;
  const diff=next[mode].entries.filter(e=>!doc[mode].entries.some(f=>f.course===e.course&&f.day===e.day&&f.start===e.start&&roomNames(e)===roomNames(f)));
  const removed=doc[mode].entries.filter(e=>!next[mode].entries.some(f=>f.course===e.course));
  modal('Planlama sonucu',`<div class="${problems.length?'warning':'notice'}">${icon(problems.length?'info':'check')}<p><b>${n} / ${n+problems.length} oturum yerleşti.</b> ${locked} sabit oturum korundu.</p></div>
    <p>Öneri tüm bölümleri kapsıyor. ${diff.length} oturum eklenecek veya değişecek. Onayınıza kadar mevcut program korunur.</p>
    ${removed.length?`<div class="warning">Takvimden çıkacak dersler · ${removed.map(e=>esc(getCourse(e.course).title)).join(', ')}</div>`:''}
    ${problems.length?'<h3>Yerleşmeyen kayıtlar</h3>'+issueList(problems):''}
    ${diff.length?table(['Ders','Gün','Saat','Salon'],diff.map(e=>[esc(label(getCourse(e.course))),dateLabel(e.day,mode),time(e.start),esc(roomNames(e))])):''}`,
    'Planı uygula',async()=>{await save(next,'Program kaydedildi.');issues=problems;},'',true);
}
