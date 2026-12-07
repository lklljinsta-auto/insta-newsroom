// The common dashboard reads only AI settings. Drive and Google determine the owner.
function composer_(email,change){
  const cache=CacheService.getUserCache(),cacheKey='desk-composer-v1:'+email;
  const genKey=cacheKey+':generation',generation=cache.get(genKey);
  if(!change){
    try{const hit=JSON.parse(cache.get(cacheKey)||'null');if(hit?.email===email)return hit;}catch(e){}
  }
  const root=root_(),settings=sub_(root,'설정');
  const flags=readJson_(settings,RUNTIME_FILE_,{});
  const linked=legacy_(root)&&!(flags.nativeCutover||PropertiesService.getUserProperties().getProperty('nativeCutover'));
  let result;
  if(linked){
    const archive=readJson_(settings,'뉴스룸 설정.json',{}),action=change?.action||'read';
    const token=ScriptApp.getIdentityToken();
    if(!token)throw Error('현재 Google 계정으로 뉴스룸 로그인을 완료하세요.');
    const payload={folder:root.getId(),namespace:archive.ai?.namespace,action};
    if(change)for(const k of ['revision','target','provider','model','label','endpoint','apiKey','free','activate'])payload[k]=change[k];
    const res=UrlFetchApp.fetch('https://newspick-desk.amazingrosemary3.chatgpt.site/api/drive-ai',{
      method:'post',contentType:'application/json',payload:JSON.stringify(payload),headers:{'X-Newsroom-Google-Identity':'Bearer '+token},followRedirects:false,muteHttpExceptions:true});
    let data;try{data=JSON.parse(res.getContentText());}catch(e){throw Error('뉴스룸 AI 설정 서버가 응답하지 않았습니다.');}
    if(res.getResponseCode()!==200){cache.remove(cacheKey);throw Error(data.error||'AI 설정을 불러오지 못했습니다.');}
    const rows=data.registered||[],models={},custom={};
    for(const row of rows){models[row.provider]=row.model;if(customId_(row.provider))custom[row.provider]={label:row.label,model:row.model};}
    result={email,linked,primary:data.provider,revision:data.revision,models,custom,registered:rows.map(r=>r.provider),choices:AI_};
  }else{
    if(change){
      const op=change.action,provider=change.target||change.provider;
      if(!['add','delete','select','activate'].includes(op))throw Error('지원하지 않는 설정입니다.');
      configure({action:op==='add'?'aiAdd':op==='delete'?'aiDelete':'ai',provider,model:change.model,key:change.apiKey,free:change.free,
        label:change.label,endpoint:change.endpoint,activate:change.activate,aiRevision:change.revision});
    }
    const cfg=readJson_(settings,'운영 설정.json',{}),vault=secrets_(settings);
    const custom=Object.fromEntries(Object.entries(cfg.customAi||{}).map(([k,v])=>[k,{label:v.label,model:v.model}]));
    result={email,linked,primary:cfg.primary||'',revision:cfg.aiRevision||'initial',models:cfg.models||{},custom,
      registered:Object.keys(vault).filter(k=>Object.prototype.hasOwnProperty.call(AI_,k)||customId_(k)&&custom[k]),choices:AI_};
  }
  if(change){cache.put(genKey,Utilities.getUuid(),21600);clearDeskSeed_();}
  if(change||generation===cache.get(genKey))cache.put(cacheKey,JSON.stringify(result),45);
  return result;
}
