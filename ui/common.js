"use strict";
const $ = s => document.querySelector(s);
const departments = ['Spor Yöneticiliği','Antrenörlük Eğitimi','Beden Eğitimi ve Spor'];
const days = ['','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
const shortDept = ['SY','AE','BES'];
const names = {lesson:'Ders programı',exam:'Sınav programı',courses:'Dersler',rooms:'Salonlar',rules:'Takvim ve kurallar',data:'Veri ve yedekleme',programs:'Programlar ve sınıflar',defaults:'Varsayılan ders programı',catalog:'Ders bilgi paketi',updates:'Güncelleme kontrolü'};
const icons = {
  calendar:'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 9h18M8 2v4m8-4v4M7 13h2m3 0h2m3 0h.1M7 17h2m3 0h2',
  exam:'M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6',
  book:'M12 6C8 3 5 4 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-3 0-6-1-10 2v14',
  room:'M3 21h18M6 21V3h12v18M14 12h.1',
  sliders:'M4 6h9m4 0h3M4 12h3m4 0h9M4 18h10m4 0h2M13 4h4v4h-4ZM7 10h4v4H7ZM14 16h4v4h-4Z',
  data:'M4 6c0-5 16-5 16 0s-16 5-16 0v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0',
  cap:'m2 9 10-5 10 5-10 5L2 9Zm4 3v5q6 5 12 0v-5m4-3v7',
  school:'M2 9l10-6 10 6H2ZM4 19h16M2 22h20M6 11v6m4-6v6m4-6v6m4-6v6',
  down:'m6 9 6 6 6-6', left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
  add:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',
  wand:'m3 18 13-13 3 3L6 21l-3-3Zm9-9 3 3M5 3v5M2.5 5.5h5M19 14v6m-3-3h6M21 1v3m-1.5-1.5h3',
  check:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM8 12l3 3 5-6',
  download:'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5',
  upload:'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 15V3M7 8l5-5 5 5',
  lock:'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1M8 10V7a4 4 0 1 1 8 0v3M12 14v2',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
  grid:'M3 4h18v16H3zM3 9h18M9 9v11m6-11v11',
  clock:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 7v5l3 2',
  edit:'M4 16 16 4q4-3 5 2L8 20l-5 1 1-5ZM14 6l4 4',
  trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0ZM14.4 10a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0Z',
  info:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 11v5m0-9v.3',
  folder:'M3 6V4h7l2 3h9v13H3zM3 10h18',
  help:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM9 9q1-4 5-2c3 3-2 4-2 6m0 3v.2',
  menu:'M4 6h16M4 12h16M4 18h16',copy:'M9 9h11v12H9zM5 16H3V3h12v2'
};
const icon = key => key ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>` : '';
const esc = value => String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn = (action,text,symbol='',cls='',id='',title='')=>`<button type="button" data-action="${esc(action)}" data-id="${esc(id)}" class="${cls}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${icon(symbol)}${text}</button>`;
const option = (v,s,selected) => `<option value="${esc(v)}" ${String(v)===String(selected)?'selected':''}>${esc(s)}</option>`;
const pick = (name,options,selected,attrs='')=>`<select name="${name}" ${attrs}>${options.map(([k,s])=>option(k,s,selected)).join('')}</select>`;
const field=(label,html,cls='')=>`<label class="${cls}">${label}${html}</label>`;
const input=(n,v,t='text',attrs='required')=>`<input name="${n}" type="${t}" value="${esc(v)}" ${attrs}>`;
const number=(n,v,min=0,max=5000)=>input(n,v,'number',`required min="${min}" max="${max}"`);
const check=(n,v,active,label)=>`<label class="check"><input type="checkbox" name="${n}" value="${esc(v)}" ${active?'checked':''}>${esc(label)}</label>`;
const pad=n=>String(n).padStart(2,'0');
const time=n=>pad(Math.floor(n/60))+':'+pad(n%60);
function minutes(t){
  const m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(t.trim());
  if(!m) throw Error('Saatleri 08:30, 09:30 biçiminde girin.');
  return +m[1]*60 + +m[2];
}
const date=s=>new Date(s+'T12:00:00Z');
const fmt=(s,long=false)=>date(s).toLocaleDateString('tr-TR',{timeZone:'UTC',day:'numeric',month:long?'long':'short',year:long?'numeric':undefined});
const dateLabel=(key,mode)=>mode==='lesson'?days[+key]:fmt(key)+' '+days[date(key).getUTCDay()||7];
const dayKeys=(m)=>{
  if(m==='lesson')return [...doc.lesson.days].sort().map(String);
  const keys=[];
  for(let dt=date(doc.from);dt<=date(doc.until);dt.setUTCDate(dt.getUTCDate()+1)){
    if(doc.exam.days.includes(dt.getUTCDay()||7))keys.push(dt.toISOString().slice(0,10));
  }
  return keys;
};
const getCourse=id=>doc.courses.find(c=>c.id===+id);
const getRoom=id=>doc.rooms.find(r=>r.id===+id);
const roomNames=e=>e.rooms.map(id=>getRoom(id)?.name??'?').join(' + ');
const group=c=>c.year+'. sınıf'+(c.section?' / '+c.section:'');
const label=c=>c.code+' · '+c.title+' ('+shortDept[c.department]+' '+group(c)+')';
const nextId=arr=>1+Math.max(0,...arr.map(x=>x.id));
const staffNames=()=>[...new Set(doc.courses.flatMap(c=>[...c.teacher.split(';'),...c.supervisors.split(';')]).map(s=>s.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
const tag=c=>`<span class="d${c.department} tag">${shortDept[c.department]} · ${esc(group(c))}</span>`;
const table=(cols,rows)=>`<div class="table-scroll"><table class="list"><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const dialog=$('#dialog');
let doc,rev,version,backup,toastTimeout,submitter;
let page='lesson',mode='lesson',view='week',offset=0,issues=[];
let filters={dept:'',year:'',room:'',staff:'',search:''};
const token=location.hash.slice(1);
async function api(route, payload){
  const init={headers:{'X-Sbf-Token':token}};
  if(payload){init.method='POST';init.headers['Content-Type']='application/json';init.body=JSON.stringify({...payload,revision:rev});}
  let response;
  try{response=await fetch('/api/'+route,init);}
  catch{throw Error('Uygulamaya erişilemiyor. Program dosyasını yeniden açın.');}
  if(response.status===403)throw Error('Oturum geçersiz. Uygulamayı yeniden açın.');
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'İşlem tamamlanamadı.');
  return data;
}
function toast(text){
  const box=$('#toast');box.textContent=text;box.hidden=false;
  clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>box.hidden=true,4200);
}
function error(e){
  if(!dialog.open){toast(e.message);return;}
  const msg=$('#error');msg.textContent=e.message;msg.hidden=false;
  msg.scrollIntoView({block:'nearest'});
}
function modal(title,body,ok='',fn=null,left='',wide=false){
  submitter=fn;
  dialog.classList.toggle('wide',wide);
  dialog.innerHTML=`<form><header><h2 id="dialog-title">${esc(title)}</h2>${btn('close','','close','flat','','Kapat')}</header>
    <div class="modal-body">${body}<div id="error" role="alert" class="error" hidden></div></div>
    ${ok?`<footer>${left?'<div class="left">'+left+'</div>':''}${btn('close','Vazgeç')}<button class="primary" type="submit">${ok}</button></footer>`:''}</form>`;
  dialog.setAttribute('aria-labelledby','dialog-title');
  if(!dialog.open)dialog.showModal();
}
function confirmAction(title,body,ok,fn){modal(title,body,ok,fn);}
async function save(next,message='Değişiklikler kaydedildi.'){
  const result=await api('save',{doc:next});
  doc=next;rev=result.revision;backup=true;issues=[];
  if(filters.room&&!getRoom(filters.room))filters.room='';
  if(!staffNames().includes(filters.staff))filters.staff='';
  dialog.close();render();toast(message);
}
async function review(next,message){
  const result=await api('review',{doc:next});
  if(!result.issues.length)return save(next,message);
  confirmAction('Programı etkileyen değişiklik',`<p>Bu işlemle uyumsuz hâle gelen ${result.issues.length} oturum, sabit olanlar dâhil takvimden çıkarılacak. Diğer oturumlar korunacak.</p>${issueList(result.issues)}`,
    'Değişikliği uygula',()=>save(result.doc,message));
}
function resetFilters(){filters={dept:'',year:'',room:'',staff:'',search:''};offset=0;}
function issueList(list){
  return list.map(i=>`<div class="details"><b>${i.mode==='exam'?'Sınav':'Ders'} · ${esc(getCourse(i.course)?.title??'Kayıt')}</b><p>${esc(i.reason)}</p></div>`).join('');
}
