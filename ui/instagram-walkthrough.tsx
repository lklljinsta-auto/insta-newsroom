"use client";

import { useRef, useState } from "react";
import styles from "./instagram-guide.module.css";

type Choice = [visibleText: string, destination: string];
type Screen = {
  where: string;
  action: string;
  position?: string;
  next?: string;
  choices?: Choice[];
  url?: string;
  photo?: keyof typeof photos;
};

// Coordinates are percentages of the original, cropped Meta screens.
const photos = {
  tutorial: { file: "customize", width: 1590, height: 610, box: [18, 69, 4.7, 8] },
  section: { file: "configuration", width: 1215, height: 349, box: [1, 1, 98, 17] },
  create: { file: "configuration", width: 1215, height: 349, box: [1.4, 87, 13.4, 12] },
  template: { file: "template", width: 602, height: 832, box: [72, 92.8, 26, 5.8] },
  accounts: { file: "token-section", width: 1215, height: 91, box: [1, 5, 98, 84] },
};

const meta = "Meta 개발자";
const ig = "Instagram";
const apps = "https://developers.facebook.com/apps/";
const screens: Record<string, Screen> = {
  start: { where: "인스타 계정 연동", action: "어디까지 진행했나요?", choices: [
    ["처음부터 시작", "profile"], ["Meta 개발자에서 앱을 열었습니다", "cases"],
    ["‘이용 사례 맞춤 설정’이 보입니다", "match"], ["토큰을 복사했습니다", "name"],
  ] },
  profile: { where: "PC · Instagram", action: "프로필", position: "게시할 아이디로 로그인 · 왼쪽 메뉴", url: "https://www.instagram.com/", next: "profileEdit",
    choices: [["이미 비즈니스 또는 크리에이터 계정입니다", "apps"]] },
  profileEdit: { where: ig, action: "프로필 편집", position: "프로필 상단", next: "type" },
  type: { where: ig, action: "계정 유형 및 도구", position: "설정 메뉴", next: "switch" },
  switch: { where: ig, action: "프로페셔널 계정으로 전환", position: "전환 시 프로필이 공개됩니다.", next: "kind" },
  kind: { where: ig, action: "비즈니스 또는 크리에이터", next: "typeNext" },
  typeNext: { where: ig, action: "다음", next: "category" },
  category: { where: ig, action: "계정에 맞는 카테고리 선택", next: "profileFinish" },
  profileFinish: { where: ig, action: "완료", next: "apps" },
  apps: { where: meta, action: "내 앱", position: "앱을 관리할 Facebook 계정으로 로그인", url: apps, choices: [["앱 이름이 보입니다", "appName"], ["아직 앱이 없습니다", "newApp"], ["처음 방문 · 개발자 등록 화면입니다", "register"]] },
  register: { where: "Meta 개발자 등록", action: "다음 (Next)", position: "본인 Facebook 계정으로 로그인 · 약관 확인 후 진행", url: "https://developers.facebook.com/async/registration", next: "verifyUser" },
  verifyUser: { where: "Meta · 계정 확인", action: "인증 코드 입력", position: "화면에서 요청한 전화번호 또는 이메일로 받은 코드", next: "occupation" },
  occupation: { where: "Meta · About you", action: "본인 직업 선택", next: "registerDone" },
  registerDone: { where: "Meta · About you", action: "Complete Registration", position: "등록을 마치면 ‘내 앱’에서 첫 앱을 만들 수 있습니다.", next: "apps" },
  appName: { where: "Meta 개발자 · 내 앱", action: "본인 앱 이름", position: "목록에서 선택하면 앱 대시보드가 열립니다.", next: "cases" },
  newApp: { where: "Meta 개발자 · 내 앱", action: "앱 만들기", next: "appDetails" },
  appDetails: { where: "Meta · 앱 상세 정보", action: "앱 이름 · 앱 연락처 이메일 입력", next: "appNext" },
  appNext: { where: "Meta · 앱 상세 정보", action: "다음", next: "allCases" },
  allCases: { where: "Meta · 이용 사례", action: "모두", position: "이용 사례 필터", next: "caseChoice" },
  caseChoice: { where: "Meta · 이용 사례", action: "Instagram에서 메시지 및 콘텐츠 관리", next: "caseNext" },
  caseNext: { where: "Meta · 이용 사례", action: "다음", next: "business" },
  business: { where: "Meta · 비즈니스", action: "본인 비즈니스 포트폴리오", next: "businessNext", choices: [["목록에 포트폴리오가 없습니다", "businessHome"]] },
  businessHome: { where: "PC · Meta Business Suite", action: "홈 아래의 포트폴리오 이름", position: "왼쪽 위 · 별도 탭", url: "https://business.facebook.com/", next: "businessCreate" },
  businessCreate: { where: "Meta Business Suite", action: "비즈니스 포트폴리오 만들기", next: "businessFields" },
  businessFields: { where: "Meta Business Suite", action: "비즈니스 이름 · 관리자 이름 · 이메일 입력", next: "businessSave" },
  businessSave: { where: "Meta Business Suite", action: "만들기", next: "businessMail" },
  businessMail: { where: "입력한 이메일의 받은편지함", action: "Meta 확인 메일의 이메일 확인 링크", position: "확인 후 Meta 개발자 ‘비즈니스’ 탭으로 복귀", next: "business" },
  businessNext: { where: "Meta · 비즈니스", action: "다음", next: "requirements" },
  requirements: { where: "Meta · 요구 사항", action: "다음", next: "appCreate" },
  appCreate: { where: "Meta · 개요", action: "앱 만들기", next: "cases", choices: [["‘내 앱’ 목록이 열렸습니다", "appName"]] },
  cases: { where: "Meta · 앱 대시보드", action: "이용 사례", position: "왼쪽 메뉴", next: "custom" },
  custom: { where: "Meta · 이용 사례", action: "맞춤 설정", position: "‘Instagram에서 메시지 및 콘텐츠 관리’ 행 오른쪽", next: "match" },
  match: { where: "Meta · 이용 사례 맞춤 설정", action: "지금 보이는 문구를 선택하세요", choices: [
    ["이용 사례를 맞춤 설정하는 방법 알아보기", "tutorial"], ["API setup with Unified login", "unified"],
    ["1. 앱 구성", "config"], ["새로운 구성 만들기", "create"], ["2. 액세스 토큰 생성", "accounts"],
    ["+ Business portfolio", "selectPortfolio"], ["API setup with Instagram login (기존 앱)", "legacyPerm"],
  ] },
  tutorial: { where: "Meta · 이용 사례 맞춤 설정", action: "완료", position: "왼쪽 안내 팝업 오른쪽 아래 · 보라색 버튼", photo: "tutorial", next: "match" },
  selectPortfolio: { where: "Meta · 이용 사례 맞춤 설정", action: "+ Business portfolio", next: "choosePortfolio" },
  choosePortfolio: { where: meta, action: "본인 포트폴리오 이름", next: "match" },
  unified: { where: "Meta · 이용 사례 맞춤 설정", action: "API setup with Unified login", position: "선택하면 ‘Instagram API를 소개합니다’ 아래에 ‘1. 앱 구성’이 표시됩니다.", next: "config" },
  config: { where: "Meta · API setup with Unified login", action: "1. 앱 구성", position: "접혀 있을 때만 줄 맨 오른쪽 ⌄. 펼치면 회색 구성 표가 보입니다.", photo: "section", next: "create",
    choices: [["이미 ‘새로운 구성 만들기’가 보입니다", "create"], ["이미 Instagram용 구성이 선택돼 있습니다", "accounts"]] },
  create: { where: "Meta · 1. 앱 구성", action: "새로운 구성 만들기", position: "회색 표 바로 아래 왼쪽 · 파란 버튼", photo: "create", next: "template" },
  template: { where: "Meta · 로그인 구성 상세 정보 확인", action: "템플릿으로 만들기", position: "팝업 오른쪽 아래 · 초록 버튼. 권한 목록에서 instagram_content_publish 확인", photo: "template", next: "afterTemplate" },
  afterTemplate: { where: "Meta · 앱 구성", action: "지금 보이는 문구를 선택하세요", choices: [["Use this configuration", "useConfig"], ["2. 액세스 토큰 생성", "accounts"]] },
  useConfig: { where: "Meta · 구성 선택", action: "Use this configuration", next: "accounts" },
  legacyPerm: { where: "Meta · 기존 앱의 이용 사례 맞춤 설정", action: "권한 및 기능", next: "legacyBasic" },
  legacyBasic: { where: "Meta · 권한 및 기능", action: "instagram_business_basic 옆 추가", position: "이미 추가됐으면 다음", next: "legacyPublish" },
  legacyPublish: { where: "Meta · 권한 및 기능", action: "instagram_business_content_publish 옆 추가", position: "이미 추가됐으면 다음", next: "legacySetup" },
  legacySetup: { where: meta, action: "API setup with Instagram login", next: "legacyAccounts" },
  legacyAccounts: { where: "Meta · Instagram login", action: "액세스 토큰 생성", next: "accountList" },
  accounts: { where: "Meta · 통합 로그인 화면", action: "2. 액세스 토큰 생성", position: "같은 화면 아래로 스크롤 · ‘로그인 URL’ 아래 줄 오른쪽 ⌄", photo: "accounts", next: "accountList" },
  accountList: { where: "Meta · 액세스 토큰 생성", action: "계정 추가", position: "게시할 아이디가 목록에 없을 때", next: "role", choices: [["내 아이디 옆에 ‘토큰 생성’이 보입니다", "token"], ["Instagram 로그인 창이 열렸습니다", "signIn"]] },
  role: { where: "Meta · 계정 추가", action: "Instagram 테스터", next: "handle", choices: [["역할 선택 창이 열리지 않았습니다", "rolesMenu"]] },
  rolesMenu: { where: "Meta · 앱 대시보드", action: "앱 역할", position: "왼쪽 메뉴", next: "roles" },
  roles: { where: "Meta · 앱 역할", action: "역할", next: "people" },
  people: { where: "Meta · 역할", action: "사람 추가", next: "role" },
  handle: { where: "Meta · Instagram 테스터", action: "게시할 Instagram 사용자 이름 입력", position: "검색 결과에서 해당 아이디 선택", next: "invite" },
  invite: { where: "Meta · Instagram 테스터", action: "추가", next: "websites" },
  websites: { where: "PC · Instagram 웹", action: "앱 및 웹사이트", position: "초대를 받은 아이디로 로그인 · 아래 링크로 해당 화면을 바로 엽니다.", url: "https://www.instagram.com/accounts/manage_access/", next: "invites" },
  invites: { where: "Instagram · 앱 및 웹사이트", action: "테스터 초대", next: "accept" },
  accept: { where: "Instagram · 테스터 초대", action: "수락", position: "내 Meta 앱 이름 옆", next: "backMeta" },
  backMeta: { where: "Meta 개발자 탭으로 복귀", action: "브라우저 새로고침", position: "‘액세스 토큰 생성’ 목록에서 방금 수락한 아이디 확인", next: "token", choices: [["목록이 접혀 있습니다 (통합 로그인)", "accounts"], ["목록이 접혀 있습니다 (Instagram Login)", "legacyAccounts"]] },
  token: { where: "Meta · 액세스 토큰 생성", action: "토큰 생성", position: "게시할 Instagram 아이디 오른쪽", next: "authScreen" },
  authScreen: { where: "Meta · 토큰 생성", action: "지금 열린 창을 선택하세요", choices: [["Continue with Instagram", "continueIg"], ["Instagram 로그인", "signIn"], ["포트폴리오 또는 자산 선택", "assets"], ["권한 승인", "allow"], ["토큰이 표시됐습니다", "copyCheck"]] },
  continueIg: { where: "Meta · 로그인 선택", action: "Continue with Instagram", next: "signIn" },
  signIn: { where: "Instagram 로그인", action: "로그인", position: "게시할 계정의 아이디와 비밀번호 입력", next: "authScreen", choices: [["Meta 계정 목록으로 돌아왔습니다", "token"]] },
  assets: { where: "Meta · 자산 선택", action: "게시할 계정의 포트폴리오 선택", next: "assetIg" },
  assetIg: { where: "Meta · 자산 선택", action: "게시할 Instagram 계정 선택", next: "allow" },
  allow: { where: "Meta · 권한 승인", action: "저장 (Save)", position: "게시할 아이디와 게시 권한 확인 · 기존 Instagram Login 창의 버튼은 ‘허용’", next: "copyCheck" },
  copyCheck: { where: "Meta · 토큰 표시 창", action: "이해합니다 (I understand)", position: "확인란이 표시될 때만", next: "copy" },
  copy: { where: "Meta · 토큰 표시 창", action: "복사", position: "토큰 전체를 복사한 뒤 창을 닫습니다.", next: "copyDone" },
  copyDone: { where: "Meta · 토큰 표시 창", action: "완료", next: "name" },
  name: { where: "뉴스룸 탭 · 인스타 계정 연동", action: "인스타그램 사용자 이름", position: "게시할 계정의 아이디 입력", next: "loginType" },
  loginType: { where: "뉴스룸 · Meta에서 토큰을 발급한 화면", action: "Meta에서 실제로 사용한 메뉴 선택", choices: [["API setup with Unified login", "paste"], ["API setup with Instagram login", "pasteLegacy"]] },
  paste: { where: "뉴스룸 · 인스타 계정 연동", action: "액세스 토큰", position: "Meta에서 복사한 값 붙여넣기", next: "connect" },
  pasteLegacy: { where: "뉴스룸 · 인스타 계정 연동", action: "장기 액세스 토큰", position: "Instagram Login에서 복사한 값 붙여넣기", next: "connect" },
  connect: { where: "뉴스룸 · 인스타 계정 연동", action: "계정 연결", position: "성공하면 ‘연결됨’과 게시할 @아이디가 표시됩니다." },
};

