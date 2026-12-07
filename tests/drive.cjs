const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function context(extra={}){
  const c=vm.createContext(extra);
  for(const f of ['Storage','Collection','Production','Pipeline','Artwork','Publishing'])vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/'+f+'.gs','utf8'),c);
  return c;
}
test('same privacy check rejects shared, trashed, foreign and misplaced resources',()=>{
  const file={ownedByMe:true,parents:['my-root'],permissions:[{type:'user',role:'owner'}]};
  const c=context({Drive:{Files:{get:()=>file}}});assert.equal(c.private_('a','my-root'),'a');
  assert.throws(()=>c.private_('a','other'));file.permissions.push({type:'user',role:'reader'});assert.throws(()=>c.private_('a','my-root'));
  file.permissions.pop();file.trashed=true;assert.throws(()=>c.private_('a','my-root'));file.trashed=false;file.ownedByMe=false;assert.throws(()=>c.private_('a','my-root'));
});
test('every newly created Workspace file has the requesting user folder as parent',()=>{
  let user='one';const calls=[];const c=context({Drive:{Files:{create:({parents})=>{calls.push(parents[0]);return {id:'doc'};}}}});
  const folder=()=>({getFilesByName:()=>({hasNext:()=>false}),getId:()=>user});
  c.native_(folder(),['수집 기록'],'google-sheet');user='two';c.native_(folder(),['수집 기록'],'google-sheet');assert.deepEqual(calls,['one','two']);
});
test('ending a slot or disabling auto cannot send media',()=>{
  const c=context();assert.equal(c.deliver_({auto:false},'token',{}, {},()=>{}),false);
  assert.equal(c.deliver_({auto:true,igId:'1'},'token',{}, {slot:0},()=>{}),false);
});
test('uncertain remote publish can only be reconciled, never sent again',()=>{
  let calls=0;const c=context();c.graph_=(_l,_t,path,args,post)=>{calls++;assert.equal(post,undefined);assert.equal(path,'container');return {status_code:'IN_PROGRESS'};};
  assert.equal(c.deliver_({auto:true,igId:'7'},'token',{}, {slot:Date.now(),sent:true,parent:'container'},()=>{}),false);
  assert.equal(calls,1);
});
test('runtime has no GitHub or old newsroom network destinations',()=>{
  for(const f of ['Storage','Collection','Production','Pipeline','Publishing','Artwork','Workspace']){
    const s=fs.readFileSync(__dirname+'/../apps-script/'+f+(f==='Workspace'?'.html':'.gs'),'utf8');
    assert.doesNotMatch(s,/https?:\/\/[^\s'"]*(?:github\.com|github\.io|githubusercontent\.com|chatgpt\.site)/i);
  }
});
