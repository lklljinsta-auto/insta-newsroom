// Original, article-specific editorial drawings. All coordinates are in a 960 × 640 artboard.
// Keep the scene graph portable: the personal Drive renderer can draw the same art without a network request.
const newsroomSceneTopics = [
  ["space", /우주|위성|로켓|달 탐사|astronaut|satellite|spacecraft|nasa|rocket/gi],
  ["technology", /반도체|칩셋|인공지능|데이터센터|데이터 센터|로봇|전자기기|스마트폰|사이버|chipset|semiconductor|artificial intelligence|\bchips?\b/gi],
  ["justice", /법원|재판|판결|수사|검찰|기소|경찰|체포|혐의|구속|무죄|유죄|법정|판사|대법|court|judg(?:e|ment)|arrest|prosecut|convict|verdict|trial/gi],
  ["markets", /물가|금리|증시|환율|금융|주식|경제|은행|채권|투자|세금|세제|재정|매출|소득|임금|통화|유가|coins?|inflation|markets?|bank|interest rate|wages?|econom/gi],
  ["stage", /음악|공연|음반|음원|가수|신곡|콘서트|싱글|앨범|아이돌|스트레이 키즈|에이티즈|가요|뮤직|k-pop|music|album|concert|singer|song|tour/gi],
  ["cinema", /영화|드라마|영상|촬영|예능|방송|에피소드|감독|배우|개봉|필름|cinema|episode|film|drama|actor|director/gi],
  ["sport", /선수|경기장|올림픽|야구|축구|농구|배구|수영|육상|스키|대회|우승|리그|챔피언|stadium|olympic|athlet|football|soccer|baseball|tournament|champion/gi],
  ["energy", /태양광|전력|전기차|에너지|발전소|재생에너지|배터리|기후|배출량|탄소|온실가스|energy|solar|emission|climate|electricity|battery/gi],
  ["health", /보건|의료|진료|질병|병원|백신|바이러스|연구진|치료|건강|의약|환자|의학|vaccine|health|hospital|medic|clinic|patient|disease/gi],
  ["transport", /운송|교통|열차|철도|철길|전철|지하철|버스|자동차|차량|항공|운항|여객기|공항|freight|traffic|transport|railway|vehicle|train|airline|airport/gi],
  ["weather", /기온|기상|강풍|강수|날씨|폭설|폭우|호우|한파|폭염|태풍|강우|홍수|weather|forecast|storm|flood|rainfall|typhoon|snow/gi],
  ["education", /교육|학교|수능|수험|입시|학생|대학|교사|장학|수업|school|education|classroom|universit|student|exam/gi],
  ["civic", /정책|대통령|국회|의회|정부|외교|선거|정상회담|의원|총리|투표|정부청사|의결|election|government|parliament|minister|president|diploma|summit/gi],
  ["city", /주택|부동산|아파트|건설|도시|노동자|노동|산업단지|재개발|도심|시장 상인|housing|construction|property|urban|workers/gi],
  ["nature", /환경|생태|서식지|산림|농업|야생|해양|양식장|농산물|바다|forest|wildlife|marine|environment|agricultur|habitat|ocean/gi],
];

const NEWSROOM_VISUAL_TOPICS_ = [...newsroomSceneTopics.map(([kind])=>kind), "report"];

const newsroomScenePalettes = [
  ["#182d36","#2e5860","#6aa396","#ededde","#e4925b"],
  ["#18243d","#384d76","#92acc6","#ece8d8","#ed936b"],
  ["#352a39","#604254","#b1898c","#f4e7cc","#e3a052"],
  ["#1e3033","#3a5853","#95ae90","#eee8cb","#dc8558"],
];
const newsroomSceneStopWords = /^(오늘|공식|기자|뉴스|이번|통해|위한|오는|대한|보도|the|a|and|from|with|more|after|will)$/i;

