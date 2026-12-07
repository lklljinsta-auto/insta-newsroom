const service='https://script.google.com/macros/s/AKfycbx-tFCNPrKBTypFOe9UT2jQAC4Ncc9qrH7OEOOlFVDgmo0ASaOYblTB1MZ9qQJiNWqw/exec';
export const home='https://lklljinsta-auto.github.io/insta-newsroom/';
const githubOrigin=new URL(home).origin;
export const otherGoogleAccount='https://accounts.google.com/AddSession?hl=ko&continue='+encodeURIComponent(service+'?choose=1');
export const chooseAccount='https://accounts.google.com/AccountChooser?hl=ko&continue='+encodeURIComponent(service);
declare const google:any;
const native=typeof google!=='undefined' && !!google.script?.run;
const allowed=new Set(['dashboard','accounts','card','collect','configure','templateScan','templateSave']);
type Envelope={type:string;channel:string;seq?:number;method?:string;email?:string;params?:any;value?:any;error?:string};
type Peer={window:Window;origin:string;channel:string;container:Window};
let email:string|null=null,seq=0,peer:Peer|null=null;
let sessionVersion=0;
let googleOwner=native?(document.getElementById('root')?.dataset.googleOwner||''):'';
const ownerListeners=new Set<(owner:string)=>void>();
function updateOwner(owner:string){
  googleOwner=owner;
  for(const listener of ownerListeners)listener(owner);
}
export function watchGoogleOwner(listener:(owner:string)=>void){
  ownerListeners.add(listener);listener(googleOwner);
  return ()=>{ownerListeners.delete(listener);};
}
let connection:Promise<Peer>|null=null;
let cancelConnection:(()=>void)|null=null;
const pending=new Map<number,{ok:(v:any)=>void,bad:(e:Error)=>void,timer:number}>();
function inGoogle(method:string,owner:string|null,params:any) {
  return new Promise((resolve,reject)=>{
    const g=google.script.run.withSuccessHandler(resolve).withFailureHandler((e:any)=>reject(Error(e.message||'Drive 요청 실패')));
    if(method==='open')g.openWorkspace(owner,params.view);
    else if(allowed.has(method))g.deskAction(owner,method,params);
    else reject(Error('지원하지 않는 작업입니다.'));
  });
}
function isGoogle(origin:string){return /^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/.test(origin);}
function receiveResult(event:MessageEvent){
  const m=event.data as Envelope;
  if(!peer||event.origin!==peer.origin||event.source!==peer.window||!m||m.channel!==peer.channel||m.type!=='desk-result'||!Number.isSafeInteger(m.seq))return;
  const n=m.seq!,call=pending.get(n);if(!call)return;
  pending.delete(n);clearTimeout(call.timer);if(m.error)call.bad(Error(m.error));else call.ok(m.value);
}
if(!native)window.addEventListener('message',receiveResult);
function attach(channel:string,container:Window,timeout:number,dispose:()=>void,onTimeout?:()=>void){
  const result=new Promise<Peer>((ok,bad)=>{
    function release(){clearTimeout(timer);window.removeEventListener('message',ready);}
    function fail(){release();dispose();connection=null;cancelConnection=null;bad(Error('사용할 Google 계정으로 로그인하세요.'));}
    function ready(event:MessageEvent){
      if(!isGoogle(event.origin)||!event.source||event.data?.type!=='desk-ready'||event.data.channel!==channel)return;
      const w=event.source as Window;
      // The nonce binds the otherwise opaque Google sandbox to this specific request.
      release();if(typeof event.data.email==='string')updateOwner(event.data.email);
      peer={window:w,origin:event.origin,channel,container};cancelConnection=null;ok(peer);
    }
    const timer=window.setTimeout(()=>{fail();onTimeout?.();},timeout);
    window.addEventListener('message',ready);cancelConnection=fail;
  });
  connection=result;return result;
}
function connect(){
  if(peer&&!peer.container.closed)return Promise.resolve(peer);
  if(peer){peer=null;connection=null;}
  if(connection)return connection;
  if(location.origin!==githubOrigin||window!==window.top)return Promise.reject(Error('GitHub에서 뉴스룸을 열어 주세요.'));
  // Remember only the browser's working connection method, never an account or its data.
  const firstPartyUntil='newsroom.firstPartyUntil';
  try{
    if(Number(localStorage.getItem(firstPartyUntil))>Date.now()){
      location.replace(service+location.hash);
      return new Promise<Peer>(()=>{});
    }
  }catch{/* Storage can be disabled in private browsing. */}
  const channel=crypto.randomUUID(),frame=document.createElement('iframe');
  frame.hidden=true;frame.title='개인 Google Drive 연결';frame.referrerPolicy='no-referrer';
  frame.src=service+'?bridge='+channel;document.body.append(frame);
  return attach(channel,frame.contentWindow!,4000,()=>frame.remove(),()=>{
    // Only skip the embedded attempt for a day, in case browser settings change.
    try{localStorage.setItem(firstPartyUntil,String(Date.now()+86400000));}catch{}
    location.replace(service+location.hash);
  });
}
// Open Google in a first-party context when the browser blocks embedded sign-in.
export function signIn(add=false):Promise<void>{
  sessionVersion++;composerCache=null;composerLoad=null;updateOwner('');
  const dest=add?otherGoogleAccount:service;
  if(native||location.origin!==githubOrigin){window.open(dest,'_top');return new Promise(()=>{});}
  cancelConnection?.();peer=null;email=null;
  const channel=crypto.randomUUID(),landing=service+'?deskLogin='+channel;
  const url=add?'https://accounts.google.com/AddSession?hl=ko&continue='+encodeURIComponent(landing):landing;
  const popup=window.open(url,'_blank','popup,width=550,height=650');
  if(!popup){location.assign(dest);return new Promise(()=>{});}
  return attach(channel,popup,150000,()=>{}).then(()=>{try{window.focus();}catch{}});
}
export function startGoogleSession(render:()=>void){
  if(!native){render();return;}
  let opener:Window|null=null;
  try{opener=window.top?.opener||null;}catch{}
  if(!opener){render();return;}
  const receiver=opener;
  google.script.url.getLocation((location:any)=>{
    const channel=location.parameter?.deskLogin;
    if(typeof channel!=='string'||!/^[a-f0-9-]{36}$/.test(channel)){render();return;}
    const send=(m:object)=>receiver.postMessage({...m,channel},githubOrigin);
    let accepted=false;
    window.addEventListener('message',async(event:MessageEvent)=>{
      const m=event.data;
      if(event.origin!==githubOrigin||event.source!==receiver||!m||m.channel!==channel||m.type!=='desk-call'||!Number.isSafeInteger(m.seq)||!(m.method==='open'||allowed.has(m.method)))return;
      accepted=true;
      const root=document.getElementById('root')!;
      if(!root.childNodes.length){
        root.className='signin';
        const message=document.createElement('p');message.textContent='개인 Drive를 연결했습니다. GitHub 뉴스룸에서 계속할 수 있습니다.';
        const back=document.createElement('button');back.className='primary';back.textContent='뉴스룸으로 돌아가기';back.onclick=()=>receiver.focus();root.append(message,back);
      }
      try{const value=await inGoogle(m.method,m.email||null,m.params||{});send({type:'desk-result',seq:m.seq,value});}
      catch{send({type:'desk-result',seq:m.seq,error:'개인 Drive 요청을 완료할 수 없습니다. 계정과 파일 상태를 확인하세요.'});}
    });
    send({type:'desk-ready',email:googleOwner});
    window.setTimeout(()=>{if(!accepted)render();},3500);
  });
}
export async function rpc(method:string,params:any={}):Promise<any>{
  if(native)return inGoogle(method,email,params);
  const p=await connect(),n=++seq;
  return new Promise((ok,bad)=>{
    const timer=window.setTimeout(()=>{pending.delete(n);bad(Error('Drive 응답 시간이 지났습니다. 다시 확인하세요.'));},method==='collect'?350000:110000);
    pending.set(n,{ok,bad,timer});p.window.postMessage({type:'desk-call',channel:p.channel,seq:n,method,email,params},p.origin);
  });
}
export function initialDesk(){
  if(!native||!googleOwner)return null;
  const node=document.getElementById('newsroom-entry');
  if(!node)return null;
  try{
    const value=JSON.parse(node.textContent||'null');
    if(!value?.snapshot||value.email!==googleOwner)return null;
    email=value.email;return value;
  }catch{return null;}
}
let composerCache:{value:any;time:number}|null=null;
let composerLoad:Promise<any>|null=null;
export function rememberComposer(d:any){if(d?.email===email)composerCache={value:d,time:Date.now()};}
export function openComposer(force=false){
  if(!force&&composerCache&&composerCache.value.email===googleOwner&&Date.now()-composerCache.time<45000)return Promise.resolve(composerCache.value);
  if(composerLoad)return composerLoad;
  const work=fetchComposer().then(d=>{rememberComposer(d);return d;});
  composerLoad=work;work.finally(()=>{if(composerLoad===work)composerLoad=null;}).catch(()=>{});
  return work;
}
async function fetchComposer(){
  const version=sessionVersion;
  const d=await rpc('open',{view:'composer'});
  if(version!==sessionVersion||!d?.email||(googleOwner&&googleOwner!==d.email))throw Error('Google 계정이 바뀌었습니다. 다시 로그인하세요.');
  email=d.email;updateOwner(d.email);return d;
}
export async function openDesk(view:'startup'|'refresh'='startup'){
  const version=sessionVersion;
  const d=await rpc('open',{view});
  if(version!==sessionVersion)throw Error('Google 계정이 바뀌었습니다.');if(!d?.email||!d.snapshot)throw Error('Google Drive 연결 버전을 확인하세요.');
  email=d.email;updateOwner(email!);return d;
}
