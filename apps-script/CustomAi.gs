// Additional services use the OpenAI-compatible text API with a separate credential per registration.
function customId_(value){return typeof value==='string' && /^custom-[0-9a-f-]{36}$/.test(value);}
function customInfo_(input){
  const label=String(input.label||'').trim(),model=String(input.model||'').trim();
  const endpoint=String(input.endpoint||'').trim().replace(/\/+$/,'').replace(/\/chat\/completions$/,'');
  const m=/^https:\/\/([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)((?:\/[A-Za-z0-9_~-][A-Za-z0-9._~-]*)*)$/i.exec(endpoint);
  if(!m||m[1].length>253||!m[1].split('.').every(s=>/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(s))||!/\.[a-z]{2,}$/i.test(m[1])||
    /\.(localhost|internal|local|test|example|invalid|lan|home|arpa|onion)$/i.test(m[1])||endpoint.length>350)
    throw Error('서비스의 공개 HTTPS API 기본 주소를 입력하세요.');
  if(/(^|\.)(openai\.com|anthropic\.com|deepseek\.com|openrouter\.ai)$/i.test(m[1]))
    throw Error('이 주소는 직접 등록할 수 없습니다. 기본 서비스는 기존 항목에서 무료 모델을 선택하세요.');
  if(!label||label.length>64||/[\x00-\x1f]/.test(label)||!/^[a-zA-Z0-9@][a-zA-Z0-9@._:/~-]{0,159}$/.test(model))throw Error('서비스 이름과 정확한 모델 ID를 입력하세요.');
  if(input.free!==true)throw Error('이 키의 결제가 비활성화되었는지 확인하세요.');
  return {label,model,endpoint:'https://'+m[1].toLowerCase()+m[2],free:true};
}
function publicAnswer_(ip){
  if(ip.includes(':'))return /^[23][0-9a-f]{3}:/i.test(ip)&&!/^2001:(?:0+|db8|10|20|2):|^2002:/i.test(ip);
  const p=ip.split('.').map(Number);
  if(p.length!==4||p.some(n=>!Number.isInteger(n)||n<0||n>255))return false;
  const [a,b,c]=p;
  return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||b===88&&c===99))||(a===198&&(b===18||b===19||b===51&&c===100))||(a===203&&b===0&&c===113));
}
function customDnsUrls_(endpoint){
  const host=endpoint.split('/')[2];
  return ['A','AAAA'].map(t=>'https://dns.google/resolve?name='+encodeURIComponent(host)+'&type='+t);
}
function checkCustomDns_(answers){
  if(answers.some(a=>a.Status!==0))throw Error('AI 서비스의 공개 주소를 확인할 수 없습니다.');
  const ips=answers.flatMap(a=>(a.Answer||[]).filter(x=>x.type===1||x.type===28).map(x=>String(x.data)));
  if(!ips.length||!ips.every(publicAnswer_))throw Error('공개 인터넷의 AI 서비스 주소만 등록할 수 있습니다.');
}
function verifyCustomHost_(entry){
  const answers=UrlFetchApp.fetchAll(customDnsUrls_(entry.endpoint).map(url=>({url,followRedirects:false,muteHttpExceptions:true})));
  checkCustomDns_(answers.map(r=>{if(r.getResponseCode()!==200)throw Error('AI 서비스 주소를 확인할 수 없습니다.');return JSON.parse(r.getContentText());}));
}
function customSetup_(input,c,keys){
  const id=input.provider;
  if(input.action==='aiDelete'){
    if(!(Object.prototype.hasOwnProperty.call(AI_,id)||customId_(id))||!Object.prototype.hasOwnProperty.call(keys,id))throw Error('등록된 API를 다시 확인하세요.');
    delete keys[id];if(c.customAi)delete c.customAi[id];if(c.models)delete c.models[id];
    if(c.primary===id)c.primary=Object.keys({...AI_,...c.customAi}).find(k=>keys[k])||'';
    return;
  }
  if(input.action==='ai' && customId_(id)){
    if(!keys[id]||!c.customAi?.[id]||input.model!==c.customAi[id].model||input.key)throw Error('등록된 서비스를 다시 확인하세요.');
    c.primary=id;return;
  }
  const entry=customInfo_(input),key=input.key;
  if(typeof key!=='string'||!/^[!-~]{1,512}$/.test(key))throw Error('이 서비스에서 발급한 API 키를 입력하세요.');
  if(Object.values(c.customAi||{}).some(e=>e.endpoint===entry.endpoint&&e.model===entry.model))throw Error('이미 등록된 서비스와 모델입니다.');
  verifyCustomHost_(entry);
  const res=http_(entry.endpoint+'/models',{method:'get',headers:{Authorization:'Bearer '+key}});
  if(!Array.isArray(res.data)||!res.data.some(m=>m.id===entry.model))throw Error('이 키의 모델 목록에서 입력한 모델 ID를 찾지 못했습니다.');
  const newId='custom-'+Utilities.getUuid();
  c.customAi={...c.customAi,[newId]:entry};c.models={...c.models,[newId]:entry.model};keys[newId]=key;
  if(input.activate===true||!c.primary)c.primary=newId;
}
