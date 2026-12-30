// Pure functions in the shipped interface. No browser or external packages.
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');
const code = ['common','views','forms','files','workspace','catalog','updates','app'].map(name=>
    readFileSync(join(__dirname,'..','ui',name+'.js'),'utf8')).join('\n');
const sandbox={structuredClone,location:{hash:''}, document:{querySelector(){return {addEventListener(){}}},addEventListener(){}}};
const fn=runInNewContext(code.replace(/\nstart\(\);\s*$/,'')+
    '\n({csvCell,parseCsv,columns,minutes,time,esc,compareRelease,fromObs,remember,nextCourseId,makeActive,unlink,courseKey})',sandbox);
test('CSV preserves Turkish names, separators and quotes',()=>{
    const row=['B101','Spor, "Sağlık" ve Eğitim','Beden Eğitimi ve Spor',2,'1','İpek Gür; Can Öz',35,100,50,'A; B'];
    const csv='\uFEFF'+[fn.columns,row].map(r=>r.map(fn.csvCell).join(';')).join('\r\n');
    const [record]=fn.parseCsv(csv);
    assert.equal(record.title,row[1]);
    assert.equal(record.department,2);
    assert.equal(record.supervisors,'A; B');
    assert.equal(record.size,35);
    assert.equal(record.teacher,row[5]);
});
test('Invalid CSV is rejected before saving',()=>{
    assert.throws(()=>fn.parseCsv('a;b;c\n1;2;3'));
    assert.throws(()=>fn.parseCsv(fn.columns.join(';')+'\n"unfinished'));
});
test('Formula-like spreadsheet fields and HTML are escaped',()=>{
    assert.equal(fn.csvCell('=2+3'),'"\'=2+3"');
    assert.equal(fn.esc('<em>"&'), '&lt;em&gt;&quot;&amp;');
});
test('Clock conversion checks boundaries',()=>{
    assert.equal(fn.minutes('8:05'),485);
    assert.equal(fn.time(485),'08:05');
    assert.throws(()=>fn.minutes('24:10'));
});
test('Release versions are compared numerically',()=>{
    assert.ok(fn.compareRelease('v0.10.0','0.9.3')>0);
    assert.equal(fn.compareRelease('v1.0.2','1.0.2'),0);
    assert.ok(fn.compareRelease('0.9.9','1.0.0')<0);
    assert.throws(()=>fn.compareRelease('latest','1.0.0'));
});
test('Each of the 24 term lists contains real data and elective groups remain separate',()=>{
    const all=JSON.parse(readFileSync(join(__dirname,'..','data','curriculum.json'),'utf8'));
    assert.equal(new Set(all.map(t=>t.id)).size,all.length);
    const groupIds=new Set(all.filter(r=>r.group).map(r=>r.id));
    assert.equal(groupIds.size,42);
    const records=all.filter(r=>!r.group);
    assert.equal(records.length,541);
    assert.equal(records.filter(r=>r.credit===null).length,139);
    assert.equal(new Set(records.map(t=>t.department+'-'+t.semester)).size,24);
    for(const r of records){
        if(r.parent)assert.ok(groupIds.has(r.parent));
        const c=fn.fromObs(r,1);
        assert.equal(c.year,Math.ceil(r.semester/2));
        assert.equal(c.size,0);
        assert.equal(c.meta.ects,r.ects);
        assert.equal(c.meta.credit,r.credit);
        assert.ok(Number.isInteger(c.lesson)&&c.lesson<=720);
    }
});
test('Program switching preserves class lists, default identities and independent schedules',()=>{
    const d={archives:[],defaults:{fall:[],spring:[]},season:'fall',courses:[],classes:[{label:'A'}]};
    d.courses=[{id:1,title:'İlk',rules:{relation:'same',linked:2}},{id:2,title:'İkinci'}];
    fn.remember(d,[d.courses[0]]);
    assert.equal(d.defaults.fall.length,2);
    d.courses[0].title='Düzenlendi';
    assert.equal(d.defaults.fall[0].title,'İlk');
    fn.remember(d,[d.courses[0]]);assert.equal(d.defaults.fall.length,2);
    const spring=fn.makeActive(d,{courses:[],classes:[],season:'spring'});
    assert.equal(fn.nextCourseId(spring),3);
    spring.courses.push({id:3,title:'Bahar'});
    fn.remember(spring,spring.courses);
    const back=fn.makeActive(spring,spring.archives[0],0);
    assert.equal(back.classes[0].label,'A');
    assert.equal(back.defaults.spring[0].id,3);assert.equal(back.archives.length,1);
    assert.equal(back.archives[0].archives.length,0);
    fn.unlink(back.courses,2);
    assert.equal(back.courses[0].rules.linked,null);
    assert.equal(back.defaults.fall[0].rules.linked,2);
    assert.equal(back.defaults.fall[0].title,'Düzenlendi');
});
