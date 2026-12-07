// Only the authenticated viewer's display data is cached. Drive remains authoritative.
const DESK_SEED_='desk-entry-v3';
function deskSeed_(email){
  if(!email)return null;
  try{
    const cache=CacheService.getUserCache(),head=JSON.parse(cache.get(DESK_SEED_)||'null');
    if(!head||head.email!==email||!Number.isInteger(head.n)||head.n<1||head.n>16)return null;
    const keys=Array.from({length:head.n},(_,i)=>head.rev+':'+i),parts=cache.getAll(keys);
    if(keys.some(k=>!parts[k]))return null;
    const bytes=Utilities.base64Decode(keys.map(k=>parts[k]).join(''));
    const data=JSON.parse(Utilities.ungzip(Utilities.newBlob(bytes,'application/x-gzip')).getDataAsString('UTF-8'));
    return data.email===email?data:null;
  }catch(e){return null;}
}
function rememberDesk_(data,generation){
  try{
    const cache=CacheService.getUserCache(),rev=Utilities.getUuid();
    const bytes=Utilities.gzip(Utilities.newBlob(JSON.stringify(data),'application/json')).getBytes();
    const chunks=Utilities.base64Encode(bytes).match(/.{1,80000}/g);
    if(!chunks||chunks.length>16)return;
    const parts={};chunks.forEach((s,i)=>parts[rev+':'+i]=s);
    cache.putAll(parts,21600);
    if(cache.get(DESK_SEED_+':generation')===generation)cache.put(DESK_SEED_,JSON.stringify({email:data.email,n:chunks.length,rev}),21540);
  }catch(e){/* A cache miss only affects the next open. */}
}
function workspaceHtml_(html,bridge){
  if(bridge)return html;
  const email=Session.getEffectiveUser().getEmail(),seed=deskSeed_(email);
  const escaped=email.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  html=html.replace('<div id="root"',()=>'<div id="root" data-google-owner="'+escaped+'"');
  if(!seed)return html;
  const json=JSON.stringify(seed).replace(/</g,'\\u003c');
  return html.replace('</head>',()=>'<script id="newsroom-entry" type="application/json">'+json+'</script></head>');
}
function deskJournal_(book,limit){
  const log=book.getSheetByName('게시 기록'),byId={};
  if(!log)return byId;
  deskRows_(log,2,limit).forEach(row=>{
    let v;try{v=JSON.parse(String(row[1]));}catch(e){return;}
    if(!/^\d{1,22}$/.test(v?.id)||!Number.isSafeInteger(v.slot)||typeof v.status!=='string')return;
    const key=v.slot+'/'+v.id;
    if(byId[key]==='published')return;
    byId[key]=v.status.slice(0,240);
  });
  return byId;
}
function startupResources_(folder){
  const entries=Object.create(null),fields='nextPageToken,files(id,name,mimeType,webViewLink,ownedByMe,permissions(type,role))';
  let pageToken;
  do{
    const result=Drive.Files.list({q:"'"+folder+"' in parents and trashed = false",fields,pageSize:100,...(pageToken?{pageToken}:{})});
    for(const f of result.files||[]){
      if(!entries[f.name])entries[f.name]=[];
      entries[f.name].push(f);
    }
    pageToken=result.nextPageToken;
  }while(pageToken);
  return (names,mime)=>{
    for(const name of names){
      const found=entries[name]||[];
      if(!found.length)continue;
      const f=found[0];
      if(found.length!==1||f.mimeType!==mime||!f.ownedByMe||!f.permissions?.length||f.permissions.some(p=>p.type!=='user'||p.role!=='owner'))throw Error('내 Drive의 '+name+' 소유권·공유 설정을 확인하세요.');
      return f;
    }
    return null;
  };
}
function existingDesk_(email){
  const root=root_(),find=startupResources_(root.getId()),folderType=MimeType.FOLDER;
  const settings=find(['설정'],folderType),cards=find(['카드뉴스'],folderType),prompts=find(['프롬프트'],folderType);
  const sheet=find(['인스타 자동 뉴스룸 수집 기록','인스타 뉴스룸 · 선정 기록'],MimeType.GOOGLE_SHEETS);
  if(!sheet||!settings||!cards||!prompts)return null;
  const prompt=startupResources_(prompts.id)(PROMPT_NAMES_,MimeType.GOOGLE_DOCS);
  if(!prompt)return null;
  const book=SpreadsheetApp.openById(sheet.id),tabs=['수집 회차','선정 기록','수집 계정'].map(n=>book.getSheetByName(n));
  if(tabs.some(v=>!v))return null;
  const legacy=legacy_(root)&&!P_().getProperty('nativeCutover');
  if(!legacy&&!npTimers_().length)return null;
  const sf=DriveApp.getFolderById(settings.id),c=readJson_(sf,'운영 설정.json',{primary:'openrouter',models:{},auto:false});
  const archive=legacy?readJson_(sf,'뉴스룸 설정.json',null):null;
  const archived=archive?{instagram:archive.instagram?.username||'',auto:!!archive.instagram?.autoPublish,
    services:archive.ai?.registered||[],provider:archive.ai?.provider||'',model:archive.ai?.model||'',registered:(archive.ai?.registered||[]).map(a=>typeof a==='string'?a:a.provider).filter(Boolean)}:null;
  let templates=null,templateError='';
  try{
    const ts=c.templates||{};
    const folder=ts.folder?templateFolder_(root,ts.folder):DriveApp.getFolderById(prompts.id);
    const files=templateFiles_(folder);
    templates={folder:folder.getId(),url:folder.getUrl(),files,selection:templateSelection_(files,ts),format:ts.format||'auto'};
  }catch(e){templateError=String(e.message||'템플릿 폴더를 확인하세요.');}
  const tabUrls=tabs.map(t=>book.getUrl()+'#gid='+t.getSheetId());
  return {email,root:root.getUrl(),settingsFolder:settings.webViewLink,cards:cards.webViewLink,promptFolder:prompts.webViewLink,prompt:prompt.webViewLink,
    runs:tabUrls[0],picks:tabUrls[1],accounts:tabUrls[2],legacy,archived,primary:c.primary,models:c.models||{},registered:Object.keys(secrets_(sf)).filter(k=>Object.prototype.hasOwnProperty.call(AI_,k)||(customId_(k)&&!!c.customAi?.[k])),
    customAi:c.customAi||{},choices:{...AI_,...Object.fromEntries(Object.entries(c.customAi||{}).map(([k,v])=>[k,[v.model]]))},menu:MENU_,instagram:c.username||'',auto:!!c.auto,templates,templateSettings:c.templates||{},templateError,
    snapshot:deskSnapshot_(book,root,legacy),journal:deskJournal_(book,900)};
}
function loadDeskStartup_(email,force){
  const saved=force?null:deskSeed_(email);
  if(saved&&Date.now()-saved.loadedAt<45000)return saved;
  const generation=CacheService.getUserCache().get(DESK_SEED_+':generation');
  const data=existingDesk_(email)||openWorkspace(email,'full');
  data.loadedAt=Date.now();rememberDesk_(data,generation);return data;
}
function clearDeskSeed_(){
  const cache=CacheService.getUserCache();
  cache.put(DESK_SEED_+':generation',Utilities.getUuid(),21600);
  cache.remove(DESK_SEED_);
}
function cachedDeskPreview_(p){
  const key='desk-preview-v1:'+p.slot+'/'+p.id+'/'+(p.page||0);
  const cache=CacheService.getUserCache();
  try{const saved=cache.get(key);if(saved)return JSON.parse(saved);}catch(e){}
  const result=deskPreview_(p);
  const text=JSON.stringify(result);
  try{if(text.length<75000&&(typeof result==='string'||result.permalink||result.count))cache.put(key,text,90);}catch(e){}
  return result;
}
// Reuse the existing user's timer after its own work and after releasing its lock.
function warmDeskAfterCycle_(started){
  try{
    if(Date.now()-started>240000)return;
    const cache=CacheService.getUserCache(),quarter=String(Math.floor(Date.now()/900000));
    if(cache.get('desk-warmed-quarter')===quarter)return;
    cache.put('desk-warmed-quarter',quarter,900);
    const email=Session.getEffectiveUser().getEmail();
    if(!email)return;
    const generation=cache.get(DESK_SEED_+':generation');
    const data=existingDesk_(email);
    if(!data)return;
    data.loadedAt=Date.now();rememberDesk_(data,generation);
  }catch(e){/* A preview refresh must not affect the collector's outcome. */}
}
function deskPreview_(params){
  const id=String(params.id||''),slot=params.slot,page=params.page;
  if(!/^\d{1,22}$/.test(id)||!Number.isSafeInteger(slot)||slot<1||slot%900000!==0||page!=null&&![1,2,3].includes(page))throw Error('회차와 카드 번호를 확인하세요.');
  const root=root_(),stamp=npTime_(slot).slice(0,16).replace(' ','_').replace(':','');
  const folderQuery=names=>{
    const result=Drive.Files.list({q:"trashed = false and mimeType = 'application/vnd.google-apps.folder' and ("+names.map(n=>"name = '"+n+"'").join(' or ')+")",fields:'nextPageToken,files(id,name,parents)',pageSize:100});
    return result.nextPageToken?null:result.files||[];
  };
  const matches=folderQuery([stamp+'_'+id,stamp]);
  const pending={status:'선정 완료',slides:[],count:0,note:''};
  if(matches&&!matches.length)return pending;
  const cards=unique_(root.getFoldersByName('카드뉴스'),'카드뉴스');
  if(!cards)return pending;
  private_(cards.getId(),root.getId());
  const month=unique_(cards.getFoldersByName(stamp.slice(0,7)),'월 폴더');
  if(!month)return pending;
  private_(month.getId(),cards.getId());
  const within=matches?.filter(f=>f.parents?.includes(month.getId()));
  const matchName=stamp+'_'+id;
  let folder;
  if(within){
    const exact=within.filter(f=>f.name===matchName);
    const found=exact.length?exact:within.filter(f=>f.name===stamp);
    if(found.length>1)throw Error('같은 회차 폴더가 여러 개입니다.');
    if(found.length)folder=DriveApp.getFolderById(found[0].id);
  }else folder=unique_(month.getFoldersByName(matchName),matchName)||unique_(month.getFoldersByName(stamp),stamp);
  if(!folder)return pending;
  private_(folder.getId(),month.getId());
  const record=readJson_(folder,RECORD_,null);
  if(!record||Number(record.slot)!==slot||String(record.pick?.id)!==id)return pending;
  const job=record.job||record,slides=job.slides||job.draft?.slides||[],images=job.images||[];
  const files=[];
  for(let n=0;n<3;n++){
    const f=images[n]?.id?DriveApp.getFileById(private_(images[n].id,folder.getId())):file_(folder,'카드-'+(n+1)+'.jpg');
    if(!f)break;
    if(f.getMimeType()!=='image/jpeg')throw Error('저장된 카드 파일 형식을 확인하세요.');
    files.push(f);
  }
  function image(n){
    const f=files[n-1];if(!f)throw Error('Drive에서 해당 장을 확인할 수 없습니다.');
    const b=f.getThumbnail()||f.getBlob(),mime=b.getContentType();
    if(!['image/jpeg','image/png'].includes(mime))throw Error('미리보기 형식을 확인하세요.');
    return 'data:'+mime+';base64,'+Utilities.base64Encode(b.getBytes());
  }
  if(page!=null)return image(page);
  return {status:String(job.status||'선정 완료'),count:files.length,preview:files.length?image(1):'',
    folder:folder.getUrl(),caption:job.caption||job.draft?.caption||'',slides:slides.map(s=>({title:String(s.title||''),body:String(s.body||'')})),
    permalink:/^https:\/\/(www\.)?instagram\.com\//i.test(job.permalink||'')?job.permalink:null,note:job.error||''};
}
