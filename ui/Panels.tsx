import {useEffect,useState} from 'react';
import {Folder,Images,Link2,Cpu} from 'lucide-react';
import InstagramConnectionGuide from './instagram-connection-guide';
import {rpc} from './drive';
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
  const [path,setPath]=useState(initial),[scanned,setScanned]=useState(initial),[info,setInfo]=useState(d.templates||{}),[cover,setCover]=useState(s.cover||''),[body,setBody]=useState(s.body||''),[format,setFormat]=useState(s.format||'auto');
  const [checking,setChecking]=useState(false),[error,setError]=useState(''),[confirmed,setConfirmed]=useState(false);
  const {busy,message,save}=useSave(refresh);
  async function scan(){setChecking(true);setError('');try{const result=await rpc('templateScan',{path});setInfo(result);setScanned(path);setCover('');setBody('');}catch(e:any){setError(e.message);}finally{setChecking(false);}}
  const opts=(v:string,set:(x:string)=>void)=><select value={v} onChange={e=>set(e.target.value)}><option value="">자동 선택</option><option value="default">기본 FLASH REPORT</option>{(info.files||[]).map((f:any)=><option key={f.id} value={f.id}>{f.name}</option>)}</select>;
  return <div className="desk-panels"><section className="panel"><div className="panel-head"><h2>내 드라이브 / 인스타 자동 뉴스룸</h2><Folder size={20}/></div><div className="desk-fields"><Out url={d.root}>내 뉴스룸 폴더 열기</Out>
  <table className="data-table"><thead><tr><th>자료</th><th>Drive 저장 위치</th></tr></thead><tbody>{[['X 수집 현황',d.runs,'수집 시트 · 수집 회차'],['X 선정 기록',d.picks,'수집 시트 · 선정 기록'],['X 수집 계정',d.accounts,'수집 시트 · 수집 계정'],['카드 원고·JPEG·게시 기록',d.cards,'카드뉴스'],['제작 프롬프트·이미지',d.promptFolder,'프롬프트'],['AI·인스타 계정 설정',d.settingsFolder,'설정']].map(([k,u,t])=><tr key={k}><td>{k}</td><td><Out url={u}>{t}</Out></td></tr>)}</tbody></table><Out url={d.prompt}>제작 지침 편집</Out></div></section>
  <section className="panel"><div className="panel-head"><h2>카드뉴스 템플릿</h2></div><form className="desk-fields" onSubmit={e=>{e.preventDefault();void save('templateSave',{folder:path,cover:path===scanned?cover:'',body:path===scanned?body:'',format});}}>
  <label>내 드라이브 템플릿 폴더<input value={path} onChange={e=>setPath(e.target.value)} placeholder="폴더 주소 또는 내 드라이브/폴더/하위 폴더"/></label><div><button type="button" className="secondary" disabled={checking||busy} onClick={scan}>폴더 불러오기</button> {info.url&&<Out url={info.url}>폴더 열기</Out>}</div>
  <p>{error||info.error||d.templateError||((info.files||[]).length?'찾은 이미지 '+info.files.length+'개':'이미지가 없어 기본 FLASH REPORT를 사용합니다.')}</p>
  <label>표지 양식{opts(cover,setCover)}</label><label>본문 양식{opts(body,setBody)}</label>
  <label>이미지 적용 방식<select value={format} onChange={e=>setFormat(e.target.value)}><option value="auto">자동</option><option value="background">배경으로 사용</option><option value="reference">배치·색상 예시로 사용</option></select></label>
  <button className="primary" disabled={busy||checking}>템플릿 설정 저장</button></form></section>
  {d.legacy&&<details className="panel"><summary className="panel-head">기존 타이머 관리</summary><div className="desk-fields"><p>개인 Drive 타이머로 전환할 때 기존 수집 타이머를 먼저 중지하세요.</p><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> 기존 타이머를 중지했습니다.</label><button className="secondary" disabled={!confirmed||busy} onClick={()=>save('configure',{action:'cutover',legacyStopped:true})}>개인 Drive 타이머로 전환</button></div></details>}<Notice value={message}/></div>;
}
export function AiPanel({data:d,refresh}:Owner){
  const [provider,setProvider]=useState(d.primary),[model,setModel]=useState(d.models[d.primary]||d.choices[d.primary]?.[0]),[key,setKey]=useState(''),[free,setFree]=useState(false);
  const {busy,message,save}=useSave(refresh),prior=d.archived;
  return <div className="desk-panels"><section className="panel"><div className="panel-head"><h2>등록한 AI 서비스</h2><Cpu size={19}/></div><div className="desk-fields">
  {d.legacy&&prior?.provider&&<p>기존 타이머에 적용 중 · {names[prior.provider]||prior.provider} · {prior.model}</p>}
  <table className="data-table"><thead><tr><th>서비스</th><th>등록 상태</th><th>Drive 모델 설정</th></tr></thead><tbody>{Object.keys(d.choices).map(k=><tr key={k}><td>{names[k]}</td><td>{d.registered.includes(k)?'등록됨':prior?.registered?.includes(k)?'기존 타이머에 등록됨':'미등록'}</td><td>{d.models[k]||'—'}</td></tr>)}</tbody></table></div></section>
  <section className="panel"><div className="panel-head"><h2>원고 제작 AI</h2></div><form className="desk-fields" onSubmit={e=>{e.preventDefault();void save('configure',{action:'ai',provider,model,key,free});setKey('');}}>
  <label>서비스<select value={provider} onChange={e=>{const k=e.target.value;setProvider(k);setModel(d.models[k]||d.choices[k][0]);setKey('');setFree(false);}}>{Object.keys(d.choices).map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label>
  <label>무료 모델<select value={model} onChange={e=>setModel(e.target.value)}>{d.choices[provider].map((m:string)=><option key={m}>{m}</option>)}</select></label>
  <label>API 키<input type="password" autoComplete="new-password" value={key} onChange={e=>setKey(e.target.value)} placeholder="새로 등록하거나 교체할 때 입력"/></label><label><input type="checkbox" checked={free} onChange={e=>setFree(e.target.checked)}/> 유료 결제가 비활성화된 무료 계정의 키입니다.</label>
  {d.legacy&&<p>여기에 저장한 설정은 개인 Drive 타이머에서 사용합니다.</p>}
  <button className="primary" disabled={busy}>설정 저장</button></form></section><Notice value={message}/></div>;
}
export function AccountPanel({data:d,refresh}:Owner){
  const [name,setName]=useState(''),[login,setLogin]=useState('unified'),[token,setToken]=useState('');const {busy,message,save}=useSave(refresh);
  const active=d.legacy?d.archived?.instagram:d.instagram;
  return <div className="desk-panels"><div className="connection-layout"><section className="panel"><div className="panel-head"><h2>인스타그램 계정</h2><Link2 size={19}/></div>
  <form className="desk-fields" onSubmit={e=>{e.preventDefault();void save('configure',{action:'instagram',username:name,token,login});setToken('');}}>
  <strong>{active?'연결된 게시 계정 · @'+active:'연결된 게시 계정 없음'}</strong>{d.legacy&&d.instagram&&<p>개인 Drive 타이머에 연결 · @{d.instagram}</p>}
  <label>인스타그램 사용자 이름<input value={name} required onChange={e=>setName(e.target.value)}/></label><label>Meta에서 토큰을 발급한 화면<select value={login} onChange={e=>setLogin(e.target.value)}><option value="unified">API setup with Unified login</option><option value="instagram">API setup with Instagram login</option></select></label>
  <label>액세스 토큰<input type="password" autoComplete="new-password" required value={token} onChange={e=>setToken(e.target.value)}/></label><button className="primary" disabled={busy}>계정 연결</button></form></section>
  <section className="panel"><div className="panel-head"><h2>인스타 자동 게시</h2></div><div className="desk-fields"><strong>{(d.legacy?d.archived?.auto:d.auto)?'자동 게시 중':'자동 게시 중지'}</strong>{d.legacy?<p>기존 타이머 사용 중 · 전환 설정은 내 Google Drive에서 열 수 있습니다.</p>:<button className="secondary" disabled={busy||!d.instagram} onClick={()=>save('configure',{action:'auto',enabled:!d.auto})}>{d.auto?'자동 게시 중지':'자동 게시 시작'}</button>}</div></section></div>
  <Notice value={message}/><InstagramConnectionGuide connected={!!active} showPanelLink={false}/></div>;
}
export function CardsPanel({picks,accounts,initial,data,connect}:any){
  const [selected,setSelected]=useState(initial||null), id=selected||picks[0]?.id;
  const [card,setCard]=useState<any>(null),[page,setPage]=useState(1),[img,setImg]=useState(''),[err,setErr]=useState(''),[imgError,setImgError]=useState('');
  useEffect(()=>{let alive=true;setCard(null);setPage(1);setImg('');setErr('');if(id)rpc('card',{id}).then(c=>{if(alive)setCard(c);},e=>{if(alive)setErr(e.message);});return ()=>{alive=false;};},[id]);
  useEffect(()=>{let alive=true;setImg('');setImgError('');if(card?.count>=page)rpc('card',{id,page}).then(b=>{if(alive)setImg(b);},e=>{if(alive)setImgError(e.message);});return ()=>{alive=false;};},[card,id,page]);
  return <div className="desk-panels"><div className="pub-topline"><span>{(data.legacy?data.archived?.instagram:data.instagram)?'@'+(data.legacy?data.archived.instagram:data.instagram):'게시 계정 미연결'}</span><button onClick={connect}>인스타 계정 연동</button></div><div className="ai-grid"><section className="panel"><div className="panel-head"><h2>제작 목록</h2></div><div className="desk-picks">{picks.map((p:any)=><button key={p.id} className={id===p.id?'active':''} onClick={()=>setSelected(p.id)}><strong>{p.text.replace(/https?:\/\/\S+/g,'').split('\n')[0]}</strong><small>{accounts.find((a:any)=>a.handle===p.handle)?.name||'@'+p.handle} · {p.views.toLocaleString('ko-KR')}회</small></button>)}{!picks.length&&<p className="empty">선정된 게시물이 없습니다.</p>}</div></section>
  <section className="panel"><div className="panel-head"><h2>카드뉴스 미리보기</h2><Images size={19}/></div><div className="desk-fields">{err||(!id?'':!card?'카드 기록을 읽는 중입니다.':'')}
  {card&&<><p>{card.status}</p>{img&&<img className="desk-card" src={img} alt={'카드뉴스 '+page+'장'}/>}<p role="status">{imgError||card.note}</p>{card.count>1&&<div><button disabled={page<=1} onClick={()=>setPage(page-1)}>‹ 이전</button> {page} / {card.count} <button disabled={page>=card.count} onClick={()=>setPage(page+1)}>다음 ›</button></div>}
  {card.slides?.map((s:any,i:number)=><details key={i}><summary>{i+1}장 · {s.title}</summary><p>{s.body}</p></details>)}{card.caption&&<><strong>인스타그램 캡션</strong><p className="desk-copy">{card.caption}</p></>}
  {card.folder&&<Out url={card.folder}>Drive에서 원본 보기</Out>}{card.permalink&&<Out url={card.permalink}>인스타그램 게시물 열기</Out>}</>}</div></section></div></div>;
}
