const FLASH_EDITION_='flash-report-4';
function flashRect_(slide,x,y,w,h,color,opacity){
  const shape=slide.insertShape(SlidesApp.ShapeType.RECTANGLE,x,y,w,h);
  shape.getBorder().setTransparent();
  shape.getFill().setSolidFill(color,opacity===undefined?1:opacity);return shape;
}
function flashType_(slide,text,x,y,w,h,sz,bold,color){
  const shape=slide.insertTextBox(text,x,y,w,h);
  shape.setContentAlignment(SlidesApp.ContentAlignment.TOP);
  shape.getText().getTextStyle().setFontFamily('Noto Sans KR').setFontSize(sz).setBold(bold).setForegroundColor(color);
  return shape.getText();
}
function flashCrop_(slide,blob,x,y,w,h){
  return slide.insertShape(SlidesApp.ShapeType.RECTANGLE,x,y,w,h).replaceWithImage(blob,true);
}
function emphasis_(range,text,color){
  const mark=text.match(/(?:\d[\d.,]*(?:년|월|일|명|건|원|%|회|시|개)?|[^\s]+(?:\s+[^\s]+)?)/);
  if(mark&&mark[0].length<text.length)range.getRange(mark.index,mark.index+mark[0].length).getTextStyle().setForegroundColor(color);
}
function flashVisual_(slide,photos,illustration,x,y,w,h,split){
  if(photos.length){
    if(split&&photos.length>1){
      const half=(w-3)/2;flashCrop_(slide,photos[0],x,y,half,h);flashCrop_(slide,photos[1],x+half+3,y,half,h);
    }else flashCrop_(slide,photos[0],x,y,w,h);
  }else{
    if(!illustration)throw Error('기사 설명 이미지가 준비되지 않았습니다.');
    flashCrop_(slide,illustration.blob,x,y,w,h);
    const scale=Math.max(w/960,h/640),ox=x+(w-960*scale)/2,oy=y+(h-640*scale)/2;
    for(const [kind,color,tx,ty,tw,ts,txt] of illustration.text){
      const left=ox+tx*scale,top=oy+ty*scale,size=ts*scale;
      if(left>=x&&top>=y&&left<x+w-10&&top+size*1.45<y+h)
        flashType_(slide,txt,left,top,Math.min(tw*scale,x+w-left),size*1.6,size,true,color);
    }
  }
  const label=photos.length?'사진 재가공':'기사 이해를 돕는 일러스트',width=photos.length?94:156;
  flashRect_(slide,x+w-width-7,y+7,width,23,'#172535',.91);
  flashType_(slide,label,x+w-width-5,y+7,width-2,24,11,true,'#FFFFFF');
}
function flashPage_(slide,card,page,photos,source,w,h,layer,illustration){
  const paper=layer?.palette?.paper||'#EEECE4',dark=layer?.palette?.dark||'#191D21',white='#FCFAF4';
  const amber=layer?.palette?.accent||'#FFC14F',orange=layer?.palette?.accent||'#FF9D3F';
  const m=w*.024,inner=w-2*m;
  if(layer?.background)flashCrop_(slide,layer.background,0,0,w,h);
  else slide.getBackground().setSolidFill(paper);
  if(page===1){
    flashRect_(slide,0,0,w,h*.112,dark,layer?.background ? .70 : 1);
    flashType_(slide,'FLASH REPORT',m+8,9,w*.70,h*.08,28,true,white);
    flashRect_(slide,w-61,15,43,39,'#C73C3C');
    flashType_(slide,'FR',w-60,12,47,42,21,true,dark);
    flashRect_(slide,m,h*.121,inner,h*.857,dark,layer?.background ? .76 : 1);
    flashVisual_(slide,photos,illustration,m,h*.121,inner,h*.62,false);
    for(let i=0;i<18;i++)flashRect_(slide,m,h*(.44+i*.01675),inner,h*.01675+0.35,dark,(i+1)/18);
    const title=card.title.trim();
    const letters=title.replace(/\s/g,'').length;
    const size=letters<=15?48:(letters<=24?40:34);
    const t=flashType_(slide,title,m+16,h*.588,inner-38,h*.32,size,true,white);
    emphasis_(t,title,amber);
    flashType_(slide,'01 / 02   →',w-125,h*.909,115,38,16,true,orange);
  }else{
    if(layer?.background)flashRect_(slide,m,0,inner,h*.075,paper,.82);
    flashType_(slide,'FLASH REPORT / NEWS BRIEFING',m,8,inner,33,16,true,dark);
    flashRect_(slide,m,h*.075,inner,h*.905,dark,layer?.background ? .81 : 1);
    const top=h*.075,photoH=h*.359;
    flashVisual_(slide,photos,illustration,m,top,inner,photoH,true);
    const title=card.title.trim(),t=flashType_(slide,title,m+14,h*.455,inner-28,h*.108,title.length>23?20:23,true,white);
    emphasis_(t,title,amber);
    const body=card.body.trim();const article=flashType_(slide,body,m+14,h*.575,inner-30,h*.312,body.length>168?14:16,false,white);
    const key=body.match(/\d[\d,.]*(?:년|월|일|명|건|원|%|회|시|개)/);
    if(key)article.getRange(key.index,key.index+key[0].length).getTextStyle().setBold(true).setForegroundColor(orange);
    flashRect_(slide,m+16,h*.902,inner-32,1,'#656768');
    flashType_(slide,source,m+12,h*.913,inner-145,37,12,false,'#DFDFDA');
    flashType_(slide,'02 / 02',w-113,h*.909,99,38,16,true,orange);
  }
}
function sha_(bytes){return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes));}
function jpegSize_(bytes){
  const b=bytes.map(n=>n&255);
  if(b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)throw Error('JPEG 파일 검증 실패');
  for(let i=2;i+9<b.length;){
    if(b[i++]!==255)break;
    while(b[i]===255)i++;
    const marker=b[i++],length=b[i]*256+b[i+1];
    if(marker===192||marker===193||marker===194)return [b[i+5]*256+b[i+6],b[i+3]*256+b[i+4]];
    if(length<2||marker===218)break;i+=length;
  }
  throw Error('JPEG 해상도 확인 실패');
}
function artworkEdition_(info,job){
  const spec=JSON.stringify([FLASH_EDITION_,info.format,info.selection.map(f=>f&&[f.id,f.revision]),job.pick.id,job.pick.handle,job.draft.slides,job.photos?.map(p=>p.id)]);
  return FLASH_EDITION_+'-'+Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,spec,Utilities.Charset.UTF_8).map(n=>(n&255).toString(16).padStart(2,'0')).join('').slice(0,32);
}
function newsroomAiIllustration_(config,keys,description,needsRealPhoto){
  if(needsRealPhoto!==false)return null;
  const prompt='기사 주제와 관련된 사물이나 장소의 세로 4:5 배경 사진. 사람, 얼굴, 문자, 로고 및 실제 사건의 재현 장면은 넣지 않는다. 주제: '+String(description).slice(0,320);
  for(const provider of [...new Set([config.primary,'openrouter','gemini'])]){
    if(!keys[provider])continue;
    try{
      if(provider==='gemini'&&config.allowMeteredGeminiImages===true){
        const data=http_('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent',{method:'post',headers:{'x-goog-api-key':keys.gemini},contentType:'application/json',timeoutSeconds:25,payload:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}})});
        for(const part of data.candidates?.[0]?.content?.parts||[]){
          const blob=newsroomImageBlob_(part.inlineData?.mimeType,part.inlineData?.data);
          if(blob)return blob;
        }
      }else if(provider==='openrouter'){
        const listing=http_('https://openrouter.ai/api/v1/models?output_modalities=image',{method:'get',timeoutSeconds:7});
        const free=(listing.data||[]).filter(m=>typeof m.id==='string'&&m.id.endsWith(':free')&&m.architecture?.output_modalities?.includes('image'));
        for(const model of free){
          try{
            const result=http_('https://openrouter.ai/api/v1/chat/completions',{method:'post',headers:{Authorization:'Bearer '+keys.openrouter},contentType:'application/json',timeoutSeconds:25,payload:JSON.stringify({model:model.id,modalities:model.architecture.output_modalities.includes('text')?['image','text']:['image'],messages:[{role:'user',content:prompt}]})});
            const uri=result.choices?.[0]?.message?.images?.[0]?.image_url?.url||'';
            const m=/^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(uri);
            const blob=m&&newsroomImageBlob_(m[1],m[2]);if(blob)return blob;
          }catch(error){continue;}
        }
      }
    }catch(error){continue;}
  }
  return null;
}
function newsroomImageBlob_(mime,data){
  if(!['image/jpeg','image/png'].includes(mime)||typeof data!=='string'||data.length>16000000)return null;
  const bytes=Utilities.base64Decode(data);if(bytes.length<24)return null;
  const size=mime==='image/jpeg'?jpegSize_(bytes):pngSize_(bytes);
  if(!size||size[0]<480||size[1]<480||size[0]*size[1]>25000000)return null;
  return Utilities.newBlob(bytes,mime);
}
function artwork_(folder,job,save,info,edition,c,keys){
  if(job.draft.slides.length!==2||job.photoPolicy!==PHOTO_POLICY_||(job.photos||[]).some(p=>p.treatment!==PHOTO_POLICY_))throw Error('원고 두 장과 기사 이미지 재가공 상태를 확인하세요.');
  const photos=(job.photos||[]).map(p=>DriveApp.getFileById(private_(p.id,folder.getId())).getBlob());
  if(!job.deck||job.design!==edition){
    const layers=templateLayers_(info);
    const pptx='application/vnd.openxmlformats-officedocument.presentationml.presentation';
    const deckName='FLASH REPORT 편집본 '+edition;
    const f=file_(folder,deckName);
    const id=f?f.getId():Drive.Files.create({name:deckName,mimeType:MimeType.GOOGLE_SLIDES,parents:[folder.getId()]},Utilities.newBlob(Utilities.base64Decode(CARD_TEMPLATE_),pptx,'card.pptx'),{fields:'id'}).id;
    const deck=SlidesApp.openById(id),old=deck.getSlides();
    const w=deck.getPageWidth(),h=deck.getPageHeight();
    if(Math.abs(w/h-0.8)>0.01)throw Error('카드 편집본 비율 확인 필요');
    for(const [i,card] of job.draft.slides.entries()){
      let illustration;
      if(!photos.length){
        const scene=storyScene_(job.pick,[card,job.draft.slides[1-i]]);
        const generated=c&&keys&&newsroomAiIllustration_(c,keys,card.title,job.draft.requiresRealPhoto);
        illustration=generated?{blob:generated,text:[]}:{blob:bitmapPng_(editorialSceneBitmap_(scene)),text:scene.primitives.filter(p=>p[0]==='text')};
      }
      const slide=deck.appendSlide(SlidesApp.PredefinedLayout.BLANK);
      flashPage_(slide,card,i+1,photos,'출처 · @'+job.pick.handle,w,h,layers[i],illustration);
    }
    old.forEach(s=>s.remove());deck.saveAndClose();job.deck=id;job.design=edition;job.images=[];job.artworkVerified=false;save();
  }
  const slides=SlidesApp.openById(private_(job.deck,folder.getId())).getSlides();job.images=job.images||[];
  if(slides.length!==job.draft.slides.length)throw Error('카드 장수 확인 필요');
  slides.forEach((s,i)=>{
    const name='FLASH REPORT-'+edition+'-'+(i+1)+'.jpg';let f=file_(folder,name);
    if(!f){
      const t=Slides.Presentations.Pages.getThumbnail(job.deck,s.getObjectId(),{'thumbnailProperties.thumbnailSize':'LARGE','thumbnailProperties.mimeType':'PNG'});
      const img=UrlFetchApp.fetch(t.contentUrl).getBlob().getAs('image/jpeg').setName(name);
      const bytes=img.getBytes(),size=jpegSize_(bytes);
      if(size[0]<1404||Math.abs(size[0]/size[1]-.8)>.015)throw Error('카드 해상도 확인 필요');
      f=folder.createFile(img);if(sha_(f.getBlob().getBytes())!==sha_(bytes))throw Error('카드 저장 검증 실패');
    }
    const bytes=f.getBlob().getBytes(),size=jpegSize_(bytes),digest=sha_(bytes);
    if(size[0]<1404||Math.abs(size[0]/size[1]-.8)>.015||(job.images[i]&&job.images[i].sha!==digest))throw Error('저장된 카드 검증 실패');
    job.images[i]={id:f.getId(),width:size[0],height:size[1],sha:digest};
  });save();
}
