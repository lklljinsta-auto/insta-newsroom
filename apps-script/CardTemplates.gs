// User-selected template assets are read in the visiting user's Drive context.
function templateFolder_(root,location){
  const value=String(location||'').trim();
  if(!value)return promptFolder_(root);
  const url=value.match(/^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]+)(?:[?#].*)?\/?$/);
  if(url||/^[\w-]{20,}$/.test(value)){
    const id=url?url[1]:value;
    if(id===DriveApp.getRootFolder().getId())throw Error('내 드라이브 안에서 템플릿 전용 폴더를 지정하세요.');
    return DriveApp.getFolderById(private_(id));
  }
  if(value.includes('://'))throw Error('Google Drive 폴더 주소 또는 내 드라이브의 폴더 경로를 입력하세요.');
  const parts=value.split('/').map(x=>x.trim()).filter(Boolean);
  let folder=root;
  if(parts[0]==='내 드라이브'||parts[0]==='My Drive'){parts.shift();folder=DriveApp.getRootFolder();}
  else if(parts[0]===ROOT_NAME_)parts.shift();
  for(const name of parts){
    const child=unique_(folder.getFoldersByName(name),name);
    if(!child)throw Error('템플릿 폴더를 찾을 수 없습니다. '+name);
    private_(child.getId(),folder.getId());folder=child;
  }
  if(folder.getId()===DriveApp.getRootFolder().getId())throw Error('내 드라이브 안에서 템플릿 전용 폴더를 지정하세요.');
  return folder;
}
function templateFiles_(folder){
  const items=[];let page;
  do{
    const options={q:"'"+folder.getId()+"' in parents and trashed = false and (mimeType = 'image/png' or mimeType = 'image/jpeg')",
      fields:'nextPageToken,files(id,name,modifiedTime,md5Checksum,ownedByMe,permissions(type,role),imageMediaMetadata(width,height))',pageSize:100};
    if(page)options.pageToken=page;
    const result=Drive.Files.list(options);
    for(const f of result.files||[]){
      if(!f.ownedByMe||!f.permissions?.length||f.permissions.some(p=>p.type!=='user'||p.role!=='owner')||!f.md5Checksum)continue;
      items.push({id:f.id,name:f.name,modified:f.modifiedTime||'',revision:f.md5Checksum,width:Number(f.imageMediaMetadata?.width)||0,height:Number(f.imageMediaMetadata?.height)||0});
    }
    page=result.nextPageToken;
  }while(page);
  return items.sort((a,b)=>b.modified.localeCompare(a.modified)||a.name.localeCompare(b.name,'ko',{numeric:true})||a.id.localeCompare(b.id));
}
function templateSelection_(items,settings){
  return ['cover','body'].map((role,i)=>{
    const value=settings[role];
    if(value==='default'||!items.length)return null;
    if(!value)return templateIsReference_(items[0],settings.format)?items[0]:(items[i]||items[0]);
    const chosen=items.find(f=>f.id===value);
    if(!chosen)throw Error((role==='cover'?'표지':'본문')+' 양식 파일이 이동되었습니다. 폴더를 다시 불러와 선택하세요.');
    return chosen;
  });
}
function templateInfo_(root,settings={}){
  const folder=templateFolder_(root,settings.folder),items=templateFiles_(folder);
  return {folder:folder.getId(),url:folder.getUrl(),files:items,selection:templateSelection_(items,settings),
    cover:settings.cover||'',body:settings.body||'',format:settings.format||'auto'};
}
function previewTemplateFolder(location){return templateInfo_(root_(),{folder:location});}
function saveTemplateSettings(input){
  return locked_(()=>{
    const root=root_(),current=cfg_(root);
    const settings={folder:input.folder,cover:input.cover||'',body:input.body||'',format:input.format||'auto'};
    if(!['auto','background','reference'].includes(settings.format))throw Error('양식 종류를 확인하세요.');
    const info=templateInfo_(root,settings);
    for(const role of ['cover','body'])if(settings[role]&&settings[role]!=='default'&&!info.files.some(f=>f.id===settings[role]))throw Error('선택한 이미지가 폴더에서 이동되었습니다. 목록을 다시 불러오세요.');
    current.templates={...settings,folder:input.folder?info.folder:''};
    writeJson_(sub_(root,'설정'),'운영 설정.json',current);
    maintainLegacyTemplateCache_(root,book_(),current);return info;
  });
}
function templateIsReference_(item,mode){
  return mode==='reference'||(mode!=='background'&&item.width>0&&item.height>0&&item.width/item.height>=1.30);
}
// Sample a side-by-side layout's colors; the reference's old pictures and text never enter a slide.
function templatePalette_(bytes){
  const u=i=>bytes[i]&255, read=(i,n)=>Array.from({length:n},(_,j)=>u(i+j)*256**j).reduce((a,b)=>a+b,0);
  if(bytes.length<54||u(0)!==66||u(1)!==77||read(14,4)<40)return null;
  const offset=read(10,4),w=read(18,4)|0,rawH=read(22,4)|0,h=Math.abs(rawH),bits=read(28,2);
  if(![24,32].includes(bits)||read(30,4)!==0||w<8||h<8)return null;
  const step=Math.ceil(w*bits/32)*4;
  if(offset+step*h>bytes.length)return null;
  const groups={dark:new Map(),paper:new Map(),accent:new Map()};
  for(let y=0;y<h;y+=Math.max(1,Math.floor(h/96)))for(let x=0;x<w;x+=Math.max(1,Math.floor(w/128))){
    const p=offset+(rawH>0?h-1-y:y)*step+x*(bits/8),rgb=[u(p+2),u(p+1),u(p)],lo=Math.min(...rgb),hi=Math.max(...rgb);
    const group=hi<75&&hi-lo<38?'dark':lo>193&&hi-lo<42?'paper':hi>155&&hi-lo>93&&rgb[0]>=rgb[1]&&rgb[1]>=rgb[2]?'accent':null;
    if(!group)continue;
    const bins=groups[group],k=rgb.map(v=>v>>4).join('/'),a=bins.get(k)||[0,0,0,0];
    a[0]++;for(let i=0;i<3;i++)a[i+1]+=rgb[i];bins.set(k,a);
  }
  const result={};
  for(const [key,counts] of Object.entries(groups)){
    const best=Array.from(counts.values()).sort((a,b)=>b[0]-a[0])[0];
    if(best)result[key]='#'+best.slice(1).map(v=>Math.round(v/best[0]).toString(16).padStart(2,'0')).join('');
  }
  return result;
}
function templateLayers_(info){
  const loaded=new Map();
  return info.selection.map(item=>{
    if(!item)return null;
    if(loaded.has(item.id))return loaded.get(item.id);
    const file=DriveApp.getFileById(private_(item.id,info.folder)),blob=file.getBlob();
    const md5=Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,blob.getBytes()).map(n=>(n&255).toString(16).padStart(2,'0')).join('');
    if(md5!==item.revision)throw Error('템플릿 이미지가 변경되었습니다. 다시 읽습니다.');
    let layer;
    if(templateIsReference_(item,info.format)){
      const bmp=(file.getThumbnail()||blob).getAs('image/bmp');
      const palette=templatePalette_(bmp.getBytes());
      if(!palette)throw Error('양식 예시의 색상을 읽을 수 없습니다. PNG나 JPEG로 저장하세요.');
      layer={palette};
    }else layer={background:blob};
    loaded.set(item.id,layer);return layer;
  });
}
