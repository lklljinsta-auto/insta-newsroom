import {useEffect,useState} from 'react';
import {Folder,Images,Link2,Cpu} from 'lucide-react';
import InstagramConnectionGuide from './instagram-connection-guide';
import {rpc} from './drive';
import ApiRegistration from './ApiRegistration';
type Owner={data:any;refresh:()=>Promise<void>};
const names:Record<string,string>={openrouter:'OpenRouter',gemini:'Google Gemini',groq:'Groq',chatgpt:'ChatGPT'};
function useSave(refresh:Owner['refresh']){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function save(method:string,p:any){
    if(busy)return;setBusy(true);setMessage('');
    try{await rpc(method,p);await refresh();setMessage('내 Drive에 저장했습니다.');}
    catch(e:any){setMessage(e.message);}finally{setBusy(false);}
  }
  return {busy,message,save};
}
function Out({url,children}:{url:string;children:any}){return <a href={url} target="_blank" rel="noopener noreferrer" className="sheet-link">{children} ↗</a>}
function Notice({value}:{value:string}){return value?<p className="notice" role="status">{value}</p>:null}
export function StoragePanel({data:d,refresh}:Owner){
  const s=d.templateSettings||{},initial=s.folder?'https://drive.google.com/drive/folders/'+s.folder:'';
  const [path,setPath]=useState(initial),[scanned,setScanned]=useState(initial),[info,setInfo]=useState(d.templates||{}),[cover,setCover]=useState(s.cover||'');
  const [checking,setChecking]=useState(false),[error,setError]=useState(''),[confirmed,setConfirmed]=useState(false);
  const {busy,message,save}=useSave(refresh);
  async function scan(){setChecking(true);setError('');try{const result=await rpc('templateScan',{path});setInfo(result);setScanned(path);setCover('');}catch(e:any){setError(e.message);}finally{setChecking(false);}}
  const opts=(v:string,set:(x:string)=>void)=><select value={v} onChange={e=>set(e.target.value)}><option value="">자동 선택</option><option value="default">기본 포토 매거진</option>{(info.files||[]).map((f:any)=><option key={f.id} value={f.id}>{f.name}</option>)}</select>;
  return <div className="desk-panels"><section className="panel"><div className="panel-head"><h2>내 드라이브 / 인스타 자동 뉴스룸</h2><Folder size={20}/></div><div className="desk-fields"><Out url={d.root}>내 뉴스룸 폴더 열기</Out>
  <table className="data-table"><thead><tr><th>자료</th><th>Drive 저장 위치</th></tr></thead><tbody>{[['X 수집 현황',d.runs,'수집 시트 · 수집 회차'],['X 선정 기록',d.picks,'수집 시트 · 선정 기록'],['X 수집 계정',d.accounts,'수집 시트 · 수집 계정'],['카드 원고·JPEG·게시 기록',d.cards,'카드뉴스'],['제작 프롬프트·이미지',d.promptFolder,'프롬프트'],['AI·인스타 계정 설정',d.settingsFolder,'설정']].map(([k,u,t])=><tr key={k}><td>{k}</td><td><Out url={u}>{t}</Out></td></tr>)}</tbody></table><Out url={d.prompt}>제작 지침 편집</Out></div></section>
  <section className="panel"><div className="panel-head"><h2>카드뉴스 템플릿</h2></div><form className="desk-fields" onSubmit={e=>{e.preventDefault();void save('templateSave',{folder:path,cover:path===scanned?cover:'',body:'default',format:'reference'});}}>
  <label>내 드라이브 템플릿 폴더<input value={path} onChange={e=>setPath(e.target.value)} placeholder="폴더 주소 또는 내 드라이브/폴더/하위 폴더"/></label><div><button type="button" className="secondary" disabled={checking||busy} onClick={scan}>폴더 불러오기</button> {info.url&&<Out url={info.url}>폴더 열기</Out>}</div>
  <p>{error||info.error||d.templateError||((info.files||[]).length?'찾은 이미지 '+info.files.length+'개':'이미지가 없어 기본 포토 매거진를 사용합니다.')}</p>
  <label>표지 명암에 참고할 이미지{opts(cover,setCover)}</label>

  <button className="primary" disabled={busy||checking}>템플릿 설정 저장</button></form></section>
  {d.legacy&&<details className="panel"><summary className="panel-head">기존 타이머 관리</summary><div className="desk-fields"><p>개인 Drive 타이머로 전환할 때 기존 수집 타이머를 먼저 중지하세요.</p><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> 기존 타이머를 중지했습니다.</label><button className="secondary" disabled={!confirmed||busy} onClick={()=>save('configure',{action:'cutover',legacyStopped:true})}>개인 Drive 타이머로 전환</button></div></details>}<Notice value={message}/></div>;
}
export function AiPanel({data:d,refresh}:Owner){
  const choices:Record<string,string[]> = d.choices || {};
  const services=[...new Set(['chatgpt',...Object.keys(choices),...(d.archived?.registered||[])])] as string[];
  const [confirm,setConfirm]=useState(''); const [working,setWorking]=useState(false),[result,setResult]=useState('');
  const legacyEntry=(k:string)=>d.archived?.services?.find((s:any)=>s?.provider===k);
  const label=(k:string)=>d.customAi?.[k]?.label||legacyEntry(k)?.label||names[k]||k;
  async function remove(k:string){setWorking(true);setResult('');try{await rpc('configure',{action:'aiDelete',provider:k});await refresh();setConfirm('');setResult(label(k)+' API를 삭제했습니다.');if(provider===k)choose('chatgpt');}catch(e:any){setResult(e.message);}finally{setWorking(false);}}
  async function add(input:any){const {apiKey,...entry}=input;await rpc('configure',{action:'aiAdd',...entry,key:apiKey});await refresh();}
  const [provider,setProvider]=useState<string>(d.primary||'openrouter');
  const [model,setModel]=useState(d.models?.[provider]||choices[provider]?.[0]||'');
  const [key,setKey]=useState(''),[free,setFree]=useState(false);
  const {busy,message,save}=useSave(refresh),prior=d.archived;
  const scheduled=provider==='chatgpt';
  const timerSettings='https://newspick-desk.amazingrosemary3.chatgpt.site/settings/production-ai';
  function choose(k:string){
    setProvider(k);setModel(d.models?.[k]||choices[k]?.[0]||'');setKey('');setFree(false);
  }
  return <div className="desk-panels"><section className="panel"><div className="panel-head"><h2>AI 서비스 목록</h2><Cpu size={19}/></div><div className="desk-fields">
  {d.legacy&&prior?.provider&&<p>기존 타이머에 적용 중 · {label(prior.provider)} · {prior.provider==='chatgpt'?'예약 작업':prior.model}</p>}
  <table className="data-table"><thead><tr><th>서비스</th><th>등록 상태</th><th>모델</th><th>관리</th></tr></thead><tbody>
  {services.map(k=><tr key={k}><td>{label(k)}</td><td>{k==='chatgpt'?'API 키 불필요':d.registered.includes(k)?'등록됨':prior?.registered?.includes(k)?'기존 타이머에 등록됨':'미등록'}</td>
  <td>{k==='chatgpt'?'내 ChatGPT 예약 작업':d.models?.[k]||legacyEntry(k)?.model||(prior?.provider===k?prior.model:'—')}</td><td>{d.registered.includes(k)&&<button type="button" className="secondary" onClick={()=>{setConfirm(k);setResult('');}}>API 삭제</button>}
  {d.legacy&&prior?.registered?.includes(k)&&<Out url={timerSettings+'?remove='+encodeURIComponent(k)}>기존 타이머 API 삭제</Out>}</td></tr>)}</tbody></table>
  {confirm&&<div role="group" aria-label="삭제 확인"><p>{label(confirm)} API를 이 뉴스룸에서 삭제할까요?</p><button type="button" className="secondary" disabled={working} onClick={()=>remove(confirm)}>삭제 확인</button> <button type="button" disabled={working} onClick={()=>setConfirm('')}>취소</button></div>}
  <Notice value={result}/>{d.legacy&&<><Out url={timerSettings+'?add=1'}>기존 타이머에 다른 AI 추가</Out><Out url={timerSettings}>기존 타이머 AI 설정</Out></>}</div></section>
  {!d.legacy&&<ApiRegistration save={add}/>}<section className="panel"><div className="panel-head"><h2>원고 제작 AI</h2></div><form className="desk-fields" onSubmit={e=>{e.preventDefault();if(scheduled)return;void save('configure',{action:'ai',provider,model,key,free});setKey('');}}>
  <label>서비스<select value={provider} onChange={e=>choose(e.target.value)}>{services.filter(k=>k==='chatgpt'||!!choices[k]).map(k=><option key={k} value={k}>{label(k)}</option>)}</select></label>
  {scheduled?<><p>ChatGPT는 본인 계정의 예약 작업에서 원고를 작성합니다. 15분 타이머가 즉시 호출하는 모델은 등록한 무료 API입니다.</p>
  {d.legacy?<Out url={timerSettings+'?mode=chatgpt'}>ChatGPT 예약 작업 선택</Out>:<a className="sheet-link" href="https://chatgpt.com/schedules" target="_blank" rel="noopener noreferrer">내 ChatGPT 예약 작업 열기</a>}</>:<>
  <label>무료 모델<select value={model} onChange={e=>setModel(e.target.value)}>{(choices[provider]||[]).map((m:string)=><option key={m}>{m}</option>)}</select></label>
  {!d.customAi?.[provider]&&<><label>API 키<input type="password" autoComplete="new-password" value={key} onChange={e=>setKey(e.target.value)} placeholder="새로 등록하거나 교체할 때 입력"/></label><label><input type="checkbox" checked={free} onChange={e=>setFree(e.target.checked)}/> 유료 결제가 비활성화된 무료 계정의 키입니다.</label></>}
  {d.legacy&&<p>여기에 저장한 설정은 개인 Drive 타이머에서 사용합니다.</p>}
  <button className="primary" disabled={busy}>설정 저장</button></>}</form></section><Notice value={message}/></div>;
}
export function AccountPanel({data:d,refresh}:Owner){
  const [name,setName]=useState(''),[login,setLogin]=useState('unified'),[token,setToken]=useState('');const {busy,message,save}=useSave(refresh);
  const [profile,setProfile]=useState<any>(null);
  useEffect(()=>{
    let closed=false,loading=false;
    setProfile(null);
    async function check(){
      if(loading||document.visibilityState==='hidden')return;
      loading=true;
      try{
        const value=await rpc('open',{view:'instagram'});
        if(!closed&&value.email===d.email)setProfile(value);
      }catch{/* Keep the last confirmed name while the user's Drive is unavailable. */}
      finally{loading=false;}
    }
    void check();
    const timer=window.setInterval(check,60000);
    document.addEventListener('visibilitychange',check);
    return ()=>{closed=true;clearInterval(timer);document.removeEventListener('visibilitychange',check);};
  },[d.email,d.legacy,d.instagram,d.archived?.instagram]);
  const names=profile?.email===d.email&&profile.legacy===d.legacy?profile:d;
  const active=d.legacy?names.archived?.instagram:names.instagram;
  return <div className="desk-panels"><div className="connection-layout"><section className="panel"><div className="panel-head"><h2>인스타그램 계정</h2><Link2 size={19}/></div>
  <form className="desk-fields" onSubmit={e=>{e.preventDefault();void save('configure',{action:'instagram',username:name,token,login});setToken('');}}>
  <strong>{active?'연결된 게시 계정 · @'+active:'연결된 게시 계정 없음'}</strong>{d.legacy&&names.instagram&&<p>개인 Drive 타이머에 연결 · @{names.instagram}</p>}
  <label>인스타그램 사용자 이름<input value={name} required onChange={e=>setName(e.target.value)}/></label><label>Meta에서 토큰을 발급한 화면<select value={login} onChange={e=>setLogin(e.target.value)}><option value="unified">API setup with Unified login</option><option value="instagram">API setup with Instagram login</option></select></label>
  <label>액세스 토큰<input type="password" autoComplete="new-password" required value={token} onChange={e=>setToken(e.target.value)}/></label><button className="primary" disabled={busy}>계정 연결</button></form></section>
  <section className="panel"><div className="panel-head"><h2>인스타 자동 게시</h2></div><div className="desk-fields"><strong>{(d.legacy?d.archived?.auto:d.auto)?'자동 게시 중':'자동 게시 중지'}</strong>{d.legacy?<p>기존 타이머 사용 중 · 전환 설정은 내 Google Drive에서 열 수 있습니다.</p>:<button className="secondary" disabled={busy||!d.instagram} onClick={()=>save('configure',{action:'auto',enabled:!d.auto})}>{d.auto?'자동 게시 중지':'자동 게시 시작'}</button>}</div></section></div>
  <Notice value={message}/><InstagramConnectionGuide connected={!!active} showPanelLink={false}/></div>;
}
export function createCardReader(){
  const entries=new Map<string,{until:number,request:Promise<any>}>();
  return (pick:any,page?:number)=>{
    const key=pick.slot+'/'+pick.id+'/'+(page||0),entry=entries.get(key);
    if(entry&&entry.until>Date.now())return entry.request;
    const request=rpc('card',{id:pick.id,slot:pick.slot,page}).catch(e=>{
      if(entries.get(key)?.request===request)entries.delete(key);
      throw e;
    });
    entries.set(key,{until:Date.now()+60000,request});
    if(entries.size>24)entries.delete(entries.keys().next().value!);
    return request;
  };
}
function cardState(value:string){
  const labels:Record<string,string>={published:'인스타 게시 완료',publishing:'인스타 게시 중',waiting:'제작·게시 대기',draft:'원고 준비',waiting_ai:'AI 원고 제작 대기',delivery_pending:'인스타 전달 대기',ready:'카드 제작 완료',artwork:'카드 제작 완료'};
  return labels[value]||value;
}
export function CardsPanel({picks,accounts,initial,data,connect,read,journal:events}:any){
  const [selected,setSelected]=useState(initial||null);
  const pick=picks.find((p:any)=>p.id===selected)||picks[0],id=pick?.id,slot=pick?.slot;
  const [result,setResult]=useState<any>(null),[page,setPage]=useState(1),[next,setNext]=useState<any>(null);
  const journal=events?.[slot+'/'+id]||'';
  useEffect(()=>{
    if(!id)return;
    let alive=true;
    setPage(1);
    const check=()=>read(pick).then((card:any)=>{if(alive)setResult({id,slot,card});},(e:any)=>{if(alive)setResult({id,slot,error:e.message});});
    void check();
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void check();},60000);
    return ()=>{alive=false;clearInterval(timer);};
  },[id,slot,read]);
  const current=result?.id===id&&result?.slot===slot?result:null,card=current?.card;
  useEffect(()=>{
    if(!id||!card||page<2||page>card.count)return;
    let alive=true;
    read(pick,page).then((img:string)=>{if(alive)setNext({id,slot,page,img});},(e:any)=>{if(alive)setNext({id,slot,page,error:e.message});});
    return ()=>{alive=false;};
  },[id,slot,card,page,read]);
  const actual=next?.id===id&&next?.slot===slot&&next?.page===page?next:null,img=page===1?card?.preview:actual?.img;
  const state=card?.permalink?'인스타 게시 완료':journal?cardState(journal):cardState(card?.status||'선정 완료');
  return <div className="desk-panels"><div className="pub-topline"><span>{(data.legacy?data.archived?.instagram:data.instagram)?'@'+(data.legacy?data.archived.instagram:data.instagram):'게시 계정 미연결'}</span><button onClick={connect}>인스타 계정 연동</button></div><div className="ai-grid"><section className="panel"><div className="panel-head"><h2>제작 목록</h2></div><div className="desk-picks">{picks.map((p:any)=><button key={p.id} onMouseEnter={()=>void read(p).catch(()=>{})} onFocus={()=>void read(p).catch(()=>{})} className={id===p.id?'active':''} onClick={()=>setSelected(p.id)}><strong>{p.text.replace(/https?:\/\/\S+/g,'').split('\n')[0]}</strong><small>{accounts.find((a:any)=>a.handle===p.handle)?.name||'@'+p.handle} · {p.views.toLocaleString('ko-KR')}회</small></button>)}{!picks.length&&<p className="empty">선정된 게시물이 없습니다.</p>}</div></section>
  <section className="panel"><div className="panel-head"><h2>카드뉴스 미리보기</h2><Images size={19}/></div><div className="desk-fields">{id&&<strong>{state}</strong>}{current?.error&&<p role="alert">{current.error}</p>}
  {card&&<>{card.note&&card.note!==journal&&<p>{card.note}</p>}{img&&<img className="desk-card" src={img} alt={'카드뉴스 '+page+'장'}/>}
  {actual?.error&&<p role="status">{actual.error}</p>}{!card.count&&journal==='published'&&<p>인스타 게시가 완료됐습니다. Drive에 보관된 JPEG는 아직 확인되지 않았습니다.</p>}{card.count>1&&<div><button disabled={page<=1} onClick={()=>setPage(page-1)}>‹ 이전</button> {page} / {card.count} <button disabled={page>=card.count} onClick={()=>setPage(page+1)}>다음 ›</button></div>}
  {card.slides?.map((s:any,i:number)=><details key={i}><summary>{i+1}장 · {s.title}</summary><p>{s.body}</p></details>)}{card.caption&&<><strong>인스타그램 캡션</strong><p className="desk-copy">{card.caption}</p></>}
  {card.folder&&<Out url={card.folder}>Drive에서 원본 보기</Out>}{card.permalink&&<Out url={card.permalink}>인스타그램 게시물 열기</Out>}</>}</div></section></div></div>;
}
