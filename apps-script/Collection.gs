const NP_PICK_HEADERS = ['회차(KST)', '선정 시각(KST)', 'X 게시물 ID', '계정', '조회수', '본문', '원문 링크', '게시 시각(epoch ms)'];
const NP_RUN_HEADERS = ['회차(KST)', '완료 시각(KST)', '상태', '조회 계정', '성공 계정', '현재 후보', '선정 ID', '15분 예약 확인', '조회 오류', '회차(epoch ms)'];
const NP_ACCOUNT_HEADERS = ['계정', '이름', '분류', '활성'];
const NP_QUARTER = 15 * 60 * 1000;
const NP_ACCOUNTS = [["yonhaptweet","연합뉴스","통신·방송"],["jtbc_news","JTBC 뉴스","통신·방송"],["kbsnews","KBS 뉴스","통신·방송"],["sbs8news","SBS 뉴스","통신·방송"],["mbcnews","MBC 뉴스","통신·방송"],["ytn24","YTN","통신·방송"],["newsis","뉴시스","통신·방송"],["news1kr","뉴스1","통신·방송"],["kyunghyang","경향신문","신문"],["ohmynews_korea","오마이뉴스","신문"],["chosun","조선일보","신문"],["hanitweet","한겨레","신문"],["joongangilbo","중앙일보","신문"],["hankookilbo","한국일보","신문"],["korea","대한민국 청와대","정부·공공"],["hellopolicy","대한민국 정부","정부·공공"],["rok_mnd","국방부","정부·공공"],["mndspokesperson","국방부 대변인","정부·공공"],["mofa_kr","외교부","정부·공공"],["polinlove","경찰청","정부·공공"],["safeppy","소방청","정부·공공"],["kma_skylove","기상청","정부·공공"],["kma_earthquake","기상청 지진화산정보서비스","정부·공공"],["hankyungmedia","한국경제","경제"],["maekyungsns","매일경제","경제"],["sbsenternews","SBS 연예뉴스","연예·문화"],["studiok_twt","KBS Kpop","연예·문화"],["mnetkr","엠넷","연예·문화"],["sbsnow","SBS","연예·문화"],["mylovekbs","KBS","연예·문화"],["xportsnews","엑스포츠뉴스","연예·스포츠"],["sportalkorea","스포탈코리아","연예·스포츠"],["sportskh","스포츠경향","연예·스포츠"],["tvingdotcom","티빙","연예"],["cjndrama","tvN 드라마","연예"],["kbs_drama","KBS 드라마","연예"],["netflixkr","넷플릭스 코리아","연예"],["blackpink","블랙핑크","연예"],["stray_kids","스트레이 키즈","연예"],["ateezofficial","에이티즈","연예"],["the_nmk","국립중앙박물관","문화"],["mmcakorea","국립현대미술관","문화"],["tnfmk","국립민속박물관","문화"],["doosanartcenter","두산아트센터","문화"],["seoulmuseum","서울역사박물관","문화"],["gogungmuseum","국립고궁박물관","문화"],["changdeokpalace","창덕궁관리소","문화"],["nec_korea","중앙선거관리위원회","정치"],["ccourt_korea","헌법재판소","정치"],["primeministerkr","국무조정실·국무총리비서실","정치"],["uniedusns","국립평화통일민주교육원","정치"],["sisain_editor","시사IN","시사"],["newstapa","뉴스타파","시사"],["mediatodaynews","미디어오늘","시사"],["pressian_news","프레시안","시사"],["thekoreaherald","코리아헤럴드","시사"],["samsungnewsroom","삼성전자 뉴스룸","IT"],["sktelecom","SK텔레콤","IT"],["naver_d2","네이버 D2","IT"],["newsfromgoogle","구글 뉴스룸","IT"],["nvidia","엔비디아","IT"],["ap","AP통신","해외"],["reuters","로이터통신","해외"],["bbcbreaking","BBC 속보","해외"],["nhkworld_news","NHK 월드 뉴스","해외"],["un","유엔","해외"],["unocha","유엔 인도주의업무조정국","해외"],["nasa","미국 항공우주국","과학·환경"],["esa","유럽우주국","과학·환경"],["unep","유엔환경계획","과학·환경"],["daegucity053","대구광역시","지역·생활"],["busancitygovt","부산광역시","지역·생활"],["koreadca","질병관리청","지역·생활"],["fsckorea","금융위원회","경제"],["federalreserve","미국 연방준비제도","경제"],["kleague","한국프로축구연맹 K리그","스포츠"],["kboleague","한국야구위원회 KBO","스포츠"],["thekfa","대한축구협회","스포츠"],["bwfmedia","세계배드민턴연맹","스포츠"],["olympics","올림픽","스포츠"]];

