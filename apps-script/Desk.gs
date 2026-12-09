function newsroomCycle_(book, now) {
  const sheet = book.getSheetByName('수집 설정');
  const row = sheet ? sheet.getRange('A2:C2').getValues()[0] : [];
  const interval = Number(row[0]) || 15;
  const step = interval * 60000;
  const anchor = Number(row[1]) || 0;
  const first = Number(row[2]) || anchor;
  const slot = now < first ? anchor : first + Math.floor((now - first) / step) * step;
  return {interval, slot, next: now < first ? first : slot + step};
}
function saveNewsroomInterval_(book, value) {
  const interval = Number(value);
  if (!Number.isSafeInteger(interval) || interval < 1 || !Number.isSafeInteger(Date.now() + interval * 60000)) throw Error('수집 주기를 분 단위의 양의 정수로 입력하세요.');
  const now = Date.now(), current = newsroomCycle_(book, now);
  if (current.interval === interval) return current;
  const step = interval * 60000;
  const next = current.slot + (Math.floor((now - current.slot) / step) + 1) * step;
  const sheet = book.getSheetByName('수집 설정') || book.insertSheet('수집 설정');
  sheet.getRange('A1:C2').setValues([['수집 주기(분)', '기준 수집 시각(ms)', '변경 후 첫 수집 시각(ms)'], [interval, current.slot, next]]);
  SpreadsheetApp.flush();
  return {interval, slot: current.slot, next};
}
// All browser data operations resolve a folder through the signed-in Google user.
function requireDeskUser_(expected) {
  const email = Session.getEffectiveUser().getEmail();
  if (!email || expected !== email) throw Error('Google 계정이 바뀌었습니다. 다시 로그인하세요.');
}
function deskTime_(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(String(value).trim().replace(' ', 'T') + '+09:00');
  return Number.isFinite(parsed) ? parsed : 0;
}
function deskRows_(sheet, columns, limit) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const n = Math.min(sheet.getLastRow()-1, limit || sheet.getLastRow());
  return sheet.getRange(sheet.getLastRow()-n+1,1,n,columns).getValues();
}
function deskSnapshot_(book,root,legacy) {
  const accounts = deskRows_(book.getSheetByName('수집 계정'),4).filter(r=>r[0]).map(r=>({
    handle:String(r[0]).replace(/^@/,'').toLowerCase(),name:String(r[1]),category:String(r[2]),
    enabled:r[3]===true||String(r[3]).toLowerCase()==='true',last_status:null,last_checked:null
  }));
  const runs=deskRows_(book.getSheetByName('수집 회차'),10,160).map(r=>({
    slot:Number(r[9])||deskTime_(r[0]),started:Number(r[9])||deskTime_(r[0]),finished:deskTime_(r[1]),
    status:String(r[2]),attempted:Number(r[3]),succeeded:Number(r[4]),candidates:Number(r[5]),error:String(r[8]||''),
    timer:r[7]===true||String(r[7]).toLowerCase()==='true'
  })).filter(r=>r.slot).sort((a,b)=>b.slot-a.slot);
  const picks=deskRows_(book.getSheetByName('선정 기록'),8,500).filter(r=>/^\d{1,22}$/.test(String(r[2]))).map(r=>({
    id:String(r[2]),slot:deskTime_(r[0]),selected:deskTime_(r[1]),handle:String(r[3]).replace(/^@/,'').toLowerCase(),
    views:Number(r[4]),text:String(r[5]),url:String(r[6]),published:Number(r[7])
  })).sort((a,b)=>b.selected-a.selected);
  const settings=sub_(root,'설정');
  const archived=legacy?readJson_(settings,'수집 계정.json',[]):[];
  const previous=new Map((Array.isArray(archived)?archived:[]).map(a=>[a.handle,a]));
  for(const account of accounts){const a=previous.get(account.handle);if(a){account.last_checked=a.last_checked||null;account.last_status=a.last_status||null;}}
  const latest=runs[0], now=Date.now(), cycle=newsroomCycle_(book,now);
  const snap=readJson_(settings,'최근 회차 후보.json',null);
  return {accounts,runs,picks,now,sheetUrl:book.getUrl(),snapshot:snap?.slot===latest?.slot?snap:null,
    schedule:{status:legacy?(latest?.timer&&now-latest.finished<(cycle.interval+20)*60000?'active':'pending'):(npTimers_().length?'active':'unavailable'),interval:cycle.interval,next:cycle.next}};
}
function deskAccountChange_(book,input){
  const sh=book.getSheetByName('수집 계정'),handle=String(input.handle||'').trim().replace(/^@/,'').toLowerCase();
  if(!/^[a-z0-9_]{1,15}$/.test(handle))throw Error('X 아이디를 확인하세요.');
  const i=deskRows_(sh,4).findIndex(r=>String(r[0]).replace(/^@/,'').toLowerCase()===handle);
  if(input.action==='add'){
    if(i>=0)throw Error('이미 등록한 계정입니다.');
    const row=npNextRow_(sh), values=['@'+handle,String(input.name||handle).trim().slice(0,100),String(input.category||'기타').trim().slice(0,60)];
    sh.getRange(row,1,1,3).setRichTextValues([values.map(s=>SpreadsheetApp.newRichTextValue().setText(s).build())]);
    sh.getRange(row,4).insertCheckboxes().setValue(true);
  }else if(i<0)throw Error('계정을 찾을 수 없습니다.');
  else if(input.action==='toggle'&&typeof input.enabled==='boolean')sh.getRange(i+2,4).setValue(input.enabled);
  else if(input.action==='remove')sh.deleteRow(i+2);
  else throw Error('수집 계정 요청을 확인하세요.');
  return true;
}
function deskCard_(book,root,id,page){
  if(!/^\d{1,22}$/.test(id))throw Error('선정 ID를 확인하세요.');
  const sh=book.getSheetByName('선정 기록'),row=npSlotRow_(sh,3,id);
  if(!row)throw Error('내 Drive에서 선정 기록을 찾을 수 없습니다.');
  const pick=sh.getRange(row,1,1,8).getValues()[0];
  const stamp=npTime_(deskTime_(pick[0])).slice(0,16).replace(' ','_').replace(':','');
  const cards=sub_(root,'카드뉴스'),month=unique_(cards.getFoldersByName(stamp.slice(0,7)),'월 폴더');
  let folder=null;
  if(month){
    private_(month.getId(),cards.getId());
    folder=unique_(month.getFoldersByName(stamp+'_'+id),'회차 폴더')||unique_(month.getFoldersByName(stamp),'회차 폴더');
  }
  if(!folder)return {status:'선정 기록',slides:[],note:'이 회차의 카드 파일이 아직 Drive에 저장되지 않았습니다.'};
  private_(folder.getId(),month.getId());
  const record=readJson_(folder,RECORD_,null);
  if(!record||String(record.pick?.id)!==id)return {status:'선정 기록',slides:[],note:'선정 ID에 해당하는 카드 기록을 기다리고 있습니다.'};
  const job=record.job||record,slides=job.slides||job.draft?.slides||[],images=job.images||[];
  const count=Math.min(3,Number(job.cardCount)||images.length);
  if(page!=null){
    if(!Number.isInteger(page)||page<1||page>count)throw Error('카드 번호를 확인하세요.');
    const ref=images[page-1],f=ref?.id?DriveApp.getFileById(private_(ref.id,folder.getId())):file_(folder,'카드-'+page+'.jpg');
    if(!f||f.getMimeType()!=='image/jpeg')throw Error('Drive에서 카드 JPEG를 찾을 수 없습니다.');
    const blob=f.getThumbnail()||f.getBlob();
    if(!['image/png','image/jpeg'].includes(blob.getContentType()))throw Error('이미지 형식 오류');
    return 'data:'+blob.getContentType()+';base64,'+Utilities.base64Encode(blob.getBytes());
  }
  return {status:String(job.status||'선정 기록'),slides:slides.map(s=>({title:String(s.title||''),body:String(s.body||'')})),
    caption:job.caption||job.draft?.caption||'',count,folder:folder.getUrl(),
    permalink:/^https:\/\/(www\.)?instagram\.com\//i.test(job.permalink||'')?job.permalink:null,note:job.error||''};
}
function deskAction(expected,method,params) {
  requireDeskUser_(expected);
  const p=params||{};
  if(method==='card'&&Number.isSafeInteger(p.slot))return cachedDeskPreview_(p);
  if(['accounts','configure','templateSave','collect'].includes(method))clearDeskSeed_();
  if(method==='configure'&&p.action==='composer')return composer_(expected,p.change);
  if(method==='configure'&&p.action==='geminiImageBilling')return locked_(()=>{
    const folder=root_();if(legacy_(folder)&&!P_().getProperty('nativeCutover'))throw Error('기존 게시 서버에서는 결제 설정을 변경할 수 없습니다.');
    if(typeof p.enabled!=='boolean')throw Error('결제 설정을 확인하세요.');
    const config=cfg_(folder);config.allowMeteredGeminiImages=p.enabled;writeJson_(sub_(folder,'설정'),'운영 설정.json',config);return {enabled:p.enabled};
  });
  if(method==='configure'&&p.action==='collectionInterval')return locked_(()=>saveNewsroomInterval_(book_(),p.interval));
  if(method==='configure')return configure(p);
  if(method==='templateScan')return previewTemplateFolder(String(p.path||''));
  if(method==='templateSave')return saveTemplateSettings(p);
  const root=root_(),book=book_(),legacy=legacy_(root)&&!P_().getProperty('nativeCutover');
  if(method==='dashboard')return {...deskSnapshot_(book,root,legacy),journal:deskJournal_(book,900)};
  if(method==='accounts')return locked_(()=>deskAccountChange_(book,p));
  if(method==='card')return deskCard_(book,root,String(p.id||''),p.page);
  if(method==='collect'){
    if(legacy){const sh=book.getSheetByName('수집 회차');if(!npSlotRow_(sh,10,newsroomCycle_(book,Date.now()).slot))throw Error('현재 회차는 자동 타이머가 수집 중입니다.');}
    else runNewsPick();
    return {done:true,slot:newsroomCycle_(book,Date.now()).slot};
  }
  throw Error('지원하지 않는 뉴스룸 작업입니다.');
}