export default function InstagramWalkthrough({ showPanelLink }: { showPanelLink: boolean }) {
  const [trail, setTrail] = useState(["start"]);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = trail[trail.length - 1];
  const screen = screens[current];
  const photo = screen.photo && photos[screen.photo];
  const next = screen.next;
  function navigate(history: string[]) {
    setTrail(history);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function advance(id: string) { navigate([...trail, id]); }
  return <div className={styles.walk}>
    <small>{screen.where}</small>
    <h3 tabIndex={-1} ref={heading}>{screen.action}</h3>
    {screen.position && <p>{screen.position}</p>}
    {screen.url && <a className="guide-link" href={screen.url} target="_blank" rel="noopener noreferrer">{current === "register" ? "Meta 개발자 등록" : screen.action} 열기 ↗</a>}
    {screen.where.startsWith("뉴스룸") && showPanelLink && <button type="button" className="guide-link" onClick={() => document.getElementById("instagram-connect-panel")?.scrollIntoView({block:"start"})}>계정 연결 입력란 보기</button>}
    {photo && <figure className={styles.capture} style={{maxWidth:photo.file === "template" ? "24rem" : "45rem"}}>
      <img src={"https://lklljinsta-auto.github.io/insta-newsroom/instagram-guide/"+photo.file+".webp"} alt={screen.action+"의 위치가 표시된 실제 Meta 화면"} width={photo.width} height={photo.height}/>
      <span aria-hidden="true" style={{left:photo.box[0]+"%",top:photo.box[1]+"%",width:photo.box[2]+"%",height:photo.box[3]+"%"}}/>
    </figure>}
    {screen.choices && <div className={styles.choices}>{screen.choices.map(([label,id])=><button type="button" key={id} className="secondary" onClick={()=>advance(id)}>{label}</button>)}</div>}
    <div className={styles.controls}>
      {trail.length>1 && <button className="secondary" type="button" onClick={()=>navigate(trail.slice(0,-1))}>이전 안내</button>}
      {next && <button className="primary" type="button" onClick={()=>advance(next)}>다음 안내</button>}
      {trail.length>1 && <button className={styles.jump} type="button" onClick={()=>navigate(["start"])}>처음으로</button>}
    </div>
  </div>;
}