function npTime_(ms) { return Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }

function npHeader_(sh, names) {
  const old = sh.getRange(1, 1, 1, names.length).getDisplayValues()[0];
  names.forEach(function (v, i) { if (!old[i]) sh.getRange(1, i + 1).setValue(v); });
}

function npSheets_() {
  const book = book_();
  if (!book) throw new Error('인스타 자동 뉴스룸 전용 시트에 연결된 프로젝트에서 실행하세요.');
  let accounts = book.getSheetByName('수집 계정');
  if (!accounts) {
    accounts = book.insertSheet('수집 계정');
    npHeader_(accounts, NP_ACCOUNT_HEADERS);
    const data = NP_ACCOUNTS.map(function (a) { return ['@' + a[0], a[1], a[2], true]; });
    accounts.getRange(2, 1, data.length, 4).setValues(data);
    accounts.getRange(2, 4, data.length, 1).insertCheckboxes().setValue(true);
    accounts.setFrozenRows(1);
  }
  const picks = book.getSheetByName('선정 기록') || book.insertSheet('선정 기록');
  const runs = book.getSheetByName('수집 회차') || book.insertSheet('수집 회차');
  npHeader_(picks, NP_PICK_HEADERS);
  npHeader_(runs, NP_RUN_HEADERS);
  return {accounts: accounts, picks: picks, runs: runs};
}

function npTimers_() {
  return ScriptApp.getProjectTriggers().filter(function (t) {
    return t.getHandlerFunction() === 'runNewsPick' && t.getEventType() === ScriptApp.EventType.CLOCK;
  });
}

function npHandles_(sheet) {
  const n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  const handles = new Set();
  sheet.getRange(2, 1, n, 4).getValues().forEach(function (r) {
    const h = String(r[0]).trim().toLowerCase().replace(/^@/, '');
    if (/^[a-z0-9_]{1,15}$/.test(h) && (r[3] === true || String(r[3]).toLowerCase() === 'true' || r[3] === 1)) handles.add(h);
  });
  return Array.from(handles);
}

function npPost_(item, handle) {
  if (!item || item.reposted_by || !item.author || String(item.author.screen_name).toLowerCase() !== handle ||
      typeof item.id !== 'string' || !/^\d{1,20}$/.test(item.id) || typeof item.text !== 'string' || !item.text.trim()) return null;
  const views = typeof item.views === 'string' && /^\d+$/.test(item.views) ? Number(item.views) : item.views;
  if (!Number.isSafeInteger(views) || views < 0) return null;
  const published = typeof item.created_timestamp === 'number' ? item.created_timestamp * 1000 : Date.parse(item.created_at);
  if (!Number.isSafeInteger(published) || published <= 0) return null;
  return {id: item.id, handle: handle, text: item.text.trim(), views: views, published: published,
    url: 'https://x.com/' + handle + '/status/' + item.id};
}

function npFetch_(handles, started, slot) {
  const byId = new Map(), errors = [];
  let attempted = 0, succeeded = 0;
  const offset = handles.length ? Math.floor(slot / NP_QUARTER) % handles.length : 0;
  const ordered = handles.slice(offset).concat(handles.slice(0, offset));
  for (let i = 0; i < ordered.length; i += 8) {
    const batch = ordered.slice(i, i + 8);
    if (Date.now() - started > 240000) { errors.push('실행 시간 경과 / 미조회 ' + (ordered.length - i) + '계정'); break; }
    attempted += batch.length;
    const opts = batch.map(function (h) {
      return {url: 'https://api.fxtwitter.com/2/profile/' + h + '/statuses?count=2', method: 'get',
        headers: {Accept: 'application/json', 'User-Agent': 'NewsroomPick/1.0 (news metrics)'},
        timeoutSeconds: 4, followRedirects: false, muteHttpExceptions: true};
    });
    let responses;
    try { responses = UrlFetchApp.fetchAll(opts); } catch (e) { errors.push(batch.join(',') + ' / 일괄 요청 실패'); continue; }
    responses.forEach(function (res, j) {
      const h = batch[j], status = res.getResponseCode();
      if (status === 204) { succeeded++; return; }
      if (status !== 200) { errors.push(h + ' / ' + status); return; }
      let data;
      try { data = JSON.parse(res.getContentText()); } catch (e) { errors.push(h + ' / JSON'); return; }
      if (!data || data.code !== 200 || !Array.isArray(data.results)) { errors.push(h + ' / 응답 오류'); return; }
      succeeded++;
      data.results.slice(0, 2).forEach(function (item) {
        const p = npPost_(item, h);
        if (p && (!byId.has(p.id) || p.views > byId.get(p.id).views)) byId.set(p.id, p);
      });
    });
  }
  const visible = Array.from(byId.values()).sort(function (a, b) { return b.published - a.published || b.id.localeCompare(a.id); });
  return {attempted: attempted, succeeded: succeeded, visible: visible, errors: errors};
}

