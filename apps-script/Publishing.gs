function cleanTransfers_(slot,force){
  const props=P_(),pending=JSON.parse(props.getProperty('nativeTransfers')||'[]'),keep=[];
  for(const ref of pending){
    if(!force&&ref.slot===slot){keep.push(ref);continue;}
    try{
      const f=DriveApp.getFileById(ref.id);
      f.setSharing(DriveApp.Access.PRIVATE,DriveApp.Permission.NONE);
      f.setTrashed(true);
    }catch(e){keep.push(ref);}
  }
  if(keep.length)props.setProperty('nativeTransfers',JSON.stringify(keep));else props.deleteProperty('nativeTransfers');
}
function transferUrl_(folder,job,i){
  const image=job.images[i],original=DriveApp.getFileById(private_(image.id,folder.getId()));
  if(sha_(original.getBlob().getBytes())!==image.sha)throw Error('게시할 카드 파일이 변경되었습니다.');
  const tmp=sub_(folder,'게시 전송'),props=P_(),pending=JSON.parse(props.getProperty('nativeTransfers')||'[]');
  let ref=pending.find(r=>r.slot===job.slot&&r.source===image.id);
  const f=ref?DriveApp.getFileById(ref.id):original.makeCopy('전송-'+(i+1)+'.jpg',tmp);
  if(!ref){ref={slot:job.slot,source:image.id,id:f.getId()};pending.push(ref);props.setProperty('nativeTransfers',JSON.stringify(pending));}
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
  const resource=f.getResourceKey();
  return 'https://drive.usercontent.google.com/download?export=download&confirm=t&id='+encodeURIComponent(f.getId())+(resource?'&resourcekey='+encodeURIComponent(resource):'');
}
function deliver_(c,token,folder,job,save,deadline){
  if(!c.auto||!c.igId||!token||Date.now()>=(deadline||job.slot+NP_QUARTER))return false;
  if(job.target&&job.target!==c.igId)throw Error('게시 대상 계정이 변경되었습니다.');
  job.target=c.igId;
  const meta=(path,params,post)=>graph_(c.login,token,path,params,post);
  const status=id=>meta(id,{fields:'status_code'}).status_code;
  const id=response=>{if(!/^\d+$/.test(response?.id||''))throw Error('Meta 처리 ID 확인 필요');return String(response.id);};
  if(job.sent||job.mediaId){
    if(job.mediaId||status(job.parent)==='PUBLISHED'){job.status='게시 완료';save();cleanTransfers_(job.slot,true);return true;}
    job.status='Meta 게시 확인 중';save();return false;
  }
  if(!job.artworkVerified||!String(job.design||'').startsWith(FLASH_EDITION_+'-')||job.images?.length!==2)throw Error('현재 템플릿으로 두 장을 다시 제작해야 합니다.');
  job.children=job.children||[];
  for(let i=job.children.length;i<job.images.length;i++){
    const child=id(meta(c.igId+'/media',{image_url:transferUrl_(folder,job,i),is_carousel_item:'true'},true));
    job.children.push(child);job.status='인스타 이미지 처리 중';save();
  }
  function ready(k){const s=status(k);if(s==='ERROR'||s==='EXPIRED')throw Error('Meta 이미지 처리 실패');return s==='FINISHED';}
  if(!job.parent){
    if(!job.children.every(ready))return false;
    job.parent=id(meta(c.igId+'/media',{media_type:'CAROUSEL',children:job.children.join(','),caption:job.draft.caption},true));save();
  }
  if(!ready(job.parent)||Date.now()>=(deadline||job.slot+NP_QUARTER))return false;
  job.sent=true;job.status='Meta 게시 확인 중';save();
  job.mediaId=id(meta(c.igId+'/media_publish',{creation_id:job.parent},true));job.status='게시 완료';save();
  cleanTransfers_(job.slot,true);return true;
}
