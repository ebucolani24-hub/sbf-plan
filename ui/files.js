function download(file,content,type){
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([content],{type}));
  a.href=url;a.download=file;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
}
const stamp=()=>new Date().toLocaleDateString('sv-SE');
function saveBackup(){download('SBF-Plan-'+stamp()+'.json',JSON.stringify(doc,null,2),'application/json');}
const columns=['Kod','Ders','Bölüm','Sınıf','Şube','Öğretim elemanı','Mevcut','Ders dk','Sınav dk','Gözetmenler'];
const courseRow=c=>[c.code,c.title,departments[c.department],c.year,c.section,c.teacher,c.size,c.lesson,c.exam,c.supervisors];
function csvCell(cell){
  // A quoted CSV field can still be interpreted as a formula in a spreadsheet.
  let s=String(cell);
  if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
function csv(name,rows){
  download(name+'.csv','\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n','text/csv;charset=utf-8');
}
function parseCsv(text){
  text=text.replace(/^\uFEFF/,'').replaceAll('\r\n','\n').replaceAll('\r','\n');
  const sep=text.split('\n',1)[0].includes(';')?';':',';
  const rows=[];let row=[],value='',quoted=false;
  for(let i=0;i<=text.length;i++){
    const ch=text[i]??'\n';
    if(ch==='"'){
      if(quoted&&text[i+1]==='"'){value+='"';i++;}
      else quoted=!quoted;
    }else if(!quoted&&(ch===sep||ch==='\n')){
      row.push(value.trim());value='';
      if(ch==='\n'){if(row.some(Boolean))rows.push(row);row=[];}
    }else value+=ch;
  }
  if(quoted)throw Error('CSV dosyasındaki tırnakları kontrol edin.');
  if(!rows.length||JSON.stringify(rows.shift())!==JSON.stringify(columns))throw Error('Başlıklar eşleşmedi. Uygulamanın CSV şablonunu kullanın.');
  if(!rows.length)throw Error('Liste boş.');
  return rows.map((r,i)=>{
    const [code,title,dep,year,section,teacher,size,lesson,exam,supervisors]=r;
    const department=departments.findIndex((d,j)=>[d,shortDept[j]].some(x=>x.toLocaleLowerCase('tr')===dep?.toLocaleLowerCase('tr')));
    if(r.length!==10||department<0||!code||!title||!teacher||![year,size,lesson,exam].every(v=>/^\d+$/.test(v)))
      throw Error((i+2)+'. satır hatalı. Bölüm, alan sayısı ve sayısal değerleri kontrol edin.');
    return {code,title,department,year:+year,section,teacher,size:+size,lesson:+lesson,exam:+exam,supervisors};
  });
}
function dataRows(){
  const heads=['Gün','Başlangıç','Bitiş','Kod','Ders','Bölüm','Sınıf','Şube','Öğretim elemanı','Mevcut','Salon'];
  const rows=filteredEntries().map(e=>{
    const c=getCourse(e.course);
    const row=[mode==='lesson'?dateLabel(e.day,mode):e.day.split('-').reverse().join('.'),time(e.start),time(e.start+c[mode]),...courseRow(c).slice(0,7),roomNames(e)];
    if(mode==='exam')row.push(c.supervisors);
    return row;
  });
  if(mode==='exam')heads.push('Gözetmenler');
  return [heads,...rows];
}
function printPlan(){
  const [heads,...rows]=dataRows();
  if(!rows.length)throw Error('Yazdırmak için oturum yok.');
  const sub=[doc.term,mode==='exam'?doc.exam_name+' · '+fmt(doc.from,true)+' – '+fmt(doc.until,true):'Haftalık ders programı',
    filters.dept!==''?departments[+filters.dept]:'',filters.year?filters.year+'. sınıf':'',
    getRoom(filters.room)?.name,filters.staff,filters.search].filter(Boolean).join(' · ');
  $('#print').innerHTML=`<h2>Erzincan Binali Yıldırım Üniversitesi</h2><h3>Spor Bilimleri Fakültesi · ${names[mode]}</h3>
    <p>${esc(sub)}</p>${doc.demo?'<p>ÖRNEK VERİLER</p>':''}${unplaced().length?`<p>Taslak · Fakülte genelinde ${unplaced().length} oturum eksik</p>`:''}
    <table><thead><tr>${heads.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>
    ${rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')}</tbody></table>`;
  dialog.close();window.print();
}
function exportForm(){
  const active=page==='lesson'||page==='exam';
  modal('Dışa aktar',`${active?`<p>${names[mode]} · ${filteredEntries().length} oturum. Seçili filtreler uygulanır ve tüm haftalar dâhil edilir.</p>
    ${btn('print','Yazdır veya PDF olarak kaydet','download')}
    ${btn('plan-csv','Programı CSV olarak indir','download')}`:''}
    ${btn('courses-csv','Tüm dersleri CSV olarak indir','book')}
    ${btn('backup','Çalışma yedeğini indir (JSON)','data')}`);
}
function startImport(){
  modal('Ders listesi içe aktar',`<p>CSV şablonundaki başlıkları değiştirmeden doldurun. Bölüm alanına tam ad veya SY, AE, BES yazabilirsiniz. Kodlamayı UTF-8 seçin.</p>
    <p>Her satır bir ders kaydıdır. Kendi çalışmanıza yeni satırlar eklenir. Örnek çalışma açıksa onayınızdan sonra örnek dersler ve oturumlar kaldırılır.</p>
    ${btn('template','CSV şablonunu indir','download')}${btn('select-csv','CSV dosyası seç','upload','primary')}
    ${doc.demo?btn('new','Boş çalışma oluştur','add'):''}`);
}
function chooseFile(csvFile){
  const input=$('#file');input.value='';input.accept=csvFile?'.csv':'.json';
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    try{
      if(file.size>4*1024*1024)throw Error('Dosya 4 MB sınırını aşıyor.');
      const text=await file.text();
      if(csvFile){
        const rows=parseCsv(text);
        const next=structuredClone(doc);
        const removeDemo=next.demo;
        if(removeDemo){
          next.courses=[];next.lesson.entries=[];next.exam.entries=[];next.demo=false;
        }
        const first=nextId(next.courses);
        next.courses.push(...rows.map((c,i)=>({...c,id:first+i})));
        const preview=await api('review',{doc:next});
        if(preview.issues.length)throw Error('Ders verisi uyumsuz.');
        confirmAction('Ders listesini onayla',`<p>${rows.length} yeni kayıt eklenecek. ${removeDemo?'Örnek çalışma içindeki dersler ve oturumlar kaldırılacak.':'Mevcut dersler korunacak.'}</p>
        ${table(['Kod','Ders','Grup'],rows.slice(0,6).map(c=>[esc(c.code),esc(c.title),tag(c)]))}`,'İçe aktar',()=>save(next,'Dersler içe aktarıldı.'));
      }else{
        let next;try{next=JSON.parse(text);}catch{throw Error('Geçersiz JSON dosyası.');}
        const result=await api('review',{doc:next});
        if(result.issues.length)throw Error('Yedekte geçersiz oturum var. Mevcut kayıtlar korunuyor.');
        replaceWork(result.doc,'Yedeği geri yükle');
      }
    }catch(e){error(e);}
  };
  input.click();
}
function replaceWork(next,title){
  confirmAction(title,`<p>Yeni içerik <b>${esc(next.term)}</b> dönemine ait ${next.courses.length} ders, ${next.rooms.length} salon ve ${next.exam.entries.length} sınav içeriyor. Mevcut çalışmanın yerini alacak.</p>
    ${btn('backup','Önce mevcut çalışmayı indir','download')}`,'Çalışmayı aç',async()=>{resetFilters();await save(next);});
}
async function newWork(){
  const next=await api('blank');
  modal('Yeni çalışma oluştur',`<p>Mevcut dersler, oturumlar ve zaman kısıtları temizlenecek. Dönem ve sınav ayarlarınız korunacak.</p>
    ${check('rooms','yes',true,'Mevcut salonları ve kapasitelerini koru.')}
    ${btn('backup','Önce mevcut çalışmayı indir','download')}`,'Yeni çalışma oluştur',async f=>{
    for(const k of ['term','exam_name','from','until','daily_limit','simultaneous'])next[k]=doc[k];
    for(const k of ['lesson','exam'])next[k]={...doc[k],entries:[]};
    if(f.has('rooms'))next.rooms=doc.rooms;
    resetFilters();await save(next,'Boş çalışma oluşturuldu.');navigate('courses');
  });
}
