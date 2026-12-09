const ROOT_NAME_='인스타 자동 뉴스룸';
const MENU_=['수집 현황','선정 기록','수집 계정','카드뉴스','계정 설정'];
const RUNTIME_FILE_='실행 상태.json';
let driveState_;
function P_(){
  if(driveState_)return driveState_;
  const folder=sub_(root_(),'설정'), flags=readJson_(folder,RUNTIME_FILE_,{});
  const legacy=PropertiesService.getUserProperties();
  for(const name of ['NP_TIMER_ID','nativeCutover','nativeDone','nativeTransfers']){
    const old=legacy.getProperty(name);
    if(old!==null){if(!(name in flags)){flags[name]=old;writeJson_(folder,RUNTIME_FILE_,flags);}legacy.deleteProperty(name);}
  }
  driveState_={
    getProperty:name=>flags[name]??null,
    setProperty(name,v){flags[name]=String(v);writeJson_(folder,RUNTIME_FILE_,flags);},
    deleteProperty(name){delete flags[name];writeJson_(folder,RUNTIME_FILE_,flags);}
  };
  return driveState_;
}
function unique_(items,name){
  if(!items.hasNext())return null;
  const value=items.next();
  if(items.hasNext())throw Error(name+' 이름이 중복됩니다. 내 Drive 폴더를 확인하세요.');
  return value;
}
function private_(id,parent){
  const m=Drive.Files.get(id,{fields:'id,parents,trashed,ownedByMe,permissions(type,role),mimeType'});
  if(m.trashed || !m.ownedByMe || !m.permissions?.length || m.permissions.some(p=>p.type!=='user'||p.role!=='owner') || (parent && !m.parents?.includes(parent)))throw Error('뉴스룸 파일의 개인 소유 및 공유 제한 설정을 확인하세요.');
  return id;
}
function root_(){
  const home=DriveApp.getRootFolder();
  const legacy=PropertiesService.getUserProperties(),cache=CacheService.getUserCache();
  const old=legacy.getProperty('nativeRoot'),id=old||cache.get('newsroom-root');
  const folder=id?DriveApp.getFolderById(id):unique_(home.getFoldersByName(ROOT_NAME_),ROOT_NAME_)||home.createFolder(ROOT_NAME_);
  private_(folder.getId(),home.getId());cache.put('newsroom-root',folder.getId(),3600);
  if(old)legacy.deleteProperty('nativeRoot');
  return folder;
}
function sub_(parent,name){
  const f=unique_(parent.getFoldersByName(name),name)||parent.createFolder(name);private_(f.getId(),parent.getId());return f;
}
function file_(folder,name){
  const f=unique_(folder.getFilesByName(name),name);if(f)private_(f.getId(),folder.getId());return f;
}
function native_(folder,names,type){
  for(const name of names){const f=file_(folder,name);if(f){if(f.getMimeType()!==type)throw Error(name+' 파일 형식을 확인하세요.');return f.getId();}}
  return Drive.Files.create({name:names[0],mimeType:type,parents:[folder.getId()]},null,{fields:'id'}).id;
}
function book_(){const folder=root_();return SpreadsheetApp.openById(native_(folder,['인스타 자동 뉴스룸 수집 기록','인스타 뉴스룸 · 선정 기록'],MimeType.GOOGLE_SHEETS));}
const PROMPT_NAMES_=['제작 지침','인스타 뉴스룸 카드뉴스 제작 프롬프트'];
const REFERENCE_NAMES_=['인스타 뉴스룸 카드뉴스 제작 배경 1.png','인스타 뉴스룸 카드뉴스 제작 배경 2.png','FLASH REPORT 표지·본문 양식.png'];
function promptFolder_(root){
  const folder=sub_(root,'프롬프트');
  for(const name of PROMPT_NAMES_.concat(REFERENCE_NAMES_)){
    const old=file_(root,name);
    if(old){
      if(file_(folder,name))throw Error('프롬프트 폴더와 뉴스룸에 같은 이름의 파일이 있습니다. '+name);
      old.moveTo(folder);
    }
  }
  return folder;
}
const IMAGE_GUIDE_='기사 사진을 사용하면 사진 자체의 명암과 색조를 인쇄풍으로 재가공해 두 장 모두에 사진 재가공 표시를 한다. 원본 그대로 사용하거나 단순 자르기, 크기 변경, 문구 덧붙이기로 재가공을 대신할 수 없다. 사진이 없거나 재가공에 실패하면 확인된 내용에 맞는 설명 이미지를 직접 제작하고 ‘기사 이해를 돕는 일러스트’로 표시한다. 사진 유무로 후보를 바꾸지 않는다. 확인된 사실만으로 독립 기사를 쓸 수 없을 때 다음 후보를 검토한다.';
function instructions_(root){
  const folder=promptFolder_(root);
  const doc=DocumentApp.openById(native_(folder,PROMPT_NAMES_,MimeType.GOOGLE_DOCS));
  const body=doc.getBody();
  if(!body.getText().trim())body.setText('한국어 기사체로 FLASH REPORT 두 장을 제작한다. 표지는 원문에 관련된 사진과 큰 제목만 쓴다. 둘째 장에는 소제목과 2~3개 문단의 독립 기사를 쓴다. 검증 가능한 시점, 주체, 사실, 결과만 다룬다. 캡션에는 원문에 링크된 공식 유튜브 주소를 넣고 출처 매체명 (@계정)으로 끝낸다.');
  if(body.getText().includes('관련 사진이나 사실이 부족하면 다음 후보를 검토한다.'))body.replaceText('관련 사진이나 사실이 부족하면 다음 후보를 검토한다[.]','확인된 사실만으로 독립 기사를 쓸 수 없으면 다음 후보를 검토한다.');
  if(!body.getText().includes(IMAGE_GUIDE_))body.appendParagraph(IMAGE_GUIDE_);
  const id=doc.getId();doc.saveAndClose();return id;
}
function readJson_(folder,name,defaultValue){const f=file_(folder,name);return f?JSON.parse(f.getBlob().getDataAsString('UTF-8')):defaultValue;}
function writeJson_(folder,name,value){const f=file_(folder,name),text=JSON.stringify(value,null,2);if(f)f.setContent(text);else folder.createFile(name,text,MimeType.PLAIN_TEXT);}
function locked_(fn){const lock=LockService.getUserLock();lock.waitLock(20000);try{return fn();}finally{lock.releaseLock();}}
function cfg_(folder){return readJson_(sub_(folder,'설정'),'운영 설정.json',{primary:'openrouter',models:{},auto:false});}
function deploymentKey_(){
  const service=PropertiesService.getScriptProperties();
  let key=service.getProperty('vaultWrappingKey');
  if(key)return key;
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{
    key=service.getProperty('vaultWrappingKey');
    if(!key){key=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');service.setProperty('vaultWrappingKey',key);}
    return key;
  }finally{lock.releaseLock();}
}
function cryptKey_(settings){
  // A private folder ID is stable across email changes. private_ checks owner and permissions before every access.
  const raw=Utilities.computeHmacSha256Signature('newsroom-v2/'+settings.getId(),deploymentKey_());
  return sjcl.codec.hex.toBits(raw.map(n=>(n&255).toString(16).padStart(2,'0')).join(''));
}
function secrets_(settings){
  const v=readJson_(settings,'개인 연결 정보.json',null);
  if(!v)return {};
  const old=PropertiesService.getUserProperties(),oldKey=v.version===2?null:old.getProperty('nativeVaultKey');
  if(v.version!==2&&!oldKey)throw Error('기존 연결 정보 복호화 키를 확인하세요.');
  const key=oldKey?sjcl.codec.hex.toBits(oldKey):cryptKey_(settings);
  const bits=sjcl.mode.ccm.decrypt(new sjcl.cipher.aes(key),sjcl.codec.base64.toBits(v.data),sjcl.codec.hex.toBits(v.iv),[],128);
  const result=JSON.parse(sjcl.codec.utf8String.fromBits(bits));
  if(oldKey){saveSecrets_(settings,result);secrets_(settings);old.deleteProperty('nativeVaultKey');}
  return result;
}
function saveSecrets_(settings,secrets){
  const iv=Utilities.getUuid().replace(/-/g,'').slice(0,24);
  const data=sjcl.mode.ccm.encrypt(new sjcl.cipher.aes(cryptKey_(settings)),sjcl.codec.utf8String.toBits(JSON.stringify(secrets)),sjcl.codec.hex.toBits(iv),[],128);
  writeJson_(settings,'개인 연결 정보.json',{version:2,iv,data:sjcl.codec.base64.fromBits(data)});
}
function legacy_(folder){return folder.getFilesByName('인스타 뉴스룸 · 개인 예약 작업 연결').hasNext();}
function installDriveLink_(book){
  const url=DESK_HOME_;
  const tab=book.getSheetByName('내 드라이브')||book.insertSheet('내 드라이브');
  const last=tab.getLastRow(),hit=last?tab.getRange(1,1,last,1).createTextFinder('뉴스룸 바로가기').matchEntireCell(true).findNext():null;
  const row=hit?hit.getRow():last+1;
  const cell=tab.getRange(row,2),formula='=HYPERLINK("'+url+'","뉴스룸 열기")';
  if(!hit)tab.getRange(row,1).setValue('뉴스룸 바로가기');
  if(cell.getFormula()!==formula)cell.setFormula(formula);
}
function setup_(){
  const folder=root_();sub_(folder,'카드뉴스');sub_(folder,'설정');npSheets_();instructions_(folder);installDriveLink_(book_());
  if(legacy_(folder) && !P_().getProperty('nativeCutover'))return;
  let t=npTimers_()[0];if(!t)t=ScriptApp.newTrigger('runNewsPick').timeBased().everyMinutes(1).create();
  P_().setProperty('NP_TIMER_ID',t.getUniqueId());
}
const DESK_HOME_='https://lklljinsta-auto.github.io/insta-newsroom/';
function collectionSettingsPage_(){
  const book=book_(), folder=root_(), state=newsroomCycle_(book,Date.now());
  const template=HtmlService.createTemplateFromFile('CollectionSettings');
  template.interval=state.interval;
  template.email=Session.getEffectiveUser().getEmail();
  template.nativeAi=!legacy_(folder)||P_().getProperty('nativeCutover');
  template.metered=template.nativeAi&&cfg_(folder).allowMeteredGeminiImages===true;
  return template.evaluate().setTitle('뉴스룸 수집 주기').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function doGet(e){
  if(e?.parameter?.settings==='collection')return collectionSettingsPage_();
  const nonce=String(e?.parameter?.bridge||'');
  const bridge=/^[a-f0-9-]{36}$/.test(nonce);
  const html=HtmlService.createHtmlOutputFromFile('Workspace').getContent()
    .replace('__DESK_CHANNEL__',bridge?nonce:'');
  const out=HtmlService.createHtmlOutput(workspaceHtml_(html,bridge)).setTitle(ROOT_NAME_).addMetaTag('viewport','width=device-width, initial-scale=1');
  return bridge?out.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL):out;
}
function openWorkspace(expectedEmail,view){
  const email=Session.getEffectiveUser().getEmail();
  if(!email)throw Error('Google 계정을 확인할 수 없습니다. 다른 Google 계정으로 로그인하세요.');
  if(expectedEmail!=null && expectedEmail!==email)throw Error('Google 계정이 바뀌었습니다. 관리 페이지를 다시 여세요.');
  if(view==='composer')return composer_(email,null);
  if(view==='startup'||view==='refresh')return loadDeskStartup_(email,view==='refresh');
  if(view==='instagram'){
    return locked_(()=>{
      const root=root_(),settings=sub_(root,'설정'),c=cfg_(root);
      syncInstagramUsername_(settings,c,secrets_(settings).instagram);
      const legacy=legacy_(root)&&!P_().getProperty('nativeCutover');
      const archive=legacy?readJson_(settings,'뉴스룸 설정.json',null):null;
      return {email,legacy,instagram:c.username||'',archived:{instagram:archive?.instagram?.username||''}};
    });
  }
  return locked_(()=>{
    setup_();const f=root_(),b=book_(),c=cfg_(f),p=secrets_(sub_(f,'설정'));
    const tabs=npSheets_();
    const tab=s=>b.getUrl()+'#gid='+s.getSheetId();
    let templates,templateError='';
    try{maintainLegacyTemplateCache_(f,b,c);}catch(e){templateError='기존 타이머의 템플릿 동기화 대기 중입니다.';}
    try{templates=templateInfo_(f,c.templates);}catch(e){templateError=String(e.message||'저장된 템플릿 폴더를 확인하세요.');}
    const legacy=legacy_(f)&&!P_().getProperty('nativeCutover');
    const archive=legacy?readJson_(sub_(f,'설정'),'뉴스룸 설정.json',null):null;
    const prior=archive?{instagram:archive.instagram?.username||'',auto:!!archive.instagram?.autoPublish,
      services:archive.ai?.registered||[],provider:archive.ai?.provider||'',model:archive.ai?.model||'',registered:(archive.ai?.registered||[]).map(a=>typeof a==='string'?a:a.provider).filter(Boolean)}:null;
    return {settingsFolder:sub_(f,'설정').getUrl(),snapshot:deskSnapshot_(b,f,legacy),archived:prior,templates:templates||null,templateError:templateError||'',templateSettings:c.templates||{},legacy,customAi:c.customAi||{},choices:{...AI_,...Object.fromEntries(Object.entries(c.customAi||{}).map(([k,v])=>[k,[v.model]]))},menu:MENU_,root:f.getUrl(),email,runs:tab(tabs.runs),picks:tab(tabs.picks),accounts:tab(tabs.accounts),cards:sub_(f,'카드뉴스').getUrl(),promptFolder:promptFolder_(f).getUrl(),prompt:DocumentApp.openById(instructions_(f)).getUrl(),primary:c.primary,models:c.models||{},registered:Object.keys(p).filter(k=>Object.prototype.hasOwnProperty.call(AI_,k)||(customId_(k)&&!!c.customAi?.[k])),instagram:c.username||'',auto:!!c.auto};
  });
}
