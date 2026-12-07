// Resolve only photographs attached to the chosen post or accompanying its linked publisher material.
function webHost_(url){
  const m=/^https:\/\/([a-z0-9.-]+)(?:\/[^\s<>"\\]*)?$/i.exec(String(url||''));
  return m?m[1].toLowerCase():'';
}
function primaryImage_(url,kind,origin){
  const host=webHost_(url);
  if(!host || /(?:logo|favicon|placeholder|default[-_]?(?:og|image)|site[-_]?share)/i.test(url))return null;
  if(kind==='post'&&host==='pbs.twimg.com'&&/^https:\/\/pbs\.twimg\.com\/(?:media|ext_tw_video_thumb|amplify_video_thumb)\//.test(url))return {url,kind,origin};
  if(kind==='video'&&host==='i.ytimg.com'&&/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\//.test(url))return {url,kind,origin};
  if(kind==='article'){
    const root=webHost_(origin).replace(/^(?:www|news|m)\./,'');
    if(root&&officialHost_(root)&&(host===root||host.endsWith('.'+root)))return {url,kind,origin};
  }
  return null;
}
function articleMeta_(html){
  const meta={};
  for(const tag of html.match(/<meta\s[^>]*>/gi)||[]){
    const fields={};for(const attr of tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs))fields[attr[1].toLowerCase()]=attr[3].replace(/&amp;/g,'&').trim();
    const k=String(fields.property||fields.name||'').toLowerCase();if(k&&fields.content&&!meta[k])meta[k]=fields.content;
  }return meta;
}
function postPhotos_(tweet,pick){
  const photo=(tweet.media?.photos||[]).map(p=>p.url);
  const stills=(tweet.media?.videos||[]).map(v=>v.thumbnail_url);
  return photo.concat(stills).map(u=>primaryImage_(u,'post',pick.url)).filter(Boolean);
}
function usablePhotos_(sources){
  const photos=[],seen=new Set();
  for(const m of sources){
    if(!m||!primaryImage_(m.url,m.kind,m.origin)||seen.has(m.url))continue;
    seen.add(m.url);
    try{
      const r=UrlFetchApp.fetch(m.url,{followRedirects:false,muteHttpExceptions:true});
      if(r.getResponseCode()!==200)continue;
      const blob=r.getBlob(),mime=String(blob.getContentType()||'').split(';')[0];
      if(!['image/jpeg','image/png'].includes(mime))continue;
      const bytes=blob.getBytes();
      if(bytes.length>12*1024*1024||bytes.length<24)continue;
      const dims=mime==='image/jpeg'?jpegSize_(bytes):pngSize_(bytes);
      if(!dims||dims[0]<480||dims[1]<240||dims[0]*dims[1]>25000000)continue;
      photos.push({source:m,blob,width:dims[0],height:dims[1],ext:mime==='image/png'?'png':'jpg'});
      if(photos.length===2)break;
    }catch(e){continue;}
  }
  return photos;
}
function pngSize_(bytes){
  const b=bytes.slice(0,24).map(n=>n&255);if(b.slice(0,8).join(',')!=='137,80,78,71,13,10,26,10'||b.slice(12,16).join(',')!=='73,72,68,82')return null;
  function n(at){return b.slice(at,at+4).reduce((v,k)=>v*256+k,0);}
  return [n(16),n(20)];
}
function savePhotos_(folder,pick,photos){
  return photos.map((v,i)=>{
    const name='기사 사진-'+pick.id+'-'+(i+1)+'.'+v.ext;
    const f=file_(folder,name)||folder.createFile(v.blob.setName(name));
    return {id:f.getId(),...v.source,width:v.width,height:v.height};
  });
}
