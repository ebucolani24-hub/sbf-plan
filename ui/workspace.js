const seasons=[['fall','Güz'],['spring','Bahar']];
const seasonTitle=s=>s==='spring'?'Bahar':'Güz';
const norm=s=>s.trim().toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/\s+/g,' ');
const classKey=c=>[c.department,c.year,norm(c.section)].join('|');
const courseKey=c=>classKey(c)+'|'+norm(c.code);
const classText=c=>shortDept[c.department]+' · '+group(c)+' · '+c.label;
const formClass=(list,c)=>list.findIndex(g=>classKey(g)===classKey(c));
const snapshot=({archives,defaults,...plan})=>({...plan,archives:[],defaults:{fall:[],spring:[]}});
function nextCourseId(d){
  let max=0;
  for(const list of [d.courses,d.defaults.fall,d.defaults.spring,...d.archives.map(a=>a.courses)])
    for(const item of list)max=Math.max(max,item.id);
  return max+1;
}
function makeActive(d,plan,index=-1){
  const archives=d.archives.filter((_,i)=>i!==index);
  archives.push(snapshot(d));
  return {...plan,archives,defaults:d.defaults};
}
function unlink(list,id){
  for(const c of list)if(c.rules?.linked===+id){c.rules.linked=null;c.rules.relation='any';}
}
function remember(d,selection){
  if(d.demo)return;
  const list=d.defaults[d.season];
  // Keep one durable identity when reusing a template, even in another program.
  for(const c of selection){
    const i=list.findIndex(t=>t.id===c.id);
    if(i<0)list.push(structuredClone(c));else list[i]=structuredClone(c);
  }
  for(let i=0;i<list.length;i++){
    const id=list[i].rules?.linked;
    if(id&&!list.some(t=>t.id===id)){
      const linked=d.courses.find(t=>t.id===id);
      if(linked)list.push(structuredClone(linked));
    }
  }
}
function programsView(){
  const plans=[doc,...doc.archives];
  const rows=plans.map((a,i)=>[
    `<strong>${esc(a.program_name)}</strong><small>${esc(a.term)} · ${seasonTitle(a.season)}${a.demo?' · Örnek':''}</small>`,
    a.classes.length,a.courses.length,a.lesson.entries.length,a.exam.entries.length,
    i?btn('openProgram','Aç','folder','small',i-1)+btn('removeProgram','','trash','flat danger',i-1,'Programı sil'):`<span class="ok">${icon('check')} Açık</span>`]);
  const groups=doc.classes.map((g,i)=>[`<strong>${esc(g.label)}</strong>`,departments[g.department],esc(group(g)),
    doc.courses.filter(c=>classKey(c)===classKey(g)).length,
    btn('classCourse','Ders ekle','add','small',i)+btn('classEdit','','edit','flat',i,'Sınıfı düzenle')+btn('classDelete','','trash','flat danger',i,'Tanımı kaldır')]);
  return heading('<p>Her program kendi derslerini, sınıflarını ve sınav takvimini saklar.</p>',btn('rename','Programı düzenle','edit')+btn('new','Yeni program','add','primary'))+
    `<div class="stack"><section class="card">${table(['Program / Dönem','Sınıf','Ders','Yerleşen ders','Sınav',''],rows)}</section>
    <section class="card"><div class="toolbar"><h3>${esc(doc.program_name)} · Sınıflar</h3>${btn('classEdit','Sınıf tanımla','add','primary')}</div>
    ${groups.length?table(['Tanım','Bölüm','Sınıf / Şube','Ders',''],groups):'<p class="pad muted">Bir sınıf tanımlayarak ders eklerken bölüm, sınıf ve şubeyi tek seçimle doldurabilirsiniz.</p>'}</section>
    <div class="actions">${btn('nav','Ders bilgi paketi','book','','catalog')}${btn('nav','Varsayılan ders programı','copy','','defaults')}${btn('nav','Haftalık programa git','calendar','','lesson')}</div></div>`;
}
function classEdit(id){
  const g=doc.classes[id]||{department:0,year:1};
  modal(id===''?'Sınıf tanımla':'Sınıfı düzenle',`<div class="grid">
    ${field('Sınıfın adı',input('label',g.label,'text','required maxlength="90" placeholder="Örn. Antrenörlük 1. sınıf A"'),'full')}
    ${field('Bölüm',pick('department',deptOptions,g.department))}${field('Sınıf',pick('year',years,g.year))}
    ${field('Şube',input('section',g.section,'text','maxlength="30" placeholder="Tümü için boş bırakın"'),'full')}
    </div><p>Aynı bölüm, sınıf ve şubedeki dersler bu tanımla eşleşir. Tanımı düzenlerseniz eşleşen dersler de güncellenir.</p>`,'Kaydet',async f=>{
    const d=structuredClone(doc),c={label:dataText(f,'label'),section:dataText(f,'section'),department:+f.get('department'),year:+f.get('year')};
    if(id==='')d.classes.push(c);
    else{
      d.classes[id]=c;
      const items=d.courses.filter(x=>classKey(x)===classKey(g));
      for(const x of items)Object.assign(x,{department:c.department,year:c.year,section:c.section});
      remember(d,items);
    }
    await review(d);
  });
}
function programForm(create,season=doc.season){
  const selected=create?season:doc.season;
  const term=doc.term.replace(/\s*(Güz|Bahar)\s*$/iu,'');
  modal(create?'Yeni program':'Programı düzenle',`<div class="grid">
    ${field('Program adı',input('program_name',create?'':doc.program_name,'text','required maxlength="100" placeholder="Örn. Bahar ders ve ara sınav takvimi"'),'full')}
    ${field('Eğitim yılı',input('term',term,'text','required maxlength="80"'))}
    ${field('Yarıyıl',pick('season',seasons,selected))}
    </div>${create?check('rooms',1,true,'Açık programdaki salon ve kapasite bilgilerini kullan')+check('classes',1,false,'Sınıf tanımlarını da aktar')+
    '<p>Açık program kaydedilmiş olarak kalır. Yeni programa istediğiniz dersleri kayıtlı listeden ekleyebilirsiniz.</p>':
    '<p>Yarıyıl değişirse mevcut dersler yeni yarıyılın varsayılan listesine de kaydedilir. Önceki yarıyılın kayıtları korunur.</p>'}`,'Kaydet',async f=>{
    const next=create?await api('blank'):structuredClone(doc);
    next.program_name=dataText(f,'program_name');next.season=f.get('season');
    next.term=dataText(f,'term')+' '+seasonTitle(next.season);
    if(create){
      if(f.has('rooms'))next.rooms=structuredClone(doc.rooms);
      if(f.has('classes'))next.classes=structuredClone(doc.classes);
      if(next.season==='spring'){next.from='2027-06-07';next.until='2027-06-18';}
    }else if(next.season!==doc.season)remember(next,next.courses);
    await activate(create?makeActive(doc,next):next);
  });
}
async function activate(d){
  await save(d,'Program açıldı. Sınav tarihlerini dönem ayarlarından kontrol edin.');
  navigate('programs');
}
async function openExample(){
  const old=doc.archives.findIndex(d=>d.demo);
  if(old>=0)return activate(makeActive(doc,doc.archives[old],old));
  const demo=await api('example');
  while([doc,...doc.archives].some(c=>c.program_name===demo.program_name))demo.program_name+=' 1';
  await activate(makeActive(doc,demo));
}
const workspaceActions={
  new:()=>programForm(true),rename:()=>programForm(false),example:openExample,
  openProgram:id=>activate(makeActive(doc,doc.archives[id],+id)),
  removeProgram:id=>confirmAction('Programı sil',`<p>${esc(doc.archives[id].program_name)} ve içindeki takvimler silinecek. Varsayılan dersler korunur.</p>`,'Sil',()=>{
    const d=structuredClone(doc);d.archives.splice(+id,1);return save(d);
  }),
  classEdit,classCourse:id=>courseForm('',false,{...doc.classes[id],size:0,lesson:100,exam:60}),
  classDelete:id=>confirmAction('Sınıf tanımını kaldır','<p>Bu tanım kaldırılacak. Derslerin bölüm, sınıf ve şube bilgileri korunur.</p>','Kaldır',()=>{
    const d=structuredClone(doc);d.classes.splice(+id,1);return save(d);
  })
};
