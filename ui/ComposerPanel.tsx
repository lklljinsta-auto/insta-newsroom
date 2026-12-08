import {useEffect,useRef,useState} from 'react';
import {openComposer,rememberComposer,rpc} from './drive';
import ServiceSettings,{type Change,type Connections} from './ImageServiceSettings';
import ApiRegistration from './ApiRegistration';

type Data={email:string;linked:boolean;primary:string;revision:string;models:Record<string,string>;choices:Record<string,string[]>;registered:string[];custom:Record<string,{label:string;model:string}>};
export default function ComposerPanel({owner}:{owner:string}){
  const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [reload,setReload]=useState(0),generation=useRef(0);
  useEffect(()=>{
    const seq=++generation.current;
    setData(null);setError('');setBusy(false);
    openComposer(reload>0).then(d=>{if(seq===generation.current)setData(d);}).catch(e=>{if(seq===generation.current)setError(e.message);});
    return ()=>{generation.current++;};
  },[reload,owner]);
  const current=data&&(!owner||owner===data.email)?data:null;
  async function save(payload:Change){
    if(!current||busy)throw Error('Google 계정의 설정을 먼저 불러와 주세요.');
    const seq=++generation.current;
    setBusy(true);
    try{
      const updated=await rpc('configure',{action:'composer',change:{...payload,revision:current.revision}});
      if(seq!==generation.current||updated.email!==current.email)throw Error('Google 계정이 변경되었습니다.');
      rememberComposer(updated);setData(updated);
    }finally{if(seq===generation.current)setBusy(false);}
  }
  if(!current)return <section className="panel"><div className="desk-fields">{error?<p role="alert">{error} <button type="button" onClick={()=>setReload(x=>x+1)}>다시 불러오기</button></p>:<p role="status">내 계정의 AI 설정을 불러오고 있습니다.</p>}</div></section>;
  const state:Connections={...current,custom:current.custom||{},choices:Object.fromEntries(Object.entries(current.choices||{}).map(([id,models])=>[id,models.map(model=>({id:model}))]))};
  return <ServiceSettings key={current.email} data={state} busy={busy} save={save} scheduledUrl="https://chatgpt.com/schedules"
    addForm={<ApiRegistration disabled={busy} save={input=>save({action:'add',...input})}/>}/>;
}