function npSlotRow_(sheet, col, value) {
  const len = sheet.getLastRow();
  if (len < 2) return 0;
  const matches = sheet.getRange(2, col, len - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
  return matches ? matches.getRow() : 0;
}

function npNextRow_(sheet) {
  const i = Math.max(2, sheet.getLastRow() + 1);
  if (i > sheet.getMaxRows()) sheet.insertRowsAfter(i - 1, 1);
  return i;
}

function npWrite_(sheet, row, cells, numericCols) {
  const allText = cells.map(function (v) { return SpreadsheetApp.newRichTextValue().setText(String(v)).build(); });
  const range = sheet.getRange(row, 1, 1, cells.length);
  const formats = cells.map(function (_, i) { return numericCols.includes(i) ? '0' : '@'; });
  range.setNumberFormats([formats]);
  // Typed strings (particularly X IDs and headlines beginning '=') must never become numbers or formulas.
  range.setRichTextValues([allText]);
  numericCols.forEach(function (i) { sheet.getRange(row, i + 1).setValue(cells[i]); });
}

function npCollect_(installing, cycle) {
  const started = Date.now(), slot = (cycle || newsroomCycle_(book_(), started)).slot;
  const stamp = npTime_(slot), sheets = npSheets_();
  const managedId = P_().getProperty('NP_TIMER_ID');
  const timer = !!managedId && npTimers_().some(function (t) { return t.getUniqueId() === managedId; });
  const recorded = npSlotRow_(sheets.runs, 10, slot);
  if (recorded) {
    if (installing) sheets.runs.getRange(recorded, 8).setValue(timer);
    return;
  }
  const batch = npFetch_(npHandles_(sheets.accounts), started, slot);
  writeJson_(sub_(root_(),'설정'),'최근 회차 후보.json',{slot,posts:batch.visible.slice(0,20)});
  const count = sheets.picks.getLastRow() - 1;
  const seen = new Set(count > 0 ? sheets.picks.getRange(2, 3, count, 1).getDisplayValues().map(function (r) { return r[0]; }) : []);
  const candidates = batch.visible.filter(function (p) { return !seen.has(p.id); });
  candidates.sort(function (a, b) { return b.views - a.views || b.published - a.published || b.id.localeCompare(a.id); });
  const now = Date.now();
  CacheService.getUserCache().put("rank:"+slot, JSON.stringify(candidates.slice(0,3)), 900);
  const existingRow = npSlotRow_(sheets.picks, 1, stamp);
  let pickedId = '';
  if (existingRow) {
    // A prior execution may have written the pick before its run journal, or the site may have already selected.
    pickedId = String(sheets.picks.getRange(existingRow, 3).getDisplayValue());
  } else if (candidates.length) {
    const p = candidates[0], row = npNextRow_(sheets.picks);
    npWrite_(sheets.picks, row, [stamp, npTime_(now), p.id, '@' + p.handle, p.views, p.text, p.url, p.published], [4, 7]);
    SpreadsheetApp.flush();
    if (sheets.picks.getRange(row, 3).getDisplayValue() !== p.id) throw new Error('선정 글 ID 저장을 확인할 수 없습니다.');
    pickedId = p.id;
  }
  const status = pickedId ? 'selected' : batch.attempted > 0 && batch.succeeded === 0 ? 'failed' : 'empty';
  const journal = npNextRow_(sheets.runs);
  npWrite_(sheets.runs, journal, [stamp, npTime_(now), status, batch.attempted, batch.succeeded, batch.visible.length,
    pickedId, timer ? 'TRUE' : 'FALSE', batch.errors.join('; ').slice(0, 3000), slot], [3, 4, 5, 9]);
  sheets.runs.getRange(journal, 8).setValue(timer);
}
