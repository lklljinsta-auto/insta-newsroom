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
test('FLASH REPORT cover has no body and detail page uses the body and photographs',()=>{
  const c=context({SlidesApp:{ShapeType:{RECTANGLE:1},ContentAlignment:{TOP:1}}});
  const text=[],photos=[];
  const style=new Proxy({},{get:(_,name)=>name==='then'?undefined:()=>style});
  const page={getBackground:()=>style,insertShape:()=>({getFill:()=>style,getBorder:()=>style,replaceWithImage:(photo,crop)=>photos.push([photo,crop])}),
    insertTextBox:(s)=>{text.push(s);return style;}};
  const story={title:'오늘 밤 공개하는 새 앨범',body:'상세 본문은 둘째 장에 들어간다.'};
  c.flashPage_(page,story,1,['first','second'],'출처 · @test',576,720);
  assert.ok(text.includes(story.title));assert.ok(!text.includes(story.body));assert.deepEqual(photos,[['first',true]]);
  text.length=0;photos.length=0;c.flashPage_(page,story,2,['first','second'],'출처 · @test',576,720);
  assert.ok(text.includes(story.body));assert.ok(text.includes('02 / 02'));assert.deepEqual(photos,[['first',true],['second',true]]);
});
test('only origin-linked photographic evidence is accepted',()=>{
  const c=context();vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/ArticlePhotos.gs','utf8'),c);
  assert.equal(c.primaryImage_('https://third.invalid/f.jpg','article','https://www.reuters.com/topic'),null);
  assert.equal(c.primaryImage_('https://www.reuters.com/logo.png','article','https://www.reuters.com/topic'),null);
  assert.equal(c.primaryImage_('https://pbs.twimg.com.example.com/media/a.jpg','post','x'),null);
  assert.equal(c.primaryImage_('https://pbs.twimg.com/media/test.jpg','post','x').kind,'post');
});
test('prompt setup preserves the document identity when its parent moves',()=>{
  const c=context(); const moved=[];const folder={};c.sub_=()=>folder;c.file_=(f,name)=>f!==folder&&name==='제작 지침'?{moveTo:(dest)=>moved.push(dest)}:null;
  assert.equal(c.promptFolder_({}),folder);assert.deepEqual(moved,[folder]);
});
test('common runtime remains independent of GitHub for 150 distinct Drive owners',()=>{
  const calls=[],c=context({Drive:{Files:{create:({parents})=>{calls.push(parents[0]);return {id:'file-'+parents[0]};}}}});
  for(let i=1;i<=150;i++)assert.equal(c.native_({getFilesByName:()=>({hasNext:()=>false}), getId:()=>String(i)},['자료'],'sheet'),'file-'+i);
  assert.equal(new Set(calls).size,150);
});
