"use client";
import {useState,type FormEvent,type ReactNode} from "react";

type Model={id:string;name?:string};
export type Connections={
  primary:string;
  linked:boolean;
  registered:string[];
  models:Record<string,string>;
  choices:Record<string,Model[]>;
  custom:Record<string,{label:string;model:string}>;
};
export type Change=Record<string,unknown>;
type Service={name:string;scope:string;cost:string;keyUrl?:string;detail?:string;kind:"api"|"image"|"keyless"|"scheduled"};
const services:Record<string,Service>={
  openrouter:{name:"OpenRouter",scope:"원고 · 이미지",cost:"무료 모델만",kind:"api",keyUrl:"https://openrouter.ai/settings/keys",detail:"원고와 이미지에 같은 키를 씁니다. 무료 이미지 모델이 제공될 때 자동으로 사용합니다."},
  gemini:{name:"Google Gemini",scope:"원고",cost:"무료 등급",kind:"api",keyUrl:"https://aistudio.google.com/api-keys",detail:"뉴스룸은 Gemini의 무료 원고 모델을 사용합니다. 이미지는 무료 이미지 서비스가 맡습니다."},
  groq:{name:"Groq",scope:"원고",cost:"무료 등급",kind:"api",keyUrl:"https://console.groq.com/keys"},
  ovh:{name:"OVHcloud SDXL",scope:"이미지",cost:"무료",kind:"keyless",detail:"웹에서 공개 무료 모델을 자동으로 사용합니다. 혼잡하거나 한도에 도달하면 다른 이미지 서비스를 시도합니다."},
  "cloudflare-image":{name:"Cloudflare Workers AI",scope:"이미지",cost:"무료 등급",kind:"image",keyUrl:"https://dash.cloudflare.com/profile/api-tokens",detail:"계정 구독이 없는 Workers Free 계정에서 FLUX 모델을 사용합니다. 토큰에는 계정 Billing Read와 Workers AI 실행 권한이 필요합니다."},
  "horde-image":{name:"AI Horde",scope:"이미지",cost:"무료",kind:"image",keyUrl:"https://aihorde.net/register",detail:"비공개 생성에는 등록 계정의 키가 필요합니다. 신뢰된 커뮤니티 작업자에게 해당 장의 설명을 보내며 결과 공유는 꺼집니다."},
  "openai-image":{name:"OpenAI API",scope:"이미지 · 원고 선택",cost:"사용량 과금",kind:"image",keyUrl:"https://platform.openai.com/api-keys",detail:"무료 이미지 경로가 소진되면 API 잔액을 사용합니다. 원고에도 같은 키를 쓸 수 있습니다. ChatGPT 구독과 API 사용료는 별도로 정산됩니다."},
  chatgpt:{name:"ChatGPT 예약 작업",scope:"원고",cost:"ChatGPT 플랜",kind:"scheduled",detail:"OpenAI API 키는 필요 없습니다. 내 ChatGPT에 등록한 예약 작업이 원고를 작성합니다. 웹에서 GPT로 자동 제작하려면 OpenAI 서비스를 연결하세요."}
};
function info(id:string,data:Connections):Service {
  const custom=data.custom[id];
  if(custom)return {name:custom.label,scope:"원고",cost:"무료 계정",kind:"api"};
  if(id==="gemini"&&!data.linked)return {...services.gemini,scope:"원고 · 사진",detail:"등록한 키로 원고와 사진을 함께 처리합니다. 이미지 생성 비용은 수집 설정에서 허용할 수 있습니다."};
  return services[id];
}
export default function ServiceSettings({data,busy,save,addForm,initialChoice,initialDelete=false,scheduledUrl,scheduledHelp}:{data:Connections;busy:boolean;save:(input:Change)=>Promise<void>;addForm:ReactNode;initialChoice?:string;initialDelete?:boolean;scheduledUrl?:string;scheduledHelp?:string}){
  const [picked,setPicked]=useState(initialChoice||""),[confirmRemove,setConfirmRemove]=useState(initialDelete);
  const [note,setNote]=useState(""),[error,setError]=useState("");
  const ids=Object.keys(services).filter(id=>data.linked||!["keyless","image"].includes(services[id].kind)).concat(Object.keys(data.custom));
  const current=picked==="add" || ids.includes(picked)?picked:ids.includes(data.primary)?data.primary:ids[0];
  const selected=current==="add"?null:info(current,data);
  const connectedText=ids.filter(id=>data.registered.includes(id) && (info(id,data).kind==="api"||id==="openai-image"&&data.models[id]?.includes("+text"))).map(id=>info(id,data).name);
  function select(id:string){setPicked(id);setNote("");setError("");setConfirmRemove(false);}
  async function change(payload:Change,message:string){
    setNote("");setError("");
    try{await save(payload);setNote(message);setConfirmRemove(false);return true;}
    catch(e){setError(e instanceof Error?e.message:"변경사항을 저장하지 못했습니다.");return false;}
  }
  return <section className="panel"><div className="panel-head"><h2>AI 서비스 연결</h2>
    <button type="button" className="secondary" disabled={busy} onClick={()=>select("add")}>다른 AI 직접 추가</button></div>
    <div className="desk-fields ai-production-note">
      <p>{connectedText.length?<><strong>원고 자동 제작 연결됨</strong> · {connectedText.join(", ")}. 추가 서비스 등록은 선택입니다.</>:"웹에서 원고를 자동 제작하려면 원고용 API 키 하나를 연결하세요."}</p>
      {data.linked&&<p>무료 이미지 생성은 API 키 없이 시작합니다. 원문 사진을 재가공한 뒤 두 장에서 부족한 만큼만 생성합니다.</p>}
      <div style={{overflowX:"auto"}}><table className="data-table registered-keys"><thead><tr><th>서비스</th><th>사용 범위</th><th>API 키</th><th>요금</th></tr></thead>
        <tbody>{ids.map(id=>{
          const s=info(id,data),saved=data.registered.includes(id);
          const keyStatus=s.kind==="keyless"||s.kind==="scheduled"?"키 없이 사용":saved?"등록됨":"이용 시 필수";
          return <tr key={id}><td><button type="button" className={current===id?"primary":"secondary"} aria-pressed={current===id} disabled={busy} onClick={()=>select(id)}>{s.name}</button></td>
            <td>{s.scope}{id===data.primary?" · 기본":""}</td><td>{keyStatus}</td><td>{s.cost}</td></tr>;
        })}</tbody></table></div>
      {selected?<div><h3>{selected.name}</h3>
        {selected.detail&&<p>{selected.detail}</p>}
        {selected.kind==="scheduled"?<>{scheduledHelp&&<p>{scheduledHelp}</p>}
          {data.linked&&<button className="secondary" type="button" disabled={busy||data.primary===current} onClick={()=>void change({action:"select",provider:"chatgpt",model:"scheduled-chatgpt"},"원고 제작 방식을 저장했습니다.")}>ChatGPT 예약 작업으로 원고 제작</button>}
          {scheduledUrl&&<a className="secondary" href={scheduledUrl} target="_blank" rel="noreferrer">내 예약 작업 열기</a>}</>
        :selected.kind==="keyless"?<p>자동 사용 중 · 키 발급이나 등록 절차가 없습니다.</p>
        :<ConnectionForm key={current} id={current} data={data} busy={busy} change={change}/>}
        {data.registered.includes(current)&&<div>{confirmRemove?<><p>{selected.name}의 저장된 키를 삭제할까요?</p>
          <button type="button" className="secondary" disabled={busy} onClick={()=>void change({action:selected.kind==="image"?"imageDelete":"delete",target:current},"저장된 키를 삭제했습니다.")}>삭제 확인</button>{" "}
          <button type="button" className="secondary" disabled={busy} onClick={()=>setConfirmRemove(false)}>취소</button></>:
          <button type="button" className="secondary" disabled={busy} onClick={()=>setConfirmRemove(true)}>API 키 삭제</button>}</div>}
      </div>:addForm}
      {error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
    </div></section>;
}
type ChangeService=(payload:Change,message:string)=>Promise<boolean>;
function ConnectionForm({id,data,busy,change}:{id:string;data:Connections;busy:boolean;change:ChangeService}){
  const s=info(id,data),image=s.kind==="image",linked=data.registered.includes(id),custom=!!data.custom[id];
  const [typed,setTyped]=useState(false),[model,setModel]=useState(""),[confirm,setConfirm]=useState(false);
  const choices=data.choices[id]||[],stored=data.models[id]||data.custom[id]?.model||"";
  const currentModel=model||stored||choices[0]?.id||"";
  const checkFree=!image&&!custom&&typed&&(!data.linked||id==="gemini"||id==="groq");
  const textEnabled=id==="openai-image"&&stored.includes("+text");
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;
    const form=e.currentTarget,fields=new FormData(form),key=String(fields.get("apiKey")||"").trim();
    const payload:Change=image?{action:"imageSave",target:id,apiKey:key,model:String(fields.get("account")||"").trim()}:
      {action:custom?"activate":"select",provider:id,target:id,model:currentModel,...(key?{apiKey:key}:{}),free:confirm,freePlanConfirmed:confirm};
    if(await change(payload,image?(linked?"API 키를 교체했습니다.":"API 키를 연결했습니다."):"원고 제작 설정을 저장했습니다.")){
      form.reset();setTyped(false);setConfirm(false);setModel("");
    }
  }
  return <><form className="ai-form" onSubmit={submit}>
    <fieldset disabled={busy}>
    {!image&&<label className="ai-field">원고 모델<select value={currentModel} onChange={e=>setModel(e.target.value)}>
      {stored&&!choices.some(c=>c.id===stored)&&<option value={stored}>{stored}</option>}{choices.map(c=><option key={c.id} value={c.id}>{c.name||c.id}</option>)}</select></label>}
    {id==="cloudflare-image"&&<label className="ai-field">Cloudflare 계정 ID<input name="account" required pattern="[a-f0-9]{32}" autoComplete="off"/></label>}
    {!custom&&<label className="ai-field">API 키 <small>{linked?"등록됨 · 교체할 때만 입력":"이 서비스 이용 시 필수"}</small>
      <input name="apiKey" type="password" autoComplete="new-password" spellCheck={false} required={image||!linked} maxLength={512}
        onChange={e=>{setTyped(!!e.target.value.trim());setConfirm(false);}} placeholder={linked?"교체할 새 API 키":"발급받은 API 키"}/></label>}
    {s.keyUrl&&<p><a href={s.keyUrl} target="_blank" rel="noreferrer">{s.name} 키 발급</a></p>}
    {checkFree&&<label><input type="checkbox" required checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> 이 키는 결제가 비활성화된 무료 계정의 키입니다.</label>}
    <button type="submit" className="primary" disabled={busy||(!linked&&!custom&&!typed)||(image&&!typed)||(!image&&!currentModel)}>{image?(linked?"키 교체":"API 키 연결"):"AI 연결 저장"}</button>
    </fieldset></form>
    {id==="openai-image"&&linked&&<div><p>OpenAI 원고 제작 · {textEnabled?"허용":"사용 안 함"}</p>
      <button type="button" disabled={busy} className="secondary" onClick={()=>void change({action:"openaiText",target:id,model:textEnabled?"disabled":"enabled"},textEnabled?"OpenAI 원고 사용을 껐습니다.":"같은 OpenAI 키로 원고에도 API 잔액을 사용합니다.")}>
      {textEnabled?"원고 사용 끄기":"원고에도 사용 (API 과금)"}</button></div>}
    </>;
}
