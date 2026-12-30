function navigate(id){
  $('#nav').classList.remove('open');
  page=id;resetFilters();
  if(id==='lesson'||id==='exam'){
    if(mode!==id)issues=[];
    mode=id;view=id==='exam'?'list':'week';
  }
  render();window.scrollTo(0,0);
}
function help(){
  modal('SBF Plan kullanım kılavuzu',`<h3>1. Çalışmanızı hazırlayın</h3>
  <p>Örnek veriler düğmesinden yeni çalışma oluşturun. Salonların ders ve sınav kapasitelerini kontrol edin. Dersleri tek tek ekleyin veya Dersler bölümündeki CSV şablonunu kullanın.</p>
  <h3>2. Grupları ve görevleri tanımlayın</h3>
  <p>Bir kayıt, bir haftalık ders bloğu ve bir sınav tanımlar. İkinci bir ders bloğu için dersi çoğaltıp sınav süresini sıfırlayın. Şubesi boş kayıtlar aynı bölüm ve sınıftaki tüm şubeleri kapsar. Bir kişiyi her yerde aynı adla yazın.</p>
  <h3>3. Takvimi ayarlayın</h3>
  <p>Dönem adına tıklayın. Sınav tarihlerini ve günlük sınırı seçin. Dersler sınav günlerinde de sürecekse ilgili kutuyu işaretleyin. Takvim ve kurallar bölümünde saatleri, tatilleri, kapalı salonları ve uygun olmayan kişileri ekleyin.</p>
  <h3>4. Planı oluşturun</h3>
  <p>Önce sabit oturumları yerleşmeyen kayıtlar listesinden seçin. Otomatik planla işlemi tüm bölümleri birlikte değerlendirir. Öneriyi gözden geçirip uygulayın. Kartlara tıklayarak saat ve salon değiştirebilirsiniz.</p>
  <h3>5. Kontrol edin ve paylaşın</h3>
  <p>Yerleşmeyen kayıtları kontrol edin. Dışa aktar menüsünden CSV alın veya PDF yazdırın. Sınav birden çok salona bölünüyorsa öğrenci dağılımını ve her salonun gözetmenini ayrıca belirleyin. Tek tek öğrencilerin alttan aldığı dersler takip edilmez.</p>
  ${doc.demo?btn('new','Yeni çalışma oluştur','add','primary'):''}`);
}
const actions={
  updates:updateForm,shutdown,nav:navigate,close:()=>dialog.close(),help,menu:()=>$('#nav').classList.toggle('open'),
  view:id=>{view=id;render();},prev:()=>{offset--;render();},next:()=>{offset++;render();},
  reset:()=>{resetFilters();dialog.close();render();},filters:filterForm,
  course:courseForm,copy:id=>courseForm(id,true),room:roomForm,term:termForm,calendar:calendarForm,block:blockForm,
  'del-course':id=>removeItem('course',id),'del-room':id=>removeItem('room',id),'del-block':id=>removeItem('block',id),
  missing:()=>selectEvent(unplaced(),true),group:id=>selectEvent(id.split(',').map(getCourse)),
  place:placementForm,unplace:id=>{
    const next=structuredClone(doc);
    next[mode].entries=next[mode].entries.filter(e=>e.course!==+id);
    confirmAction('Takvimden çıkar','<p>Ders kaydı korunacak. Bu programdaki oturumu kaldırmak istediğinize emin misiniz?</p>','Çıkar',()=>save(next));
  },
  solve:autoPlan,export:exportForm,print:printPlan,backup:saveBackup,
  'plan-csv':()=>{if(!filteredEntries().length)throw Error('Dışa aktarılacak kayıt yok.');csv((doc.demo?'Ornek-':'')+(mode==='exam'?'Sinav':'Ders')+'-Programi',dataRows());},
  'courses-csv':()=>csv('Dersler',[columns,...doc.courses.map(courseRow)]),
  'import-csv':startImport,template:()=>csv('Ders-Sablonu',[columns]),'select-csv':()=>chooseFile(true),
  restore:()=>chooseFile(false),new:newWork,example:async()=>replaceWork(await api('example'),'Örnek çalışmayı aç'),
  undo:async()=>replaceWork(await api('previous'),'Önceki kayda dön')
};
let busy=false,heartbeat;
function compareRelease(remote,local){
  const parse=v=>/^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number);
  const a=parse(remote),b=parse(local);
  if(!a||!b)throw Error('Sürüm etiketi okunamadı.');
  return a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
}
function updateForm(){
  const owner=repo||'';
  modal('GitHub sürüm denetimi',`<p>Kurulu sürüm <b>v${esc(version)}</b>. Yalnızca depo adıyla GitHub’a istek yapılır. Program kayıtları gönderilmez.</p>
    ${field('GitHub deposu',input('repository',owner,'text',owner?'readonly':'required placeholder="kullanici/depo"'))}
    <p>Yalnızca güvendiğiniz depodan güncelleme alın. Özel depolarda sürüm sayfasını oturum açarak kontrol edebilirsiniz.</p><div id="release"></div>`,'Denetle',async f=>{
    const slug=dataText(f,'repository');
    if(!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(slug))throw Error('Depo adını kullanıcı/depo biçiminde girin.');
    const box=$('#release'),link=`<a class="button" href="https://github.com/${slug}/releases/latest" rel="noopener noreferrer" target="_blank">GitHub sürüm sayfasını aç</a>`;
    $('#error').hidden=true;
    box.innerHTML='<p>Denetleniyor…</p>';
    let data;
    try{
      const res=await fetch('https://api.github.com/repos/'+slug+'/releases/latest',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!res.ok)throw Error();
      data=await res.json();
    }catch{
      box.innerHTML=`<div class="stack"><p>Sürüm bilgisi alınamadı. Bağlantıyı, depo adını ve yayımlanmış sürümleri kontrol edin.</p>${link}</div>`;
      return;
    }
    const newer=compareRelease(data.tag_name,version)>0;
    box.innerHTML=`<div class="stack"><div class="notice">${newer?'Yeni sürüm var':'Daha yeni kararlı sürüm bulunamadı'} · ${esc(data.tag_name)}</div>${link}
      <p>Güncellemeden önce yedek alın. Uygulamayı kapatıp yeni Windows paketini ayrı klasöre çıkartın ve yeni sürümü açın.</p></div>`;
  });
}
function shutdown(){
  confirmAction('Uygulamayı kapat','<p>Bu bilgisayardaki tüm SBF Plan sekmelerinin bağlantısı kesilecek. Kaydedilmiş veriler korunur.</p>','Kapat',async()=>{
    await api('stop',{});clearInterval(heartbeat);dialog.close();
    $('#header').innerHTML='';$('#nav').innerHTML='';
    $('#main').innerHTML=empty('Uygulama kapatıldı','Bu sekmeyi kapatabilirsiniz. Yeniden başlatmak için program dosyasını açın.');
  });
}
async function execute(fn,el){
  if(busy)return;
  busy=true;if(el)el.disabled=true;
  try{await fn();}catch(e){error(e);}
  finally{busy=false;if(el)el.disabled=false;}
}
document.addEventListener('click',event=>{
  const b=event.target.closest('[data-action]');
  if($('#nav').classList.contains('open')&&!event.target.closest('#nav')&&b?.dataset.action!=='menu'){
    $('#nav').classList.remove('open');return;
  }
  if(!b)return;
  execute(()=>actions[b.dataset.action](b.dataset.id),b);
});
document.addEventListener('change',event=>{
  const k=event.target.dataset.filter;
  if(k){filters[k]=event.target.value;offset=0;render();}
});
dialog.addEventListener('submit',event=>{
  event.preventDefault();
  if(submitter)execute(()=>submitter(new FormData(event.target)),event.submitter);
});
async function start(){
  try{
    const state=await api('state');
    doc=state.doc;rev=state.revision;version=state.version;repo=state.repo;backup=state.backup;
    render();
    heartbeat=setInterval(()=>api('ping').catch(()=>toast('Oturum sona erdi. Uygulamayı yeniden açın.')),45000);
  }catch(e){$('#main').innerHTML=`<div class="warning">${esc(e.message)}</div>`;}
}
start();
