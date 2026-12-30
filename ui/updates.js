let updateState={status:'idle',message:'Henüz kontrol edilmedi.'};
let checkedAt='';
const updateActions={
  checkUpdate:()=>nativeAction('check'),

  github:()=>nativeAction('release'),
  install:()=>confirmAction('Güncellemeyi yükle',`<p>${esc(updateState.tag)} indirilecek. Paket doğrulandıktan sonra açık program yedeklenecek ve uygulama yeniden başlatılacak.</p>`,'İndir ve yükle',()=>{
    dialog.close();nativeAction('install');
  })
};
function nativeAction(action){
  if(!window.chrome?.webview)throw Error('Güncelleme için Windows uygulamasını açın.');
  window.chrome.webview.postMessage(action);
}
function startUpdates(){
  if(!window.chrome?.webview)return;
  window.chrome.webview.addEventListener('message',event=>{
    updateState=event.data;
    if(updateState.status!=='busy')checkedAt=new Date().toLocaleString('tr-TR');
    if(page==='updates'||updateState.status==='new')render();
    if(updateState.status==='new'&&page!=='updates')toast('Yeni sürüm var · '+updateState.tag+' · Güncelleme kontrolü menüsünü açın.');
  });
  nativeAction('check');
  setInterval(()=>{if(!dialog.open&&!busy)nativeAction('check');},4*60*60*1000);
}
function updateView(){
  const u=updateState,working=u.status==='busy';
  return heading('<p>Windows x64 · GitHub sürümleri</p>')+
    `<div class="stack"><section class="card pad stack"><div class="spread wrap"><div><h3>EBYU Ders Programı ve Sınav Tarih</h3>
    <p>Kurulu sürüm <b>v${esc(version)}</b>${u.tag?' · Son kararlı sürüm <b>'+esc(u.tag)+'</b>':''}</p></div>
    ${working?'':btn('checkUpdate','Güncellemeleri denetle','download')}</div>
    <div class="${u.status==='error'?'warning':'notice'}">${icon(u.status==='ok'?'check':'info')}<p>${esc(u.message)}</p></div>
    ${u.notes?`<div><h3>Sürüm notları</h3><p class="notes">${esc(u.notes)}</p></div>`:''}
    <div class="actions">${u.status==='new'?btn('install','Güncellemeyi indir ve yükle','download','primary'):''}
    ${btn('github','GitHub sürümlerini aç','folder','small')}${btn('backup','Verileri yedekle','data','small')}</div></section>
    <section class="card pad stack"><h3>${icon('folder')} GitHub · ebucolani24-hub/sbf-plan</h3>
    <p>Açılışta ve uygulama açıkken dört saatte bir son kararlı sürüm kontrol edilir. Yeni sürüm bulunduğunda indirme ve kurulum için onayınız istenir. Uygulama Windows paketinin SHA-256 değerini kontrol eder ve önceki sürümün bir kopyasını saklar.</p>
    ${checkedAt?`<small>Son kontrol · ${esc(checkedAt)}</small>`:''}
    <small>Planlama internet olmadan çalışır. Dersler ve kişi bilgileri GitHub’a gönderilmez.</small></section></div>`;
}