const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function context(extra={}){
  const c=vm.createContext(extra);
  for(const f of ['Storage','Desk','Collection','Production','Pipeline','Artwork','Publishing','CardTemplates','Startup'])vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/'+f+'.gs','utf8'),c);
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
  const c=context();assert.equal(c.deliver_({auto:false},'test-placeholder',{}, {},()=>{}),false);
  assert.equal(c.deliver_({auto:true,igId:'1'},'test-placeholder',{}, {slot:0},()=>{}),false);
});
test('uncertain remote publish can only be reconciled, never sent again',()=>{
  let calls=0;const c=context();c.graph_=(_l,_t,path,args,post)=>{calls++;assert.equal(post,undefined);assert.equal(path,'container');return {status_code:'IN_PROGRESS'};};
  assert.equal(c.deliver_({auto:true,igId:'7'},'test-placeholder',{}, {slot:Date.now(),sent:true,parent:'container'},()=>{}),false);
  assert.equal(calls,1);
});
test('background collection and personal data never use GitHub storage',()=>{
  for(const f of ['Storage','Desk','Collection','Production','Pipeline','Publishing','Artwork','CardTemplates','Workspace']){
    const s=fs.readFileSync(__dirname+'/../apps-script/'+f+(f==='Workspace'?'.html':'.gs'),'utf8');
    const code=s.replace("https://lklljinsta-auto.github.io/insta-newsroom/","");
    assert.doesNotMatch(code,/https?:\/\/[^\s'"]*(?:github\.com|github\.io|githubusercontent\.com|chatgpt\.site)/i);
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
test('arbitrarily named templates are filtered by owner and selected separately for each page',()=>{
  const own={ownedByMe:true,permissions:[{type:'user',role:'owner'}],md5Checksum:'aa'};
  const c=context({Drive:{Files:{list:({pageToken})=>pageToken?{files:[{...own,id:'second',name:'B'}]}:{nextPageToken:'more',files:[
    {...own,id:'shared',name:'aaa',permissions:[{type:'user',role:'reader'}]},
    {...own,id:'foreign',name:'bbb',ownedByMe:false},{...own,id:'first',name:'A'}]}}}});
  const items=c.templateFiles_({getId:()=>'mine'});
  assert.deepEqual(Array.from(items,t=>t.id),['first','second']);
  assert.deepEqual(Array.from(c.templateSelection_(items,{}),t=>t?.id),['first','second']);
  assert.deepEqual(Array.from(c.templateSelection_(items,{cover:'second',body:'first'}),t=>t.id),['second','first']);
  assert.throws(()=>c.templateSelection_(items,{cover:'default',body:'missing'}),/이동/);
  assert.deepEqual(Array.from(c.templateSelection_([],{cover:'default',body:'missing'})),[null,null]);
  assert.deepEqual(Array.from(c.templateSelection_([],{})),[null,null]);
});
test('private template folder URL and human path resolve to existing folders only',()=>{
  const children=new Map(),folders=new Map();
  function folder(name,id,parent){const item={getId:()=>id,getFoldersByName:n=>{let child=children.get(id+'/'+n);return {hasNext:()=>!!child,next:()=>{const hit=child;child=null;return hit;}};}};
    children.set(parent+'/'+name,item);folders.set(id,item);return item;}
  const home=folder('home','my-home',''),root=folder('인스타 자동 뉴스룸','my-news',home.getId()),child=folder('크리에이티브','SYNTHETIC_FOLDER_FOR_UNIT_TESTS',root.getId());
  const c=context({DriveApp:{getRootFolder:()=>home,getFolderById:id=>folders.get(id)}});let checked=0;c.private_=id=>{checked++;return id;};
  assert.equal(c.templateFolder_(root,'내 드라이브/인스타 자동 뉴스룸/크리에이티브'),child);
  assert.equal(c.templateFolder_(root,'https://drive.google.com/drive/u/0/folders/'+child.getId()+'?usp=sharing'),child);
  assert.ok(checked>=3);assert.throws(()=>c.templateFolder_(root,'없는 폴더'));assert.throws(()=>c.templateFolder_(root,'https://example.org/somewhere'));
});
test('reference layout extracts paper, dark and accent and never paints prior article images',()=>{
  const w=12,h=8,step=w*3,buf=Buffer.alloc(54+step*h);
  buf.write('BM');buf.writeUInt32LE(54,10);buf.writeUInt32LE(40,14);buf.writeInt32LE(w,18);buf.writeInt32LE(h,22);
  buf.writeUInt16LE(1,26);buf.writeUInt16LE(24,28);
  for(let i=0;i<w*h;i++){const rgb=i%3===0?[242,235,222]:i%3===1?[28,29,31]:[255,159,58];for(let j=0;j<3;j++)buf[54+3*i+j]=rgb[2-j];}
  const c=context();assert.deepEqual({...c.templatePalette_(buf)},{paper:'#f2ebde',dark:'#1c1d1f',accent:'#ff9f3a'});
  assert.equal(c.templateIsReference_({width:1134,height:811},'auto'),true);
  assert.equal(c.templateIsReference_({width:1134,height:811},'background'),false);
  const shown=[];c.flashCrop_=(_s,b)=>shown.push(b);
  const noop=new Proxy({},{get:()=>()=>noop});c.flashRect_=()=>{};c.flashType_=()=>noop;
  for(const [i,layer] of [{palette:{dark:'#123456'}},{background:'owner-art'}].entries()){
    c.flashPage_({getBackground:()=>noop},{title:'관련 행사',body:'독립 기사 본문'},i+1,['current-story'],'출처 · @news',576,720,layer);
  }
  assert.deepEqual(shown,['current-story','owner-art','current-story']);
});
test('edition changes by private content revision and explicit mode; old verified jobs cannot start delivery',()=>{
  const crypto=require('node:crypto');
  const c=context({Utilities:{DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(alg,v)=>Array.from(crypto.createHash(alg).update(v).digest())}});
  const item={id:'A',revision:'one'},info={format:'auto',selection:[item,null]},job={pick:{id:'5',handle:'h'},draft:{slides:[]},photos:[]};
  const first=c.artworkEdition_(info,job);item.revision='two';assert.notEqual(c.artworkEdition_(info,job),first);
  item.revision='one';info.format='reference';assert.notEqual(c.artworkEdition_(info,job),first);
  let meta=0;c.graph_=()=>meta++;
  assert.throws(()=>c.deliver_({auto:true,igId:'1'},'test-placeholder',{}, {slot:Date.now(),design:'flash-report-2',artworkVerified:true},()=>{}),/다시 제작/);
  assert.equal(meta,0);
});

test('existing Meta receipt is final even if a legacy record lacks its sent flag',()=>{
  const c=context();c.cleanTransfers_=()=>{};c.graph_=()=>assert.fail('a confirmed receipt must not publish');
  const job={slot:Date.now(),mediaId:'123456'};
  assert.equal(c.deliver_({auto:true,igId:'7'},'test-placeholder',{},job,()=>{}),true);
  assert.equal(job.status,'게시 완료');
});

test('opening a newsroom validates the Google session before accessing Drive',()=>{
  let email='owner@example.com';
  const c=context({Session:{getEffectiveUser:()=>({getEmail:()=>email})}});
  c.locked_=()=> 'opened';
  assert.equal(c.openWorkspace(null),'opened');
  assert.equal(c.openWorkspace(email),'opened');
  assert.throws(()=>c.openWorkspace('previous@example.com'),/계정이 바뀌었습니다/);
  email='';
  assert.throws(()=>c.openWorkspace(null),/Google 계정을 확인/);
});

test('both entry points load the shared dashboard, with no second confirmation',async()=>{
  const html=fs.readFileSync(__dirname+'/../apps-script/Workspace.html','utf8').replace('__DESK_CHANNEL__','');
  const appended=[];
  const document={createElement:()=>({}),head:{append:e=>appended.push(e)},body:{append:e=>appended.push(e)}};
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{document,fetch:()=>Promise.reject(Error('offline'))});
  await new Promise(resolve=>setImmediate(resolve));
  const index=fs.readFileSync(__dirname+'/../docs/index.html','utf8');
  for(const asset of ['newsroom.css','desk.css','desk.js']){
    assert.ok(appended.some(e=>(e.href||e.src).split('?')[0].endsWith('/'+asset)));assert.ok(index.includes('./'+asset));
  }
  assert.doesNotMatch(html,/이 계정으로 뉴스룸 열기|기존 수집 타이머/);
});
test('Drive messages require our parent, origin and channel',()=>{
  const nonce='00000000-0000-4000-8000-000000000000';
  const html=fs.readFileSync(__dirname+'/../apps-script/Workspace.html','utf8').replace('__DESK_CHANNEL__',nonce);
  const replies=[],calls=[];let listener;
  const top={postMessage:(v,target)=>replies.push({v,target})};
  const server={withSuccessHandler(){return this},withFailureHandler(){return this},openWorkspace:email=>calls.push(email)};
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{URL,google:{script:{run:server}},window:{top,addEventListener:(_,handler)=>listener=handler}});
  const origin='https://lklljinsta-auto.github.io';
  const data={type:'desk-call',channel:nonce,seq:1,method:'open',email:null};
  for(const e of [{origin:'https://example.org',source:top,data},{origin,source:{},data},{origin,source:top,data:{...data,channel:'wrong'}}])listener(e);
  assert.equal(calls.length,0);listener({origin,source:top,data});assert.deepEqual(calls,[null]);assert.equal(replies[0].target,origin);
});
test('all dashboard mutations reject a different signed-in owner',()=>{
  const c=context({Session:{getEffectiveUser:()=>({getEmail:()=>'actual@example.com'})}});
  for(const action of ['accounts','configure','collect','card','templateSave']) assert.throws(()=>c.deskAction('someone@example.com',action,{}),/계정이 바뀌었습니다/);
});

test('photo preprocessing changes the source pixels through the whole frame',()=>{
  const c=context();vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/ArticlePhotos.gs','utf8'),c);
  const original=c.bitmap_(36,24);
  for(let i=54;i<original.bytes.length;i+=3){
    original.bytes[i]=200;original.bytes[i+1]=55;original.bytes[i+2]=120;
  }
  const result=c.inkPhoto_(original.bytes);
  assert.deepEqual([result.w,result.h],[36,24]);
  for(let i=54;i<result.bytes.length;i+=3){
    assert.notDeepEqual(Array.from(result.bytes.slice(i,i+3)),Array.from(original.bytes.slice(i,i+3)));
  }
  assert.equal(c.inkPhoto_([]),null);
});

test('article selection and private artwork proceed when no usable photo exists',()=>{
  const cache={get:()=>null,put:()=>{}},values={};
  const props={getProperty:k=>values[k],setProperty:(k,v)=>values[k]=v};
  const c=context({Date,CacheService:{getUserCache:()=>cache},LockService:{getUserLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
    DocumentApp:{openById:()=>({getBody:()=>({getText:()=>'제작 지침'})})}});
  vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/ArticlePhotos.gs','utf8'),c);
  const now=Date.now(),story={id:'42',handle:'news',text:'확인된 기사',url:'https://x.com/news/status/42'};
  let drafted=0,painted=0,saved;
  const draft={slides:[{title:'기사 제목',body:''},{title:'확인된 내용',body:'상세 기사'}],caption:'기사 요약'};
  const noop=()=>{};Object.assign(c,{
    P_:()=>props,cleanTransfers_:noop,root_:()=>({}),book_:()=>({getSheetByName:()=>null}),cfg_:()=>({primary:'gemini',auto:false}),npCollect_:noop,
    npSheets_:()=>({picks:{getRange:()=>({getDisplayValues:()=>[['시각','',story.id,story.handle,'100',story.text,story.url,String(now)]]})},runs:{}}),
    npTime_:()=> '2026-12-07 12:00:00',npSlotRow_:(_t,col)=>col===1?1:0,sub_:()=>({}),readJson_:(_a,_b,v)=>v,
    writeJson_:(_a,_b,v)=>saved=v,secrets_:()=>({gemini:'placeholder'}),instructions_:()=>'',evidence_:()=>({facts:'검증된 사실',photos:[]}),
    usablePhotos_:()=>[],aiDraft_:()=>{drafted++;return draft;},templateInfo_:()=>({}),artworkEdition_:()=>'edition',
    artwork_:(_a,job)=>{assert.equal(job.pick.id,story.id);assert.equal(job.photos.length,0);painted++;}
  });
  c.runNewsPick();
  assert.equal(drafted,1);assert.equal(painted,1);assert.equal(saved.status,'카드 준비 완료');assert.ok(saved.artworkVerified);
});

test('both pages identify an original editorial illustration and a reprocessed source photo',()=>{
  const c=context(),text=[],images=[];
  const style=new Proxy({},{get:()=>()=>style});
  c.flashType_=(_page,s)=>{text.push(s);return style;};c.flashRect_=()=>{};c.flashCrop_=(_p,b)=>images.push(b);
  for(const [sources,legend] of [[[],'기사 이해를 돕는 일러스트'],[['ink'],'사진 재가공']]){
    for(const page of [1,2]){
      text.length=images.length=0;
      c.flashPage_({getBackground:()=>style},{title:'기사 제목',body:'상세 기사'},page,sources,'출처 · @news',576,720,null,{blob:'drawn',text:[]});
      assert.ok(text.includes(legend));assert.deepEqual(images,[sources[0]||'drawn']);
    }
  }
});

test('unrelated verified articles draw visibly distinct full-size illustrations',()=>{
  const c=context();
  for(const name of ['ArticlePhotos','StoryScene'])vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/'+name+'.gs','utf8'),c);
  const render=(id,title)=>{
    const scene=c.storyScene_({id,text:title},[{title,body:''}]);
    const bmp=c.editorialSceneBitmap_(scene);assert.deepEqual([bmp.w,bmp.h],[1440,960]);
    const palette=new Set();
    for(let y=10;y<bmp.h;y+=10)for(let x=10;x<bmp.w;x+=10){
      const at=54+y*bmp.stride+x*3;
      palette.add(Array.from(bmp.bytes.slice(at,at+3)).join(','));
    }
    assert.ok(palette.size>=4);return require('node:crypto').createHash('sha256').update(bmp.bytes).digest('hex');
  };
  assert.notEqual(render('1','반도체 칩셋 개발'),render('2','대법원 판결 선고'));
});

test('each page can select a verified editorial subject and invalid subject values fall back',()=>{
  const c=context();vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/StoryScene.gs','utf8'),c);
  const item={id:'0',text:'교육과 태양광 산업'},cover={title:'학교 소식',body:'',visualTopic:'education'},body={title:'재생에너지',body:'태양광',visualTopic:'energy'};
  assert.equal(c.storyScene_(item,[cover,body]).kind,'education');
  assert.equal(c.storyScene_(item,[body,cover]).kind,'energy');
  assert.equal(c.storyScene_(item,[{...body,visualTopic:'arbitrary-url-input'}]).kind,'energy');
});

test('a renamed publishing account is saved in its Drive; another ID cannot overwrite it',()=>{
  const config={igId:'123',username:'old',auto:true,login:'unified'},saved=[];
  const c=context({CacheService:{getUserCache:()=>({get:()=>null,put:()=>{}})}});
  c.writeJson_=(folder,name,value)=>saved.push([folder,name,value.username]);
  c.graph_=()=>({id:'999',username:'other'});
  c.syncInstagramUsername_('folder',config,'fixture');
  assert.equal(saved.length,0);
  c.graph_=()=>({id:'123',username:'new.name'});
  c.syncInstagramUsername_('folder',config,'fixture');
  assert.deepEqual(saved,[['folder','운영 설정.json','new.name']]);
  assert.equal(config.auto,true);
});

test('workspace seed is scoped to the authenticated owner, never executable HTML',()=>{
  const c=context({Session:{getEffectiveUser:()=>({getEmail:()=>'u@example.com'})}});
  
  c.CacheService={getUserCache:()=>({get:()=>JSON.stringify({email:'other@example.com',n:1,rev:'x'}),getAll:()=>assert.fail('wrong account')})};
  assert.equal(c.deskSeed_('u@example.com'),null);
  c.deskSeed_=()=>({email:'u@example.com',headline:'</script><img src=x>'});
  const html=c.workspaceHtml_('<head></head><div id="root"></div>',false);
  assert.ok(html.includes('newsroom-entry'));assert.ok(!html.includes('</script><img'));
  assert.equal(c.workspaceHtml_('bridge',true),'bridge');
});
test('card journal is scoped by both slot and ID and preserves confirmed publication',()=>{
  const c=context();
  c.deskRows_=()=>[[0,'invalid'],[0,'{"slot":900000,"id":"11","status":"이미지 제작 대기"}'],[0,'{"slot":900000,"id":"22","status":"published"}'],[0,'{"slot":900000,"id":"22","status":"waiting"}']];
  assert.deepEqual({...c.deskJournal_({getSheetByName:()=>({})},100)},{'900000/11':'이미지 제작 대기','900000/22':'published'});
});

test('custom AI registration binds its key to its endpoint and removes only the requested entry',()=>{
  const c=context();vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/CustomAi.gs','utf8'),c);
  const cfg={primary:'groq',models:{groq:'model'}},keys={groq:'test-original',instagram:'test-instagram'};
  const input={action:'aiAdd',label:'새 서비스',model:'news/test',endpoint:'https://ai.vendor.dev/v1',key:'fixture-other',free:true,activate:true};
  c.Utilities={getUuid:()=>'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'};c.verifyCustomHost_=()=>{};
  c.http_=(url,opts)=>{assert.equal(url,input.endpoint+'/models');assert.equal(opts.headers.Authorization,'Bearer '+input.key);return {data:[{id:input.model}]};};
  c.customSetup_(input,cfg,keys);const custom=cfg.primary;
  assert.equal(cfg.customAi[custom].label,input.label);assert.equal(keys[custom],input.key);
  assert.throws(()=>c.customSetup_({...input,free:false},cfg,keys),/무료|결제/);
  assert.throws(()=>c.customSetup_({action:'aiDelete',provider:'instagram'},cfg,keys),/등록/);
  c.customSetup_({action:'aiDelete',provider:custom},cfg,keys);assert.equal(cfg.primary,'groq');assert.deepEqual(keys,{groq:'test-original',instagram:'test-instagram'});
});
test('composer routes edits to the connected newsroom without reading its cards or spreadsheet',()=>{
  const cache=new Map(), calls=[];
  const c=context({CacheService:{getUserCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})}});
  vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/Composer.gs','utf8'),c);
  c.root_=()=>({getId:()=>'owner-folder'});c.sub_=()=>({});c.legacy_=()=>true;
  c.PropertiesService={getUserProperties:()=>({getProperty:()=>null})};
  c.readJson_=(_,n)=>n==='뉴스룸 설정.json'?{ai:{namespace:'legacy'}}:{};
  c.ScriptApp={getIdentityToken:()=>'test-fixture'};
  c.customId_=id=>id.startsWith('custom-');c.clearDeskSeed_=()=>{};c.Utilities={getUuid:()=>'v2'};
  c.UrlFetchApp={fetch:(url,options)=>{
    assert.equal(new URL(url).pathname,'/api/drive-ai');const body=JSON.parse(options.payload);calls.push(body);
    assert.equal(options.followRedirects,false);
    return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({provider:'custom-1',revision:'r2',registered:[{provider:'custom-1',label:'새 서비스',model:'my-model'}]})};
  }};
  const view=c.composer_('owner',null);
  assert.equal(view.custom['custom-1'].label,'새 서비스');assert.equal(calls.length,1);
  c.composer_('owner',null);assert.equal(calls.length,1);
  c.composer_('owner',{action:'delete',target:'custom-1',revision:'r2',folder:'different',namespace:'bogus'});
  assert.deepEqual(calls.at(-1),{folder:'owner-folder',namespace:'legacy',action:'delete',revision:'r2',target:'custom-1'});
});

test('collection interval edits preserve the current slot and use the new minute grid',()=>{
  let now=19*60000,rows=null;
  const sheet={getRange:()=>({getValues:()=>[rows[1]],setValues:value=>{rows=value;}})};
  const book={getSheetByName:()=>rows?sheet:null,insertSheet:()=>sheet};
  const c=context({Date:{now:()=>now},SpreadsheetApp:{flush(){}}});
  const at=minutes=>c.newsroomCycle_(book,minutes*60000);
  assert.equal(at(19).slot,15*60000);
  assert.throws(()=>c.saveNewsroomInterval_(book,0));
  assert.throws(()=>c.saveNewsroomInterval_(book,1.5));
  const result=c.saveNewsroomInterval_(book,7);
  assert.equal(result.next,22*60000);
  assert.equal(at(21).slot,15*60000);
  assert.equal(at(22).slot,22*60000);
  assert.equal(at(30).slot,29*60000);
  now=30*60000;
  c.saveNewsroomInterval_(book,1);
  assert.equal(at(30).slot,29*60000);
  assert.equal(at(31).slot,31*60000);
});
test('copied credit is removed while article facts and the YouTube URL reach the model',()=>{
  const c=context();
  const raw='기사 본문입니다.\nKBS 뉴스 · @kbsnews\nhttps://youtu.be/abc';
  assert.equal(c.newsroomCopyInput_(raw,'kbsnews'),'기사 본문입니다.\nhttps://youtu.be/abc');
  assert.equal(c.newsroomCopyBody_(raw+'\n출처 · @kbsnews','kbsnews'),'기사 본문입니다.');
});
test('an invalid response or service failure advances within the same draft request',()=>{
  const c=context(),calls=[];
  vm.runInContext(fs.readFileSync(__dirname+'/../apps-script/StoryScene.gs','utf8'),c);
  c.http_=(url)=>{
    calls.push(url);
    if(calls.length===1)return {candidates:[{content:{parts:[{text:'{"skip":true}'}]}}]};
    if(calls.length===3)throw Error('service unavailable');
    if(calls.length===2)return {candidates:[{content:{parts:[{text:'invalid json'}]}}]};
    return {choices:[{message:{content:JSON.stringify({slides:[{},{}],caption:'기사 본문\nKBS 뉴스 · @kbsnews'})}}]};
  };
  c.validFlashCopy_=()=>true;
  const d=c.aiDraft_({primary:'gemini'},{gemini:'test',groq:'test'},'기사','지침','kbsnews',[]);
  assert.equal(calls.length,4);
  assert.equal(d.caption,'기사 본문\n\n출처 · @kbsnews');
  assert.equal(c.newsroomAiIllustration_({primary:'gemini'},{gemini:'test'},'사물',false),null);
  assert.equal(calls.length,4);
});
