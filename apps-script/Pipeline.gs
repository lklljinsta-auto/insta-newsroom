const RECORD_='수집·제작·게시 기록.json';
function officialHost_(host){
  return /(?:^|\.)(?:youtube\.com|youtu\.be|reuters\.com|apnews\.com|bbc\.(?:com|co\.uk)|un\.org|nasa\.gov|esa\.int|olympics\.com|yna\.co\.kr|newsis\.com|news1\.kr|kbs\.co\.kr|sbs\.co\.kr|jtbc\.co\.kr|imbc\.com|ytn\.co\.kr|hani\.co\.kr|khan\.co\.kr|chosun\.com|joongang\.co\.kr|hankookilbo\.com|ohmynews\.com|samsung\.com|go\.kr)$/.test(host);
}
function urlParts_(u){return /^https:\/\/([a-z0-9.-]+)(\/[^\s<>]*)?$/i.exec(u);}
function evidence_(pick){
  const src=http_('https://api.fxtwitter.com/'+encodeURIComponent(pick.handle)+'/status/'+pick.id,{method:'get'}).tweet;
  if(!src||String(src.id)!==pick.id||String(src.author?.screen_name).toLowerCase()!==pick.handle||!src.text)return null;
  const photos=postPhotos_(src,pick);let text=src.text;const links=[...new Set(text.match(/https:\/\/[^\s<>"']+/ig)||[])];
  let facts=text.replace(/https?:\/\/\S+/g,'').trim();
  for(let u of links.slice(0,6)){
    u=u.replace(/[.,)\]]+$/,'');let parts=urlParts_(u);
    if(parts?.[1]==='t.co'){
      const res=UrlFetchApp.fetch(u,{followRedirects:false,muteHttpExceptions:true});
      const headers=res.getAllHeaders();const target=headers.Location||headers.location;
      if(!target)continue;parts=urlParts_(String(target));u=String(target);
    }
    if(!parts||!officialHost_(parts[1].toLowerCase()))continue;
    if(/(?:^|\.)(youtube\.com|youtu\.be)$/.test(parts[1])){
      const video=http_('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(u),{method:'get'});
      photos.push(primaryImage_(video.thumbnail_url,'video',u));
      facts+='\n영상 제목 '+String(video.title||'')+' / 채널 '+String(video.author_name||'')+'\n'+u;
    }else{
      const r=UrlFetchApp.fetch(u,{followRedirects:false,muteHttpExceptions:true});if(r.getResponseCode()!==200)continue;
      const html=r.getContentText().slice(0,250000);
      const meta=articleMeta_(html),descriptions=[meta['og:title'],meta['og:description']||meta.description].filter(Boolean);
      photos.push(primaryImage_(meta['og:image:secure_url']||meta['og:image'],'article',u));
      if(descriptions.length)facts+='\n공식 자료 '+descriptions.join(' / ')+' ('+parts[1]+')';
    }
  }
  facts=facts.replace(/&amp;/g,'&').trim();return facts.length>=55?{facts,photos:photos.filter(Boolean)}:null;
}
function runNewsPick(){
  const deskStarted=Date.now();
  const cycle=newsroomCycle_(book_(),Date.now()),slot=cycle.slot;
  if(CacheService.getUserCache().get('finished-quarter')===String(slot))return;
  const lock=LockService.getUserLock();if(!lock.tryLock(500))return;
  try{
    const props=P_();cleanTransfers_(slot);
    if(props.getProperty('nativeDone')===String(slot)){if(!props.getProperty('nativeTransfers'))CacheService.getUserCache().put('finished-quarter',String(slot),900);return;}
    const folder=root_(),c=cfg_(folder);
    npCollect_(false,cycle);
    const tables=npSheets_(),stamp=npTime_(slot),row=npSlotRow_(tables.picks,1,stamp);
    if(!row){props.setProperty('nativeDone',String(slot));return;}
    const cells=tables.picks.getRange(row,1,1,8).getDisplayValues()[0],journal=npSlotRow_(tables.runs,10,slot);
    const archive=sub_(sub_(sub_(folder,'카드뉴스'),stamp.slice(0,7)),stamp.slice(0,16).replace(' ','_').replace(':',''));
    const pick={id:cells[2],handle:cells[3].replace(/^@/,'').toLowerCase(),text:cells[5],url:cells[6],views:Number(cells[4]),published:Number(cells[7])};
    const job=readJson_(archive,RECORD_,{slot,pick,status:'선정'});
    if(job.slot!==slot||job.pick.id!==pick.id)throw Error('기록된 선정 ID 불일치');
    function save(){writeJson_(archive,RECORD_,job);if(journal){npHeader_(tables.runs,NP_RUN_HEADERS.concat(['제작·게시 상태','인스타 게시 ID']));tables.runs.getRange(journal,11).setValue(job.status);tables.runs.getRange(journal,12).setNumberFormat('@').setValue(job.mediaId||'');}}
    try{
      if(job.status==='게시 완료'){props.setProperty('nativeDone',String(slot));return;}
      const settings=sub_(folder,'설정'),keys=secrets_(settings);
      syncInstagramUsername_(settings,c,keys.instagram);
      if(!job.sent&&!job.mediaId&&(!job.draft||job.draft.slides?.length!==2)){
        const prompt=DocumentApp.openById(instructions_(folder)).getBody().getText().trim();if(!prompt)throw Error('제작 지침을 기다리는 중입니다.');
        if(![...Object.keys(AI_),...Object.keys(c.customAi||{})].some(k=>keys[k]))throw Error('등록된 무료 API 키 없음');
        const ranked=JSON.parse(CacheService.getUserCache().get('rank:'+slot)||'[]');
        const candidates=job.draft?[job.pick]:[pick,...ranked.filter(p=>p.id!==pick.id && !npSlotRow_(tables.picks,3,p.id))];
        let draft;
        for(const candidate of candidates){
          if(Date.now()>=cycle.next)break;
          const evidence=evidence_(candidate);if(!evidence)continue;
          const photos=usablePhotos_(evidence.photos);
          draft=aiDraft_(c,keys,evidence.facts,prompt,candidate.handle,photos);if(!draft)continue;
          job.photos=savePhotos_(archive,candidate,photos);
          job.photoPolicy=PHOTO_POLICY_;
          if(candidate.id!==pick.id){
            npWrite_(tables.picks,row,[stamp,cells[1],candidate.id,'@'+candidate.handle,candidate.views,candidate.text,candidate.url,candidate.published],[4,7]);
            if(journal)tables.runs.getRange(journal,7).setNumberFormat('@').setValue(candidate.id);
          }
          job.pick=candidate;job.draft=draft;job.status='원고 완료';save();break;
        }
        if(!draft){job.status='확인된 사실로 기사를 작성할 후보 없음';save();props.setProperty('nativeDone',String(slot));return;}
      }
      if(!job.sent&&!job.mediaId){
        if(job.photoPolicy!==PHOTO_POLICY_){
          const existing=(job.photos||[]).map(p=>({source:p,blob:DriveApp.getFileById(private_(p.id,archive.getId())).getBlob()}));
          job.photos=savePhotos_(archive,job.pick,existing);
          job.photoPolicy=PHOTO_POLICY_;save();
        }
        const info=templateInfo_(folder,c.templates),edition=artworkEdition_(info,job);
        if(!job.artworkVerified||job.design!==edition){
          // Containers without a publish request can be discarded when the art changes.
          if(job.design!==edition){job.parent=null;job.children=[];job.artworkVerified=false;save();}
          artwork_(archive,job,save,info,edition,c,keys);job.artworkVerified=true;job.status='카드 준비 완료';save();
        }
      }
      if(c.auto&&c.igId&&keys.instagram&&Date.now()<cycle.next){
        if(!deliver_(c,keys.instagram,archive,job,save,cycle.next))return;
      }
      props.setProperty('nativeDone',String(slot));
    }catch(e){
      job.status='대기 · '+String(e.message||'처리 실패').replace(/https?:\/\/\S+/g,'').slice(0,120);
      save();
      if(/등록된 무료 API 키 없음|무료 한도 소진|HTTP (?:401|402|403)/.test(job.status))props.setProperty('nativeDone',String(slot));
    }
  }finally{lock.releaseLock();warmDeskAfterCycle_(deskStarted);}
}
