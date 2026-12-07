function inkText_(slide, text, x,y,w,h, size,bold,color){
  const shape=slide.insertTextBox(text,x,y,w,h);
  shape.getText().getTextStyle().setFontFamily('Noto Sans KR').setFontSize(size).setBold(bold).setForegroundColor(color);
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
function artwork_(folder,job,save){
  if(!job.deck){
    const pptx='application/vnd.openxmlformats-officedocument.presentationml.presentation';
    let f=file_(folder,'카드뉴스 편집본');
    const id=f?f.getId():Drive.Files.create({name:'카드뉴스 편집본',mimeType:MimeType.GOOGLE_SLIDES,parents:[folder.getId()]},Utilities.newBlob(Utilities.base64Decode(CARD_TEMPLATE_),pptx,'card.pptx'),{fields:'id'}).id;
    const deck=SlidesApp.openById(id),old=deck.getSlides();
    const w=deck.getPageWidth(),h=deck.getPageHeight();
    if(Math.abs(w/h-0.8)>0.01)throw Error('카드 편집본 비율 확인 필요');
    job.draft.slides.forEach((s,i)=>{
      const slide=deck.appendSlide(SlidesApp.PredefinedLayout.BLANK),bg=i?'#FAF7EF':'#142840',fg=i?'#172B41':'#FFFFFF';
      slide.getBackground().setSolidFill(bg);
      inkText_(slide,'뉴스 브리핑',32,26,w-64,34,15,true,i?'#245B71':'#ADDBEE');
      const titleSize=s.title.length>48?22:(i?28:32);
      inkText_(slide,s.title,32,83,w-64,155,titleSize,true,fg);
      const size=s.body.length>210?16:(s.body.length>120?19:24);
      inkText_(slide,s.body,32,251,w-64,h-335,size,false,fg);
      inkText_(slide,'출처 · @'+job.pick.handle+'     '+(i+1)+' / '+job.draft.slides.length,32,h-54,w-64,32,13,false,fg);
    });old.forEach(s=>s.remove());deck.saveAndClose();job.deck=id;save();
  }
  const slides=SlidesApp.openById(private_(job.deck,folder.getId())).getSlides();job.images=job.images||[];
  if(slides.length!==job.draft.slides.length)throw Error('카드 장수 확인 필요');
  slides.forEach((s,i)=>{
    const name='카드-'+(i+1)+'.jpg';let f=file_(folder,name);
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
