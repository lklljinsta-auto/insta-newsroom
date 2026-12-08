"use client";
import {useRef,useState} from "react";

export const imageLabels={"openai-image":"OpenAI","cloudflare-image":"Cloudflare Workers AI","horde-image":"AI Horde"};
type Service=keyof typeof imageLabels;
type Change={action:"imageSave"|"imageDelete";target:Service;model?:string;apiKey?:string};
const urls:Record<Service,string>={"openai-image":"https://platform.openai.com/api-keys","cloudflare-image":"https://dash.cloudflare.com/profile/api-tokens","horde-image":"https://aihorde.net/register"};
export default function ImageServiceSettings({registered,busy,save}:{registered:string[];busy:boolean;save:(data:Change)=>Promise<unknown>}){
  const [service,setService]=useState<Service>("openai-image"),[note,setNote]=useState(""),[error,setError]=useState("");
  const key=useRef<HTMLInputElement>(null),account=useRef<HTMLInputElement>(null);
  const linked=registered.includes(service);
  async function change(remove:boolean){
    setError("");setNote("");
    try{
      await save(remove?{action:"imageDelete",target:service}:{action:"imageSave",target:service,apiKey:key.current?.value.trim(),model:account.current?.value.trim()});
      if(key.current)key.current.value="";
      setNote(remove?"이미지 API 키를 삭제했습니다.":"이미지 API를 연결했습니다.");
    }catch(e){setError(e instanceof Error?e.message:"이미지 API 설정을 저장하지 못했습니다.");}
  }
  return <section className="panel"><div className="panel-head"><h2>이미지 생성 AI</h2></div><form className="ai-form desk-fields" onSubmit={e=>{e.preventDefault();void change(false);}}>
    <p>X 원문 사진을 먼저 재가공하고 두 장에서 부족한 만큼 생성합니다. 무료 모델을 먼저 쓰고, 연결한 OpenAI는 마지막에 사용합니다.</p>
    <p>기본 무료 경로 · OVHcloud SDXL · 등록된 OpenRouter의 무료 이미지 모델</p>
    <label className="ai-field">이미지 서비스<select disabled={busy} value={service} onChange={e=>{setService(e.target.value as Service);setNote("");setError("");if(key.current)key.current.value="";}}>
      {(Object.keys(imageLabels) as Service[]).map(s=><option key={s} value={s}>{imageLabels[s]}{registered.includes(s)?" · 연결됨":""}</option>)}</select></label>
    {service==="openai-image"?<p>GPT‑Image‑2.5 Flare · 중간 화질. 키를 연결하면 이미지 생성에 해당 OpenAI 프로젝트의 API 잔액을 사용합니다.</p>
      :service==="cloudflare-image"?<><p>FLUX.2 Klein 4B · FLUX.1 schnell. 계정 구독이 없는 Workers Free 계정에서 사용합니다. 토큰 권한은 Billing Read와 Workers AI 사용 권한이 필요합니다.</p>
        <label className="ai-field">Cloudflare 계정 ID<input ref={account} required pattern="[a-f0-9]{32}" autoComplete="off" /></label></>
      :<p>등록된 무료 계정의 SDXL 1.0을 사용합니다. 신뢰된 커뮤니티 작업자에게 해당 장의 이미지 설명을 전송하며 결과 공유 옵션은 꺼집니다.</p>}
    <label className="ai-field">API 키<input type="password" ref={key} required autoComplete="new-password" spellCheck={false} placeholder={linked?"교체할 새 키":"발급받은 키"} /></label>
    <a href={urls[service]} target="_blank" rel="noopener noreferrer">{imageLabels[service]} 키 발급</a>
    <div><button className="primary" disabled={busy} type="submit">{linked?"키 교체":"이미지 API 연결"}</button>
    {linked&&<> <button className="secondary" type="button" disabled={busy} onClick={()=>void change(true)}>이미지 API 키 삭제</button></>}</div>
    {error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
  </form></section>;
}
