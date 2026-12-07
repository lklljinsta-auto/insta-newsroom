const ROOT_NAME_='인스타 자동 뉴스룸';
const MENU_=['수집 현황','선정 기록','수집 계정','카드뉴스','계정 설정'];
const P_=()=>PropertiesService.getUserProperties();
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
  const id=P_().getProperty('nativeRoot');
  const folder=id?DriveApp.getFolderById(id):unique_(home.getFoldersByName(ROOT_NAME_),ROOT_NAME_)||home.createFolder(ROOT_NAME_);
  private_(folder.getId(),home.getId());P_().setProperty('nativeRoot',folder.getId());return folder;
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
function instructions_(folder){
  const doc=DocumentApp.openById(native_(folder,['제작 지침','인스타 뉴스룸 카드뉴스 제작 프롬프트'],MimeType.GOOGLE_DOCS));
  if(!doc.getBody().getText().trim())doc.getBody().setText('제목과 본문, 캡션은 한국어로 쓴다. 첫 장은 요약, 둘째 장은 확인된 사실로 구성한 독립 기사다. 근거가 부족하면 기사화하지 않는다. 원문 유튜브 링크를 캡션에 넣고 출처 매체명 (@계정)으로 끝낸다.');doc.saveAndClose();return doc.getId();
}
function readJson_(folder,name,defaultValue){const f=file_(folder,name);return f?JSON.parse(f.getBlob().getDataAsString('UTF-8')):defaultValue;}
function writeJson_(folder,name,value){const f=file_(folder,name),text=JSON.stringify(value,null,2);if(f)f.setContent(text);else folder.createFile(name,text,MimeType.PLAIN_TEXT);}
function locked_(fn){const lock=LockService.getUserLock();lock.waitLock(20000);try{return fn();}finally{lock.releaseLock();}}
function cfg_(folder){return readJson_(sub_(folder,'설정'),'운영 설정.json',{primary:'openrouter',models:{},auto:false});}
function cryptKey_(){
  let raw=P_().getProperty('nativeVaultKey');
  if(!raw){raw=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');P_().setProperty('nativeVaultKey',raw);}
  return sjcl.codec.hex.toBits(raw);
}
function secrets_(settings){
  const v=readJson_(settings,'개인 연결 정보.json',null);
  if(!v)return {};
  const bits=sjcl.mode.ccm.decrypt(new sjcl.cipher.aes(cryptKey_()),sjcl.codec.base64.toBits(v.data),sjcl.codec.hex.toBits(v.iv),[],128);
  return JSON.parse(sjcl.codec.utf8String.fromBits(bits));
}
function saveSecrets_(settings,secrets){
  const iv=Utilities.getUuid().replace(/-/g,'').slice(0,24);
  const data=sjcl.mode.ccm.encrypt(new sjcl.cipher.aes(cryptKey_()),sjcl.codec.utf8String.toBits(JSON.stringify(secrets)),sjcl.codec.hex.toBits(iv),[],128);
  writeJson_(settings,'개인 연결 정보.json',{iv,data:sjcl.codec.base64.fromBits(data)});
}
function legacy_(folder){return folder.getFilesByName('인스타 뉴스룸 · 개인 예약 작업 연결').hasNext();}
function setup_(){
  const folder=root_();sub_(folder,'카드뉴스');sub_(folder,'설정');npSheets_();instructions_(folder);
  if(legacy_(folder) && !P_().getProperty('nativeCutover'))return;
  let t=npTimers_()[0];if(!t)t=ScriptApp.newTrigger('runNewsPick').timeBased().everyMinutes(1).create();
  P_().setProperty('NP_TIMER_ID',t.getUniqueId());
}
function doGet(){return HtmlService.createHtmlOutputFromFile('Workspace').setTitle(ROOT_NAME_).addMetaTag('viewport','width=device-width, initial-scale=1');}
function openWorkspace(){
  return locked_(()=>{
    setup_();const f=root_(),b=book_(),c=cfg_(f),p=secrets_(sub_(f,'설정'));
    const tabs=npSheets_();
    const tab=s=>b.getUrl()+'#gid='+s.getSheetId();
    return {legacy:legacy_(f)&&!P_().getProperty('nativeCutover'),choices:AI_,menu:MENU_,root:f.getUrl(),email:Session.getEffectiveUser().getEmail(),runs:tab(tabs.runs),picks:tab(tabs.picks),accounts:tab(tabs.accounts),cards:sub_(f,'카드뉴스').getUrl(),prompt:DocumentApp.openById(instructions_(f)).getUrl(),primary:c.primary,models:c.models||{},registered:Object.keys(p).filter(x=>['openrouter','gemini','groq'].includes(x)),instagram:c.username||'',auto:!!c.auto};
  });
}