/** @param {{id?:string,text?:string}} story @param {{title:string,body:string,visualTopic?:string}[]} slides */
function storyScene_(story, slides) {
  const clean = value => String(value || "").replace(/https?:\/\/\S+/gi, "").replace(/[@#][\p{L}\p{N}_]+/gu, "").trim();
  const title = clean(slides[0]?.title) || clean(story.text);
  const detail = slides.map(slide=>clean(slide.body)).join(" ")+" "+clean(story.text);
  const topicRank = newsroomSceneTopics.map(([kind,words]) => ({
    kind, score: (title.match(words) || []).length * 4 + (detail.match(words) || []).length
  })).sort((a,b)=>b.score-a.score);
  // A writing model may choose a visual subject, but can never supply renderable input or code.
  const requested = slides[0]?.visualTopic;
  const kind = NEWSROOM_VISUAL_TOPICS_.includes(requested)
    ? requested : topicRank[0].score ? topicRank[0].kind : "report";
  let seed = 2166136261;
  for (const ch of (title+"|"+clean(story.text)+"|"+(story.id||"")).slice(0,2700))
    seed = Math.imul(seed ^ ch.charCodeAt(0),16777619) >>> 0;
  const [ink,shadow,mid,light,accent] = newsroomScenePalettes[seed%newsroomScenePalettes.length];
  const primitives = [];
  const poly = (color,...points) => primitives.push(["polygon",color,points]);
  const rect = (x,y,w,h,color) => poly(color,[x,y],[x+w,y],[x+w,y+h],[x,y+h]);
  const line = (x1,y1,x2,y2,w,color) => primitives.push(["line",color,x1,y1,x2,y2,w]);
  const ellipse = (x,y,rx,ry,color) => primitives.push(["ellipse",color,x,y,rx,ry]);
  const tokens = (title.match(/[\p{L}\p{N}][\p{L}\p{N}.%-]*/gu)||[]).filter(w=>!newsroomSceneStopWords.test(w));
  const keywords = tokens.slice(0,5).join(" ").slice(0,40);
  const text = (x,y,w,size,c,value) => { if(value) primitives.push(["text",c,x,y,w,size,value]); };

  // Two intersecting colour fields, a print-like grid and a floor shadow provide a common art direction.
  const lightX = 570 + ((seed>>>7)%150);
  poly(shadow,[0,0],[593,0],[250,640],[0,640]);
  ellipse(lightX,238,178+((seed>>>11)%60),178+((seed>>>11)%60),mid);
  for(let n=0;n<6;n++) line(96+n*23,78,96+n*23,212,2,mid);
  poly(mid,[0,485],[960,387],[960,640],[0,640]);
  poly(shadow,[0,559],[960,452],[960,640],[0,640]);
  ellipse(491,505,305,29,ink);

  function foldedPage(x,y,w,h) {
    const fold=Math.min(w,h)*.19;
    poly(light,[x,y],[x+w-fold,y],[x+w,y+fold],[x+w,y+h],[x,y+h]);
    poly(mid,[x+w-fold,y],[x+w,y+fold],[x+w-fold,y+fold]);
    rect(x+22,y+33,w*.36,7,accent);
  }
  function pileOfPages(x,y,w,n) {
    for(let i=0;i<n;i++){
      const top=y-i*13;
      poly(i%2?mid:light,[x,top],[x+w-50,top-42],[x+w,top-24],[x+50,top+16]);
      poly(shadow,[x+50,top+16],[x+w,top-24],[x+w,top-15],[x+50,top+25]);
    }
  }
  if(kind==="justice" || kind==="civic"){
    // A civic colonnade is symbolic. Do not depict a named courthouse, flag, seal or real hearing.
    poly(shadow,[228,260],[494,126],[758,260],[758,279],[228,279]);
    poly(light,[208,247],[478,112],[741,247]);
    poly(mid,[270,233],[478,133],[672,233]);
    rect(223,246,511,14,accent);
    for(let k=0;k<5;k++){
      const x=254+k*99;
      rect(x,276,55,154,light); rect(x+35,276,17,154,mid);
      rect(x-6,267,67,12,ink);rect(x-7,424,69,14,light);
    }
    for(let k=0;k<3;k++)rect(229-k*19,440+k*15,500+k*38,13,k===1?mid:light);
    if(kind==="justice") pileOfPages(538,497,182,3);
    else { foldedPage(619,331,103,125); poly(ink,[630,391],[657,409],[694,370],[700,377],[656,426],[625,400]); }
  } else if(kind==="stage") {
    // Backlit stage with a suspended microphone, cable and light banks.
    poly(mid,[160,131],[209,111],[432,484],[218,486]);poly(mid,[751,91],[784,117],[634,479],[501,484]);
    line(169,106,784,106,8,ink);
    for(const x of [176,213,727,765])ellipse(x,121,13,11,light);
    rect(440,194,84,142,ink);ellipse(482,192,42,39,light);
    rect(440,194,84,88,light);ellipse(482,280,42,36,light);
    for(let i=0;i<5;i++)line(447,195+i*15,517,195+i*15,5,shadow);
    line(416,275,416,302,9,accent);line(416,302,457,333,9,accent);
    line(457,333,507,333,9,accent);line(507,333,548,302,9,accent);line(548,302,548,275,9,accent);
    line(482,336,482,461,11,light);ellipse(482,465,64,11,ink);
    for(let k=0;k<14;k++){const h=11+((seed>>>(k%22))&40);rect(255+k*34,496-h,6,h,accent);}
  } else if(kind==="cinema"){
    poly(ink,[259,255],[704,219],[719,455],[275,493]);
    poly(light,[260,278],[704,239],[710,333],[267,371]);
    poly(shadow,[250,205],[676,136],[690,192],[260,263]);
    for(let k=0;k<6;k++)poly(light,[263+k*68,202-k*11],[300+k*68,196-k*11],[283+k*68,254-k*11],[260+k*68,258-k*11]);
    ellipse(269,254,11,11,accent);
    text(303,291,340,27,ink,keywords);
    for(let n=0;n<3;n++)line(307,395+n*22,635-n*48,368+n*22,3,mid);
    rect(652,395,28,31,accent);
  } else if(kind==="markets"){
    // Blank exchange board and an engraved group of coins. No invented statistics or trends.
    rect(241,159,415,246,ink);rect(255,174,387,215,shadow);
    for(let i=0;i<4;i++)line(269,211+i*45,626,211+i*45,2,mid);
    for(let i=0;i<5;i++)line(293+i*70,184,293+i*70,376,2,mid);
    for(const [x,y,n] of [[376,481,4],[482,483,7],[603,470,9]]){
      for(let k=0;k<n;k++){ellipse(x,y-k*10,63,15,k%2?accent:light);}
      ellipse(x,y-n*10+11,49,8,mid);
    }
  } else if(kind==="technology"){
    poly(ink,[206,339],[481,166],[760,317],[480,501]);
    for(let i=0;i<6;i++){
      line(348+i*31,232-i*9,294+i*26,205-i*10,5,light);
      line(569+i*23,439-i*15,628+i*23,472-i*16,5,accent);
      line(331-i*18,387-i*12,277-i*18,423-i*12,5,mid);
    }
    poly(mid,[337,317],[478,226],[617,310],[478,403]);
    poly(shadow,[337,317],[478,403],[478,424],[337,338]);
    poly(ink,[478,403],[617,310],[617,331],[478,424]);
    for(let i=0;i<3;i++)line(392+i*24,315-i*16,468+i*24,357-i*16,5,light);
  } else if(kind==="health"){
    foldedPage(267,175,219,265);
    for(let i=0;i<4;i++)line(290,273+i*31,452-i*12,273+i*31,4,mid);
    line(552,194,552,292,17,ink);line(594,194,594,292,17,ink);
    poly(light,[541,193],[604,193],[604,206],[595,206],[595,285],[674,414],[671,439],[478,439],[475,414],[551,285],[551,206],[541,206]);
    poly(mid,[528,343],[615,343],[658,421],[491,421]);
    for(const [x,y,r] of [[548,389,9],[583,361,5],[604,400,12]])ellipse(x,y,r,r,light);
    line(620,285,650,285,4,accent); line(621,302,642,302,4,accent);
  } else if(kind==="energy"){
    poly(ink,[231,251],[558,211],[661,350],[333,396]);
    poly(mid,[248,257],[551,224],[636,341],[339,381]);
    for(let i=1;i<6;i++)line(249+i*50,257-i*5,340+i*49,382-i*7,4,light);
    for(let i=1;i<4;i++)line(249+i*22,257+i*30,553+i*21,222+i*30,4,light);
    line(362,392,351,479,13,ink);line(587,363,610,445,13,ink);
    rect(629,364,91,98,ink);rect(651,353,45,12,light);
    poly(accent,[687,373],[655,412],[676,412],[667,445],[702,398],[680,398]);
  } else if(kind==="transport"){
    const aviation = /항공|운항|여객기|공항|airline|airport|aircraft/i.test(title+" "+detail);
    if(aviation){
      poly(light,[224,356],[435,303],[534,156],[580,146],[538,286],[718,247],[758,259],[716,284],[537,330],[437,455],[399,469],[438,351],[307,376],[273,415],[254,416],[265,372]);
      line(309,358,635,277,5,mid);
    }else{
      poly(light,[252,256],[599,202],[681,261],[686,385],[326,447],[250,390]);
      poly(mid,[270,266],[583,220],[627,253],[307,303]);
      poly(ink,[314,320],[627,271],[643,333],[322,385]);
      for(let i=1;i<6;i++)line(318+50*i,317-8*i,323+51*i,384-8*i,5,light);
      poly(accent,[326,405],[666,348],[670,361],[326,421]);
      for(const [x,y] of [[338,429],[619,381]]){ellipse(x,y,25,30,ink);ellipse(x,y,12,15,mid);}
      line(202,491,728,402,6,light);
    }
  } else if(kind==="education"){
    poly(ink,[204,283],[326,228],[482,264],[634,207],[748,232],[717,401],[479,474],[232,439]);
    poly(light,[213,268],[332,216],[479,253],[479,449],[239,414]);
    poly(light,[483,254],[638,196],[735,219],[706,390],[483,449]);
    for(let i=0;i<5;i++){line(256,286+i*20,432,312+i*19,4,mid);line(514,283+i*24,671,236+i*24,4,mid);}
    poly(accent,[566,371],[699,196],[713,210],[578,382],[556,396]);
  } else if(kind==="space"){
    const cx=465,cy=297;
    poly(light,[cx-57,cy-28],[cx+15,cy-71],[cx+84,cy-27],[cx+15,cy+31]);
    poly(mid,[cx-57,cy-28],[cx+15,cy+31],[cx+15,cy+83],[cx-57,cy+19]);
    poly(shadow,[cx+15,cy+31],[cx+84,cy-27],[cx+84,cy+25],[cx+15,cy+83]);
    for(const [x,y] of [[225,336],[569,161]]){
      poly(ink,[x,y],[x+141,y-75],[x+185,y-35],[x+47,y+44]);
      for(let i=1;i<5;i++)line(x+i*27,y-i*15,x+47+i*28,y+42-i*15,3,light);
      line(x+20,y+22,x+162,y-54,3,mid);
    }
    for(let i=0;i<9;i++)ellipse(206+(i*113+seed%57)%540,106+(i*51)%300,2,2,light);
  } else if(kind==="sport"){
    // An empty stadium with track markings applies across sports and depicts no claimed match.
    ellipse(480,347,302,116,ink);ellipse(480,329,304,115,light);ellipse(480,328,271,88,shadow);
    ellipse(480,330,228,65,accent);ellipse(480,331,209,54,light);
    ellipse(480,333,194,46,mid);
    for(const x of [250,688]){
      line(x,279,x,197,9,ink);rect(x-32,177,64,24,ink);
      for(let i=0;i<4;i++)ellipse(x-22+i*15,188,5,5,light);
    }
  } else if(kind==="weather" || kind==="nature"){
    poly(mid,[146,384],[338,186],[461,350],[606,231],[802,399]);
    poly(light,[286,238],[338,186],[384,248],[354,233],[330,244],[322,230]);
    poly(shadow,[145,408],[384,281],[510,370],[660,282],[826,412]);
    poly(light,[235,434],[462,403],[568,408],[486,428],[597,440],[653,462],[483,450],[410,429]);
    if(kind==="weather"){
      for(const [x,y,rx,ry] of [[485,203,51,23],[529,189,48,33],[571,201,40,22]])ellipse(x,y,rx,ry,light);
      for(let i=0;i<5;i++)line(472+24*i,241,464+24*i,259,4,accent);
    }else for(let i=0;i<5;i++){
      const x=299+i*39,y=445-(i%3)*22;rect(x-3,y-38,6,42,ink);poly(ink,[x-19,y-17],[x,y-70],[x+20,y-17]);
    }
  } else if(kind==="city"){
    for(const [x,y,w,h] of [[224,277,107,160],[324,204,108,216],[438,170,121,233],[574,244,103,151],[688,291,60,97]]){
      poly(light,[x,y],[x+w,y-14],[x+w,y+h-14],[x,y+h]);
      poly(shadow,[x+w,y-14],[x+w+19,y+2],[x+w+19,y+h],[x+w,y+h-14]);
      for(let j=0;j<Math.floor(h/35);j++)for(let i=0;i<Math.floor(w/28);i++)rect(x+11+i*25,y+13+j*31,10,14,mid);
    }
  } else {
    // When the subject cannot be safely pictured, depict the verified headline as printed matter.
    pileOfPages(216,469,481,3);
    foldedPage(300,149,368,308);
    text(324,225,293,38,ink,keywords);
    for(let k=0;k<4;k++)line(326,309+k*22,618-k*22,309+k*22,4,mid);
    poly(accent,[621,402],[695,268],[706,277],[632,411],[617,422]);
  }
  return {background:ink, primitives, kind, keywords};
}
