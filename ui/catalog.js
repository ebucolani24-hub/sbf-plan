let curriculum=[],book;
const catalogById=id=>curriculum.find(c=>c.id===+id);
function resetBook(){
  book={dept:'0',year:'1',season:doc.season,search:'',kind:'',picked:new Set()};
}
function fromObs(r,id){
  const [theory,practice,lab]=r.hours.split('+').map(Number);
  const minutes=(theory+practice+lab)*50;
  return {id,code:r.code,title:r.title,department:r.department,year:Math.ceil(r.semester/2),
    teacher:'',size:0,supervisors:'',section:'',lesson:minutes<=720?minutes:0,exam:60,
    meta:{obs:r.id,theory,practice,lab,credit:r.credit,ects:r.ects},rules:{linked:null,relation:'any',blocked:[]}};
}
function bookRows(){
  const official=page==='catalog';
  const list=official?curriculum:doc.defaults[book.season];
  return list.filter(r=>{
    const year=official?Math.ceil(r.semester/2):r.year;
    const kind=r.group||r.parent?'Seçmeli':r.kind;
    return (book.dept===''||r.department===+book.dept)&&(!book.year||year===+book.year)
      &&(!official||((r.semester%2===1)===(book.season==='fall')&&(!book.kind||kind===book.kind)))
      &&(!book.search||norm([r.code,r.title,r.teacher||'',catalogById(r.parent)?.title||''].join(' ')).includes(norm(book.search)));
  });
}
const summaryHours=m=>[m?.theory,m?.practice,m?.lab].map(n=>n??'–').join(' + ');
function ruleText(c,items){
  const r=c.rules;if(!r)return '';
  const linked=items.find(t=>t.id===r.linked);
  return [linked?({same:'Aynı gün',different:'Farklı gün',any:'Bağlı ders'}[r.relation]+' · '+linked.code):'',
    r.blocked?.length?'Kapalı günler · '+r.blocked.map(x=>days[x]).join(', '):''].filter(Boolean).map(t=>`<small>${esc(t)}</small>`).join('');
}
function catalogView(){
  const official=page==='catalog',list=bookRows(),active=book.season===doc.season&&!doc.demo;
  const choose=(name,items,title)=>pick(name,items,book[name],`data-book="${name}" aria-label="${title}"`);
  const select=r=>`<input type="checkbox" data-book-id="${r.id}" aria-label="${esc(r.title)}" ${book.picked.has(r.id)?'checked':''}>`;
  const count=list.filter(r=>!r.group).length;
  const controls=`<div class="toolbar wrap"><div class="actions">${choose('dept',official?deptOptions:[['','Tüm bölümler'],...deptOptions],'Bölüm')}
    ${choose('season',seasons,'Yarıyıl')}${choose('year',[['','Tüm sınıflar'],...years],'Sınıf')}
    ${official?choose('kind',[['','Tüm türler'],['Zorunlu','Zorunlu'],['Seçmeli','Seçmeli']],'Ders türü'):''}
    ${input('search',book.search,'search','id="book-search" aria-label="Ders ara" placeholder="Ders adı veya kodu"')}</div>
    <small>${count} ders</small></div>`;
  const actions=`<div class="toolbar book-actions"><div class="actions">${btn('chooseAll','Tümünü seç','','small')}
      ${official?btn('requiredOnly','Zorunluları seç','','small'):''}${btn('clearSelection','Temizle','','small')}
      <strong id="picked">${book.picked.size} seçili</strong></div>
      <div class="actions">${official?btn('storeBook','Varsayılana kaydet','copy','small'):''}
      ${active?btn('applyBook','Programa ekle','add','primary'):btn('newSeason',seasonTitle(book.season)+' programı oluştur','add','primary')}</div></div>`;
  const rows=list.map(r=>{
    if(r.group)return ['<span class="muted">'+icon('folder')+'</span>',`<b class="group-head">${esc(r.title)}</b><small>${esc(r.code)} · Seçmeli grubu</small>`,Math.ceil(r.semester/2)+'. sınıf','—','—',r.ects,
      !curriculum.some(c=>c.parent===r.id)&&active?btn('groupCourse','Elle tanımla','edit','small',r.id):''];
    if(official)return [select(r),`<strong>${esc(r.title)}</strong><small>${esc(r.code)} · ${esc(catalogById(r.parent)?.title||r.kind)}</small>`,
      Math.ceil(r.semester/2)+'. sınıf',esc(r.hours),r.credit??'—',r.ects,active?btn('singleObs','Ekle','add','small',r.id):''];
    return [select(r),`<strong>${esc(r.title)}</strong><small>${esc(r.code)}</small>${ruleText(r,doc.defaults[book.season])}`,tag(r),esc(r.teacher)||'—',r.size||'—',
      btn('editDefault','','edit','flat',r.id,'Varsayılan dersi düzenle')+btn('removeDefault','','trash','flat danger',r.id,'Varsayılandan kaldır')];
  });
  const sub=official?'EBYÜ · Spor Bilimleri Fakültesi · 30 Aralık 2026 tarihli OBS müfredatı':'Yeni dersler bölüm ve yarıyıla göre burada saklanır. Açık programdan silinen dersler bu listede kalır.';
  return heading(`<p>${sub}</p>`,official?btn('nav','Kayıtlı dersler','copy','','defaults'):btn('nav','Ders bilgi paketi','book','','catalog'))+
    `<div class="stack">${active?'':`<div class="notice">${icon('info')}${doc.demo?'Örnek çalışma açık.':'Açık program '+seasonTitle(doc.season)+' yarıyılına ait.'} Seçtiğiniz dersleri eklemek için uygun yarıyılda bir program açın.</div>`}
    <section class="card">${controls}${actions}${rows.length?table(official?['','Ders / Kod','Sınıf','T + U + L','Kredi','AKTS','']:['','Ders / Kod','Grup','Öğretim elemanı','Mevcut',''],rows):empty('Kayıt bulunamadı',official?'Arama veya sınıf seçimini değiştirin.':'Bu bölüm ve yarıyıl için ders ekleyin ya da bilgi paketinden seçin.',btn('nav','Ders bilgi paketi','book','','catalog'))}</section>
    ${official?'<p class="muted">T, U ve L sırasıyla teori, uygulama ve laboratuvar saatlerini gösterir. OBS’de bulunmayan bilgiler çizgiyle gösterilir. Seçmeli gruplardan yalnızca açılan dersleri seçin.</p>':''}</div>`;
}
document.addEventListener('change',e=>{
  const {book:k,bookId:id}=e.target.dataset;
  if(k){book[k]=e.target.value;book.picked.clear();render();}
  if(id){if(e.target.checked)book.picked.add(+id);else book.picked.delete(+id);$('#picked').textContent=book.picked.size+' seçili';}
});
document.addEventListener('input',e=>{
  if(e.target.id!=='book-search')return;
  const pos=e.target.selectionStart;book.search=e.target.value;book.picked.clear();render();
  const next=$('#book-search');next.focus();next.setSelectionRange(pos,pos);
});
function chooseBook(required){
  book.picked=new Set(bookRows().filter(c=>!c.group&&(!required||(!c.parent&&c.kind==='Zorunlu'))).map(c=>c.id));render();
}
function applyBook(defaultsOnly){
  const d=structuredClone(doc),official=page==='catalog',templates=d.defaults[book.season];
  const chosen=bookRows().filter(r=>!r.group&&book.picked.has(r.id));
  if(!chosen.length)throw Error('Önce ders seçin.');
  const dest=defaultsOnly?templates:d.courses,adding=[];
  let next=nextCourseId(d);
  for(const row of chosen){
    const c=official?(templates.find(t=>t.meta?.obs===row.id&&!t.section)||fromObs(row,next++)):row;
    if(dest.some(t=>t.id===c.id||(official&&t.meta?.obs===row.id&&!t.section)))continue;
    adding.push(structuredClone(c));
  }
  if(!adding.length)throw Error('Seçilen dersler zaten kayıtlı.');
  // Keep the linked course with its partner even across department and grade filters.
  const extra=[];
  for(const item of adding){
    const id=item.rules?.linked;
    if(id&&![...dest,...adding].some(c=>c.id===id)){
      const linked=templates.find(t=>t.id===id);
      if(linked){adding.push(structuredClone(linked));extra.push(linked.title);}
    }
  }
  dest.push(...adding);
  if(!defaultsOnly)remember(d,adding);
  const long=adding.filter(c=>c.meta?.practice>=24).length;
  const msg=`<p>${adding.length} ders ${defaultsOnly?seasonTitle(book.season)+' varsayılan listesine':esc(doc.program_name)+' programına ve varsayılan listeye'} eklenecek. Kayıtlı dersler korunacak.</p>
    ${extra.length?`<p>Bağlantı için eklenecek dersler · ${esc(extra.join(', '))}</p>`:''}
    ${official?'<p>Her ders saati için 50 dakika, sınav için 60 dakika önerilir. Süreleri düzenleyebilir, öğretim elemanını ve mevcudu Dersler ekranında tamamlayabilirsiniz.</p>':''}
    ${long?'<div class="warning">24 saatlik uygulama için haftalık süre 0 bırakıldı. Dersleri uygun bloklara bölerek tanımlayın.</div>':''}`;
  confirmAction('Dersleri kaydet',msg,'Kaydet',async()=>{
    await save(d,adding.length+' ders kaydedildi.');navigate(defaultsOnly?'defaults':'courses');
    if(defaultsOnly){book.dept='';book.year='';book.season=templates===d.defaults.fall?'fall':'spring';render();}
  });
}
const catalogActions={
  chooseAll:()=>chooseBook(false),requiredOnly:()=>chooseBook(true),clearSelection:()=>{book.picked.clear();render();},
  newSeason:()=>programForm(true,book.season),storeBook:()=>applyBook(true),applyBook:()=>applyBook(false),
  singleObs:id=>courseForm('',false,fromObs(catalogById(id),0)),
  groupCourse:id=>{const r=catalogById(id);courseForm('',false,{code:r.code,department:r.department,year:Math.ceil(r.semester/2),section:'',title:r.title,lesson:0,exam:60,size:0});},
  editDefault:id=>courseForm(id,false,null,true),
  removeDefault:id=>confirmAction('Varsayılan dersi kaldır','<p>Bu kayıt ve ona ait bağlantılar varsayılan listeden kaldırılacak. Kayıtlı programlar değişmeyecek.</p>','Kaldır',async()=>{
    const d=structuredClone(doc);const list=d.defaults[book.season];
    list.splice(list.findIndex(t=>t.id===+id),1);unlink(list,id);book.picked.delete(+id);await save(d);
  })
};
