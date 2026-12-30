// Pure functions in the shipped interface. No browser or external packages.
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');
const code = ['common','views','forms','files','app'].map(name=>
    readFileSync(join(__dirname,'..','ui',name+'.js'),'utf8')).join('\n');
const sandbox={location:{hash:''}, document:{querySelector(){return {addEventListener(){}}},addEventListener(){}}};
const fn=runInNewContext(code.replace(/\nstart\(\);\s*$/,'')+
    '\n({csvCell,parseCsv,columns,minutes,time,esc,compareRelease})',sandbox);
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
