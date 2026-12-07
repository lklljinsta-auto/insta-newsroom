const service='https://script.google.com/macros/s/AKfycbx-tFCNPrKBTypFOe9UT2jQAC4Ncc9qrH7OEOOlFVDgmo0ASaOYblTB1MZ9qQJiNWqw/exec';
export const home='https://lklljinsta-auto.github.io/insta-newsroom/';
export const otherGoogleAccount='https://accounts.google.com/AddSession?hl=ko&continue='+encodeURIComponent(service+'?choose=1');
export const chooseAccount='https://accounts.google.com/AccountChooser?hl=ko&continue='+encodeURIComponent(service);
declare const google:any;
const native=typeof google!=='undefined' && !!google.script?.run;
let email:string|null=null, channel='', seq=0, origin='';
let source:Window|null=null;
let openBridge: Promise<void>|null=null;
const pending=new Map<number,{ok:(v:any)=>void,bad:(e:Error)=>void,timer:number}>();
function connect(){
  if(native||source)return Promise.resolve();
  if(openBridge)return openBridge;
  openBridge=new Promise<void>((ok,bad)=>{
    if(location.origin!==new URL(home).origin||window!==window.top){bad(Error('GitHub에서 뉴스룸을 열어 주세요.'));return;}
    channel=crypto.randomUUID();
    const frame=document.createElement('iframe');
    frame.hidden=true;frame.title='개인 Google Drive 연결';frame.referrerPolicy='no-referrer';
    const timer=window.setTimeout(()=>{
      if(source)return;window.removeEventListener('message',receive);frame.remove();openBridge=null;
      bad(Error('사용할 Google 계정을 선택하세요.'));
    },15000);
    function receive(event:MessageEvent){
      const m=event.data;
      if(!m||m.channel!==channel||!/^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/.test(event.origin))return;
      if(m.type==='desk-ready'&&!source){
        source=event.source as Window;origin=event.origin;window.clearTimeout(timer);ok();return;
      }
      if(event.source!==source||m.type!=='desk-result')return;
      const call=pending.get(m.seq);if(!call)return;
      pending.delete(m.seq);clearTimeout(call.timer);
      if(m.error)call.bad(Error(m.error));else call.ok(m.value);
    }
    window.addEventListener('message',receive);frame.src=service+'?bridge='+encodeURIComponent(channel);
    document.body.append(frame);
  });
  return openBridge;
}
export async function rpc(method:string,params:any={}):Promise<any>{
  await connect();
  if(native)return new Promise((ok,bad)=>{
    const g=google.script.run.withSuccessHandler(ok).withFailureHandler((e:any)=>bad(Error(e.message||'Drive 읽기 실패')));
    if(method==='open')g.openWorkspace(email);else g.deskAction(email,method,params);
  });
  const n=++seq;
  return new Promise((ok,bad)=>{
    const timer=window.setTimeout(()=>{pending.delete(n);bad(Error('응답 시간이 지났습니다. Drive에서 처리 결과를 다시 확인하세요.'));},method==='collect'?350000:100000);
    pending.set(n,{ok,bad,timer});source!.postMessage({type:'desk-call',channel,seq:n,method,email,params},origin);
  });
}
export async function openDesk(){
  const d=await rpc('open');
  if(!d?.email||!d.snapshot)throw Error('Google Drive 연결 버전을 확인하세요.');
  email=d.email;return d;
}
