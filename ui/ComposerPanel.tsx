import {useEffect,useRef,useState} from 'react';
import {openComposer,rememberComposer,rpc} from './drive';
import ImageServiceSettings,{imageLabels} from './ImageServiceSettings';
import ApiRegistration from './ApiRegistration';

const names:Record<string,string>={chatgpt:'ChatGPT',openrouter:'OpenRouter',gemini:'Google Gemini',groq:'Groq'};
type Data={email:string;linked:boolean;primary:string;revision:string;models:Record<string,string>;choices:Record<string,string[]>;registered:string[];custom:Record<string,{label:string;model:string}>};
export default function ComposerPanel({owner}:{owner:string}){
  const [data,setData]=useState<Data|null>(null),[picked,setPicked]=useState<string|null>(null);
  const [model,setModel]=useState(''),[key,setKey]=useState(''),[free,setFree]=useState(false);
  const [remove,setRemove]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState('');
  const [reload,setReload]=useState(0),generation=useRef(0);
  useEffect(()=>{
    const seq=++generation.current;setError('');
    openComposer(reload>0).then(d=>{if(seq===generation.current)setData(d);}).catch(e=>{if(seq===generation.current)setError(e.message);});
    return ()=>{generation.current++;};
  },[reload]);
  const current=data&&(!owner||owner===data.email)?data:null;
  const provider=picked??current?.primary??'';
  const allRegistered=current?.registered||[];
  const registered=allRegistered.filter(k=>!Object.hasOwn(imageLabels,k)),custom=current?.custom||{};
  const label=(k:string)=>custom[k]?.label||names[k]||k;
  const models=[...new Set([current?.models[provider],...(current?.choices[provider]||[]),custom[provider]?.model].filter(Boolean))] as string[];
  const selected=model||models[0]||'';
  function choose(value:string){setPicked(value);setModel('');setKey('');setFree(false);setError('');setNote('');}
  async function write(payload:Record<string,unknown>,follow=true){
    if(!current)throw Error('Google 계정의 설정을 먼저 불러와 주세요.');
    const seq=++generation.current;
    setBusy(true);setError('');setNote('');
    try{
      const updated=await rpc('configure',{action:'composer',change:{...payload,revision:current.revision}});
      if(seq!==generation.current||updated.email!==current.email)return;
      rememberComposer(updated);setData(updated);if(follow){setPicked(null);setModel('');setKey('');setFree(false);}
      setRemove('');if(String(payload.action).startsWith('image'))return;setNote(payload.action==='delete'?'선택한 서비스의 API 키를 삭제했습니다.':payload.action==='add'?'AI 서비스를 등록했습니다.':'원고 제작 AI를 저장했습니다.');
    }catch(e){if(seq===generation.current)setError(e instanceof Error?e.message:'저장하지 못했습니다.');throw e;}
    finally{if(seq===generation.current)setBusy(false);}
  }
  const options=[...new Set([...Object.keys(names),...registered])];
  return <div className="desk-panels">
    {current?.linked&&<ImageServiceSettings registered={allRegistered} busy={busy} save={data=>write(data,false)}/>}
    <section className="panel"><div className="panel-head"><h2>원고 제작 AI</h2>
      <button className="secondary" type="button" disabled={busy} onClick={()=>choose('add')}>다른 AI 직접 추가</button></div>
      <div className="desk-fields"><label className="ai-field">서비스<select value={provider} disabled={busy} onChange={e=>choose(e.target.value)}>
        {!provider&&<option value="">서비스 선택</option>}{options.map(k=><option key={k} value={k}>{label(k)}</option>)}<option value="add">＋ 다른 AI 직접 추가…</option>
      </select></label>
      {provider==='add'?<ApiRegistration disabled={!current||busy} save={p=>write({action:'add',...p})}/>:
      provider==='chatgpt'?<><p>내 ChatGPT 예약 작업에서 원고를 작성합니다.</p>
      {current?.linked?<button className="primary" disabled={busy||current.primary==='chatgpt'} onClick={()=>void write({action:'select',provider,model:'scheduled-chatgpt'}).catch(()=>{})}>ChatGPT로 원고 제작</button>:<a href="https://chatgpt.com/schedules" target="_blank" rel="noopener noreferrer">내 ChatGPT 예약 작업 열기</a>}</>:
      provider&&<form className="ai-form" onSubmit={e=>{e.preventDefault();void write({action:custom[provider]?'activate':'select',target:provider,provider,model:selected,apiKey:key,free}).catch(()=>{});}}>
        <label className="ai-field">모델<select value={selected} onChange={e=>setModel(e.target.value)} disabled={!models.length||busy}>{models.map(m=><option key={m}>{m}</option>)}</select></label>
        {!custom[provider]&&<><label className="ai-field">API 키<input type="password" autoComplete="new-password" value={key} onChange={e=>setKey(e.target.value)} placeholder={registered.includes(provider)?'교체할 때만 입력':'발급받은 키 입력'}/></label>
        {key&&<label><input type="checkbox" checked={free} required onChange={e=>setFree(e.target.checked)}/> 결제가 비활성화된 무료 계정입니다.</label>}</>}
        <button className="primary" disabled={!current||busy||!selected||(!registered.includes(provider)&&!key)}>{busy?'저장 중…':'설정 저장'}</button></form>}
      {current&&<p>현재 원고 제작 AI · <strong>{label(current.primary)||'미설정'}</strong>{current.models[current.primary]?' · '+current.models[current.primary]:''}</p>}
      {!current&&!error&&<p role="status">내 계정의 등록 정보를 확인하고 있습니다.</p>}
      {error&&<p role="alert">{error} <button type="button" disabled={busy} onClick={()=>setReload(x=>x+1)}>다시 불러오기</button></p>}
      {note&&<p role="status">{note}</p>}</div></section>
    {current&&<section className="panel"><div className="panel-head"><h2>등록된 API</h2></div><div className="desk-fields">
    {!registered.length?<p>등록된 API 키가 없습니다.</p>:<table className="data-table"><thead><tr><th>서비스</th><th>모델</th><th>관리</th></tr></thead><tbody>
    {registered.map(k=><tr key={k}><td>{label(k)}</td><td>{current.models[k]||'—'}</td><td><button type="button" className="secondary" disabled={busy} onClick={()=>setRemove(k)}>API 키 삭제</button></td></tr>)}</tbody></table>}
    {remove&&<div role="group"><p>{label(remove)} API 키를 삭제할까요?</p><button type="button" disabled={busy} onClick={()=>void write({action:'delete',target:remove}).catch(()=>{})}>삭제 확인</button> <button type="button" disabled={busy} onClick={()=>setRemove('')}>취소</button></div>}</div></section>}
  </div>;
}
