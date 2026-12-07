import {useState, type FormEvent} from 'react';

type Input={label:string;endpoint:string;model:string;apiKey:string;free:boolean;activate:boolean};
export default function ApiRegistration({save,initialOpen=false}:{save:(input:Input)=>Promise<void>;initialOpen?:boolean}){
  const [open,setOpen]=useState(initialOpen),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState('');
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;
    const form=e.currentTarget,fields=new FormData(form);
    const str=(name:string)=>String(fields.get(name)||'').trim();
    setBusy(true);setError('');setDone('');
    try{
      await save({label:str('label'),endpoint:str('endpoint'),model:str('model'),apiKey:str('apiKey'),free:fields.has('free'),activate:fields.has('activate')});
      form.reset();setOpen(false);setDone('서비스를 등록했습니다.');
    }catch(e){setError(e instanceof Error?e.message:'서비스를 등록하지 못했습니다.');}
    finally{setBusy(false);}
  }
  return <section className="panel" id="custom-api"><div className="panel-head"><h2>다른 AI 서비스</h2>
    <button className="secondary" type="button" aria-expanded={open} disabled={busy} onClick={()=>{setOpen(!open);setDone('');setError('');}}>{open?'닫기':'목록에 없는 AI 추가'}</button></div>
    {open&&<form className="desk-fields ai-form" onSubmit={submit}>
      <p>OpenAI 호환 방식으로 모델 목록과 채팅 API를 제공하는 서비스의 정보를 입력하세요.</p>
      <label className="ai-field">서비스 이름<input name="label" required maxLength={64} placeholder="목록에 표시할 이름"/></label>
      <label className="ai-field">API 기본 주소<input list="newsroom-apis" name="endpoint" required type="url" maxLength={350} placeholder="https://api.example.com/v1"/></label>
      <datalist id="newsroom-apis"><option value="https://api.cerebras.ai/v1">Cerebras</option><option value="https://api.groq.com/openai/v1">Groq</option></datalist>
      <label className="ai-field">모델 ID<input name="model" required maxLength={160} placeholder="서비스에서 발급한 모델 ID" spellCheck={false}/></label>
      <label className="ai-field">API 키<input name="apiKey" type="password" required maxLength={512} autoComplete="new-password"/></label>
      <label><input name="free" type="checkbox" required/> 이 키는 결제가 비활성화된 무료 계정의 키입니다.</label>
      <label><input name="activate" type="checkbox"/> 기본 제작 AI로 사용</label>
      {error&&<p role="alert">{error}</p>}<button type="submit" className="primary" disabled={busy}>{busy?'모델 확인 중…':'확인 후 등록'}</button>
    </form>}{done&&<p className="desk-fields" role="status">{done}</p>}</section>;
}
