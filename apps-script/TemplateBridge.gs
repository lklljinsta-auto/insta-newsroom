// Native Google project: keep thumbnails private in this owner's legacy collection sheet.
const NR_THUMB_LIMIT = 1024*1024;
const NR_CACHE_TAB_ = '템플릿 캐시';
const NR_CACHE_MARKER_ = 'NR_TEMPLATE_V1';

function bridgeThumbInfo_(bytes){
  const n=bytes.length,b=i=>bytes[i]&255;
  if(n<24||n>NR_THUMB_LIMIT)return null;
  if([137,80,78,71,13,10,26,10].every((v,i)=>b(i)===v)&&
      [0,0,0,13,73,72,68,82].every((v,i)=>b(8+i)===v)&&
      [0,0,0,0,73,69,78,68,174,66,96,130].every((v,i)=>b(n-12+i)===v)){
    const uint=i=>((b(i)*256+b(i+1))*256+b(i+2))*256+b(i+3);
    const width=uint(16),height=uint(20);
    if(width>0&&height>0&&width*height<=3200000)return {width,height,mime:'image/png'};
  }
  if(b(0)!==255||b(1)!==216||b(n-2)!==255||b(n-1)!==217)return null;
  for(let pos=2;pos<n-4;){
    if(b(pos++)!==255)break;
    while(pos<n&&b(pos)===255)pos++;
    const marker=b(pos++),length=b(pos)*256+b(pos+1);
    if(length<2||pos+length>n||marker===218)break;
    if([192,193,194].includes(marker)&&length>=8){
      const width=b(pos+5)*256+b(pos+6),height=b(pos+3)*256+b(pos+4);
      if(width&&height&&width*height<=4000000)return {width,height,mime:'image/jpeg'};
      break;
    }
    pos+=length;
  }
  return null;
}

function bridgeTemplateThumb_(item,parentId){
  private_(item.id,parentId);
  const meta=Drive.Files.get(item.id,{fields:'id,name,parents,mimeType,modifiedTime,size,md5Checksum,thumbnailLink'});
  if(meta.md5Checksum!==item.revision||!meta.parents?.includes(parentId))throw Error('템플릿 변경 감지. 다시 확인하세요.');
  const file=DriveApp.getFileById(item.id);
  function fromBlob(blob){
    if(!blob)return null;
    const bytes=blob.getBytes(),info=bridgeThumbInfo_(bytes);
    return info&&{info,file:{id:item.id,name:item.name,modified:Date.parse(meta.modifiedTime),
      mime:info.mime,base64:Utilities.base64Encode(bytes)}};
  }
  if(['image/jpeg','image/png'].includes(meta.mimeType)&&Number(meta.size)>0&&Number(meta.size)<=NR_THUMB_LIMIT){
    const original=fromBlob(file.getBlob());
    if(original)return original;
  }
  // Google issues short-lived thumbnail links. Never pass the Google bearer to a non-Google host.
  const link=String(meta.thumbnailLink||'');
  if(/^https:\/\/(?:[a-z0-9-]+\.)*googleusercontent\.com\//i.test(link)&&/=s\d+$/.test(link)){
    for(const width of [960,600]){
      const response=UrlFetchApp.fetch(link.replace(/=s\d+$/,'=s'+width),{
        headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},followRedirects:false,muteHttpExceptions:true});
      if(response.getResponseCode()===200){
        const candidate=fromBlob(response.getBlob());if(candidate)return candidate;
      }
    }
  }
  const thumbnail=fromBlob(file.getThumbnail());
  if(!thumbnail)throw Error('선택한 템플릿을 JPEG 또는 PNG 미리보기로 읽을 수 없습니다.');
  return thumbnail;
}


function bridgeWrite_(book,status,folder,meta,chunks){
  let tab=book.getSheetByName(NR_CACHE_TAB_);
  if(!tab)tab=book.insertSheet(NR_CACHE_TAB_);
  if(!tab.isSheetHidden())tab.hideSheet();
  const prev=tab.getRange(1,1,1,4).getDisplayValues()[0];
  if(status==='ready'&&prev[0]===NR_CACHE_MARKER_&&prev[1]==='ready'&&prev[2]===folder&&prev[3]===meta)return;
  const values=[NR_CACHE_MARKER_,status,folder,meta].concat(chunks);
  const columns=Math.max(values.length,tab.getLastColumn());
  while(values.length<columns)values.push('');
  if(columns>tab.getMaxColumns())tab.insertColumnsAfter(tab.getMaxColumns(),columns-tab.getMaxColumns());
  const range=tab.getRange(1,1,1,columns);
  range.setNumberFormat('@').setValues([values]);
}

function bridgeRefresh_(root,book,config){
  private_(book.getId(),root.getId());
  try{
    const info=templateInfo_(root,config.templates||{});
    private_(info.folder);
    const roles=info.selection.map(f=>f?f.id:null);
    const signature=JSON.stringify([info.folder,info.format,...info.selection.map(f=>f?[f.id,f.name,f.revision]:null)]);
    const tab=book.getSheetByName(NR_CACHE_TAB_);
    if(tab){
      const v=tab.getRange(1,1,1,4).getDisplayValues()[0];
      if(v[0]===NR_CACHE_MARKER_&&v[1]==='ready'&&v[2]===info.folder){
        let previous;try{previous=JSON.parse(v[3]);}catch(e){}
        if(previous?.signature===signature)return;
      }
    }
    const files=[],chunks=[],seen=new Set();
    for(const item of info.selection){
      if(!item||seen.has(item.id))continue;
      seen.add(item.id);
      const data=bridgeTemplateThumb_(item,info.folder).file;
      const pieces=data.base64.match(/.{1,36000}/g);
      files.push({id:data.id,name:String(data.name).slice(0,250),modified:data.modified,mime:data.mime,parts:pieces.length});
      chunks.push(...pieces);
    }
    bridgeWrite_(book,'ready',info.folder,JSON.stringify({format:info.format,roles,files,signature}),chunks);
  }catch(e){
    // Erase previous thumbnails on failure so the next legacy render cannot silently use stale artwork.
    bridgeWrite_(book,'error','템플릿 이미지 접근 또는 미리보기 읽기 실패','',[]);
    throw e;
  }
}

function maintainLegacyTemplateCache_(root,book,config){
  const timers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='refreshLegacyTemplateCache'&&t.getEventType()===ScriptApp.EventType.CLOCK);
  if(!legacy_(root)||P_().getProperty('nativeCutover')){
    timers.forEach(t=>ScriptApp.deleteTrigger(t));return;
  }
  if(!timers.length)ScriptApp.newTrigger('refreshLegacyTemplateCache').timeBased().everyMinutes(15).create();
  timers.slice(1).forEach(t=>ScriptApp.deleteTrigger(t));
  bridgeRefresh_(root,book,config);
}

function refreshLegacyTemplateCache(){
  const deskStarted=Date.now();
  try{return locked_(()=>{const root=root_();maintainLegacyTemplateCache_(root,book_(),cfg_(root));});}
  finally{warmDeskAfterCycle_(deskStarted);}
}
