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
const PHOTO_POLICY_='editorial-ink-v1';

function bitmap_(w,h){
  const stride=Math.ceil(w*3/4)*4,bytes=new Uint8Array(54+stride*h);
  const view=new DataView(bytes.buffer);
  bytes[0]=66;bytes[1]=77;
  for(const [offset,value] of [[2,bytes.length],[10,54],[14,40],[18,w],[22,h],[34,stride*h]])view.setUint32(offset,value,true);
  view.setUint16(26,1,true);view.setUint16(28,24,true);
  return {w,h,stride,bytes};
}
function bitmapPng_(image){
  const signed=Array.from(new Int8Array(image.bytes.buffer));
  return Utilities.newBlob(signed,'image/bmp','editorial.bmp').getAs('image/png');
}
function inkPhoto_(source){
  const b=Uint8Array.from(source),view=new DataView(b.buffer);
  if(b.length<54||b[0]!==66||b[1]!==77||view.getUint32(14,true)<40)return null;
  const w=view.getInt32(18,true),rawHeight=view.getInt32(22,true),h=Math.abs(rawHeight);
  const bits=view.getUint16(28,true),offset=view.getUint32(10,true),stride=Math.ceil(w*bits/32)*4;
  if(![24,32].includes(bits)||view.getUint32(30,true)!==0||w<=0||!h||offset<54||offset+stride*h>b.length)return null;
  const scale=Math.min(1,1600/Math.max(w,h)),image=bitmap_(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
  // Split-tone print with warm highlights and cool shadows. Retain local detail and source composition.
  const stops=[[15,30,52],[48,79,103],[127,147,139],[215,179,117],[255,238,195]];
  const samples=Array.from({length:256},(_,l)=>{
    const tone=Math.pow(l/255,.87)*4,left=Math.min(3,Math.floor(tone)),part=tone-left;
    return stops[left].map((v,i)=>Math.round(v+(stops[left+1][i]-v)*part));
  });
  for(let y=0;y<image.h;y++){
    const sy=Math.min(h-1,Math.floor((y+.5)*h/image.h));
    const srcRow=offset+(rawHeight>0?h-1-sy:sy)*stride;
    let out=54+(image.h-1-y)*image.stride;
    for(let x=0;x<image.w;x++,out+=3){
      const sx=Math.min(w-1,Math.floor((x+.5)*w/image.w)),pos=srcRow+sx*(bits/8);
      const l=Math.round(.2126*b[pos+2]+.7152*b[pos+1]+.0722*b[pos]);
      const tone=samples[l];
      image.bytes[out]=tone[2];image.bytes[out+1]=tone[1];image.bytes[out+2]=tone[0];
    }
  }
  return image;
}
function savePhotos_(folder,pick,photos){
  const edited=[];
  for(const [i,item] of photos.entries()){
    const name='기사 재가공-'+PHOTO_POLICY_+'-'+pick.id+'-'+(i+1)+'.png';
    let f=file_(folder,name);
    if(!f){
      let png;
      try{
        const bitmap=inkPhoto_(item.blob.getAs('image/bmp').getBytes());
        if(!bitmap)continue;
        png=bitmapPng_(bitmap).setName(name);
      }catch(e){continue;} // Invalid or unsupported image; the renderer draws the story instead.
      f=folder.createFile(png);
    }
    const {origin,url,kind}=item.source;
    edited.push({id:f.getId(),origin,url,kind,treatment:PHOTO_POLICY_});
  }
  return edited;
}
function editorialSceneBitmap_(scene){
  const scale=1.5,image=bitmap_(1440,960);
  function rgb(hex){const n=parseInt(hex.slice(1),16);return [n>>16,n>>8&255,n&255];}
  function scan(y,left,right,color){
    if(y<0||y>=image.h)return;
    const start=Math.max(0,Math.ceil(left)),end=Math.min(image.w-1,Math.floor(right));
    let i=54+(image.h-1-y)*image.stride+start*3;
    for(let x=start;x<=end;x++,i+=3){
      image.bytes[i]=color[2];image.bytes[i+1]=color[1];image.bytes[i+2]=color[0];
    }
  }
  function polygon(points,color){
    const pts=points.map(([x,y])=>[x*scale,y*scale]);
    const ys=pts.map(p=>p[1]),start=Math.max(0,Math.floor(Math.min(...ys))),end=Math.min(image.h-1,Math.ceil(Math.max(...ys)));
    for(let row=start;row<=end;row++){
      const crosses=[],y=row+.5;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const [x0,y0]=pts[j],[x1,y1]=pts[i];
        if((y0<=y&&y1>y)||(y1<=y&&y0>y))crosses.push(x0+(y-y0)*(x1-x0)/(y1-y0));
      }
      crosses.sort((a,b)=>a-b);
      for(let k=0;k+1<crosses.length;k+=2)scan(row,crosses[k]-.5,crosses[k+1]-.5,color);
    }
  }
  const bg=rgb(scene.background);
  for(let y=0;y<image.h;y++)scan(y,0,image.w-1,bg);
  for(const [kind,hex,...p] of scene.primitives){
    const ink=rgb(hex);
    if(kind==='polygon')polygon(p[0],ink);
    if(kind==='ellipse'){
      const [cx,cy,rx,ry]=p.map(n=>n*scale);
      if(rx<=0||ry<=0)continue;
      for(let y=Math.max(0,Math.ceil(cy-ry));y<=Math.min(image.h-1,Math.floor(cy+ry));y++){
        const dx=rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2));scan(y,cx-dx,cx+dx,ink);
      }
    }
    if(kind==='line'){
      const [x0,y0,x1,y1,weight]=p,dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy);
      if(!len)continue;
      const sx=-dy/len*weight/2,sy=dx/len*weight/2;
      polygon([[x0+sx,y0+sy],[x1+sx,y1+sy],[x1-sx,y1-sy],[x0-sx,y0-sy]],ink);
    }
  }
  return image;
}
