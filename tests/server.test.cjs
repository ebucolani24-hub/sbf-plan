// Exercise the packaged executable against an isolated data directory.
const {spawn} = require('node:child_process');
const {mkdtempSync,readFileSync,existsSync,unlinkSync,rmdirSync}=require('node:fs');
const {join,resolve}=require('node:path');
const {tmpdir}=require('node:os');
const {setTimeout:wait}=require('node:timers/promises');
const assert=require('node:assert/strict');
const test=require('node:test');
const binary=resolve(process.env.SBF_BINARY || 'target/release/sbf-plan.exe');

test('Windows application saves, validates, backs up and reopens offline', {timeout:30000},async()=>{
    assert.ok(existsSync(binary),'Build the Windows executable first');
    const dir=mkdtempSync(join(tmpdir(),'sbf-plan-test-'));
    const addr=join(dir,'adres.txt');
    let child,origin,key;
    function launch(){
        return spawn(binary,['--no-open','--data-dir',dir],{windowsHide:true,stdio:'ignore'});
    }
    async function open(){
        child=launch();
        for(let i=0;i<150;i++){
            const raw=existsSync(addr)?readFileSync(addr,'utf8'):'';
            if(/^http:\/\/127\.0\.0\.1:\d+\/#[0-9a-f]{64}$/.test(raw)){
                [origin,key]=raw.split('#');return;
            }
            await wait(50);
        }
        throw Error('Local server did not start');
    }
    async function request(route,body=null,status=200,headers={}){
        const res=await fetch(origin+'api/'+route,{
            method:body===null?'GET':'POST',headers:{'X-Sbf-Token':key,'Content-Type':'application/json',...headers},
            body:body===null?undefined:JSON.stringify(body)
        });
        assert.equal(res.status,status,route);
        return status===403?res.text():res.json();
    }
    async function stop(){
        await request('stop',{});
        for(let i=0;i<80 && child.exitCode===null;i++)await wait(40);
        assert.equal(child.exitCode,0);assert.equal(existsSync(addr),false);
    }
    try {
        await open();
        const again=launch();
        for(let i=0;i<80 && again.exitCode===null;i++)await wait(40);
        if(again.exitCode===null)again.kill();
        assert.equal(again.exitCode,0,'Second launch should reuse the existing session');
        await request('state',null,403,{'X-Sbf-Token':'wrong'});
        await request('state',null,403,{'Origin':'https://example.org'});
        const {doc:initial,revision}=await request('state');
        assert.equal(initial.demo,false);
        assert.equal(initial.schema,2);
        const rows=await request('catalog');
        assert.equal(rows.filter(r=>!r.group).length,541);
        assert.equal(new Set(rows.map(r=>r.department+'-'+r.semester)).size,24);
        const doc=await request('example');
        assert.ok(doc.demo);
        const blank=await request('blank');
        assert.equal(blank.courses.length,0);
        assert.equal(blank.rooms.length,6);
        const info=await fetch(origin+'app.js');
        assert.ok((await info.text()).includes('function autoPlan'));
        const errorDoc=structuredClone(doc);
        errorDoc.lesson.entries.push(errorDoc.lesson.entries[0]);
        await request('save',{doc:errorDoc,revision},400);
        assert.equal((await request('state')).revision,revision);
        const result=await request('solve',{mode:'exam',doc,revision});
        assert.equal(result.issues.length,0);
        const next=result.doc;
        next.term='Yeni çalışma – Şube 2';
        const saved=await request('save',{doc:next,revision});
        assert.equal(saved.revision,1);
        await request('save',{doc,revision},400);
        assert.equal((await request('previous')).term,doc.term);
        await stop();
        await open();
        assert.equal((await request('state')).doc.term,next.term);
        await stop();
    }finally{
        if(child?.exitCode===null)child.kill();
        for(const k of ['adres.txt','oturum.lockfile','program.json','onceki.json']){
            const path=join(dir,k);
            if(existsSync(path))unlinkSync(path);
        }
        rmdirSync(dir);
    }
});
