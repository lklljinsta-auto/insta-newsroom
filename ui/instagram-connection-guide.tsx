import InstagramWalkthrough from "./instagram-walkthrough";
import { BookOpen, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./instagram-guide.module.css";

const metaApps = "https://developers.facebook.com/apps/";
const invites = "https://www.instagram.com/accounts/manage_access/";
const docs = "https://developers.facebook.com/documentation/instagram-platform/";

function Link({ href, children }: { href: string; children: ReactNode }) {
  return <a className="guide-link" href={href} target="_blank" rel="noopener noreferrer">{children}<ExternalLink size={13} aria-hidden="true" /></a>;
}

function Jump({ step, children }: { step: string; children: ReactNode }) {
  return <button className={styles.jump} type="button" onClick={() => {
    document.getElementById("ig-guide-" + step)?.focus();
  }}>{step} {children}</button>;
}

type Row = [label: ReactNode, location?: ReactNode];

function Steps({ section, rows }: { section: number; rows: Row[] }) {
  return <ol className={styles.rows}>{rows.map(([label, location], index) => {
    const number = section + "-" + (index + 1);
    return <li key={number} tabIndex={-1} id={"ig-guide-" + number}>
      <span className={styles.number}>{number}</span>
      <div><strong>{label}</strong>{location && <small>{location}</small>}</div>
    </li>;
  })}</ol>;
}

function Photo({ file, label, width, height }: { file: string; label: string; width: number; height: number }) {
  const url = "https://lklljinsta-auto.github.io/insta-newsroom/instagram-guide/" + file + ".webp";
  return <details className={styles.details}><summary>{label} · 실제 화면</summary>
    <a href={url} target="_blank" rel="noopener noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.screen} src={url} alt={label} width={width} height={height} loading="lazy" />
    </a>
  </details>;
}

export default function InstagramConnectionGuide({ showPanelLink, connected }: { showPanelLink: boolean; connected: boolean }) {
  return <section className="panel instagram-guide" id="instagram-connection-guide" aria-labelledby="ig-guide-title">
    <div className="panel-head"><h2 id="ig-guide-title">인스타그램 계정 연동 방법</h2><BookOpen size={19} className="panel-icon" /></div>
    {connected ? <details className={styles.reference}><summary>연결 방법 다시 보기</summary><InstagramWalkthrough showPanelLink={showPanelLink}/></details> : <InstagramWalkthrough showPanelLink={showPanelLink}/>}
    <details className={styles.reference}><summary>전체 메뉴 순서 · 휴대폰 안내</summary>
    <ol className="guide-steps">
      <li>
        <h3>Instagram 계정 유형</h3>
        <p>이미 비즈니스·크리에이터 계정이면 <Jump step="2-1">내 앱</Jump></p>
        <details className={styles.details}><summary>개인 계정 · PC에서 전환</summary>
          <Link href="https://www.instagram.com/">Instagram 열기</Link>
          <p>프로필 → 프로필 편집 → 계정 유형 및 도구 → 프로페셔널 계정으로 전환</p>
          <p>비즈니스 또는 크리에이터 → 다음 → 카테고리 선택 → 완료</p>
          <small>전환하면 프로필이 공개됩니다.</small>
        </details>
        <details className={styles.details}><summary>개인 계정 · 휴대폰에서 전환</summary>
          <p>프로필 → 오른쪽 위 ☰ → 설정 및 활동 → 내 인사이트 및 도구 → 계정 유형 및 도구</p>
          <p>프로필 유형 및 도구 → 프로페셔널 프로필로 전환 → 다음 → 카테고리 선택 → 프로페셔널 계정으로 전환</p>
          <p>크리에이터 또는 비즈니스 → 다음 → ‘하나의 로그인으로 모든 프로필을 이용해보세요’가 뜨면 나중에 하기 → 프로페셔널 계정 설정 → 왼쪽 위 ×</p>
          <small>전환하면 프로필이 공개됩니다.</small>
        </details>
      </li>
      <li>
        <h3>Meta 개발자 앱</h3>
        <Steps section={2} rows={[
          [<Link href={metaApps}>내 앱</Link>, "Meta for Developers · 앱 관리자 계정으로 로그인"],
          ["본인의 앱 이름", "내 앱 목록 → 앱 대시보드"],
        ]}/>
        <details className={styles.details}><summary>내 앱 목록이 비어 있을 때 · 앱 만들기</summary>
          <p>내 앱 → 앱 만들기 → 앱 이름·앱 연락처 이메일 입력 → 다음</p>
          <p>이용 사례 → 모두 → Instagram에서 메시지 및 콘텐츠 관리 → 다음</p>
          <p>비즈니스 → 본인 비즈니스 포트폴리오 → 다음 → 요구 사항 → 다음 → 개요 → 앱 만들기</p>
          <p>내 앱 → 방금 만든 앱 이름 → <Jump step="3-1">이용 사례</Jump></p>
        </details>
        <details className={styles.details}><summary>비즈니스 포트폴리오가 없을 때 · PC</summary>
          <Link href="https://business.facebook.com/">Meta Business Suite 열기</Link>
          <p>홈 아래 포트폴리오 이름 → 비즈니스 포트폴리오 만들기 → 비즈니스 및 계정 이름·이름·비즈니스 이메일 주소 입력 → 만들기 → 이메일 주소 확인</p>
        </details>
        <details className={styles.details}><summary>포트폴리오에 Instagram 계정이 없을 때 · PC</summary>
          <Link href="https://business.facebook.com/settings/instagram-accounts">Instagram 프로필 설정 열기</Link>
          <p>본인 포트폴리오 → 왼쪽 계정 → Instagram 프로필 → + 추가 → Add Instagram profile</p>
          <p>Instagram 로그인 → 승인 요청 → 게시할 아이디가 표시된 로그인 버튼 → 완료</p>
        </details>
      </li>
      <li>
        <h3>Meta · 이용 사례 맞춤 설정</h3>
        <Steps section={3} rows={[
          ["이용 사례", "앱 대시보드 왼쪽 메뉴"],
          ["맞춤 설정", "‘Instagram에서 메시지 및 콘텐츠 관리’ 행 오른쪽"],
          ["완료", "‘이용 사례를 맞춤 설정하는 방법 알아보기’ 팝업이 뜰 때만 · 오른쪽 아래"],
          ["API setup with Unified login", "‘이용 사례 맞춤 설정’ 화면의 메뉴 · 선택하면 오른쪽에 ‘Instagram API를 소개합니다’와 ‘1. 앱 구성’ 표시"],
        ]}/>
        <p className={styles.branch}>이미 ‘1. 앱 구성’이 보이면 <Jump step="4-1">1. 앱 구성</Jump> · 파란 ‘새로운 구성 만들기’까지 보이면 <Jump step="4-2">새로운 구성 만들기</Jump></p>
        <Photo file="customize" label="맞춤 설정 화면의 완료 버튼과 1. 앱 구성 위치" width={1590} height={610}/>
        <details className={styles.details}><summary>‘+ Business portfolio’가 표시될 때만</summary>
          <p>+ Business portfolio → 본인 포트폴리오 선택 → API setup with Unified login → <Jump step="4-1">1. 앱 구성</Jump></p>
        </details>
        <details className={styles.details}><summary>기존 앱 · API setup with Instagram login을 사용하는 경우</summary>
          <p>이용 사례 → Instagram에서 메시지 및 콘텐츠 관리 → 맞춤 설정 → 권한 및 기능</p>
          <p>instagram_business_basic 옆 추가 → instagram_business_content_publish 옆 추가</p>
          <p>API setup with Instagram login → 액세스 토큰 생성 → 계정 추가 → 게시할 Instagram 계정 로그인</p>
          <p>테스터 초대가 뜨면 <Jump step="5-6">앱 및 웹사이트</Jump> · 계정이 표시되면 <Jump step="6-1">토큰 생성</Jump></p>
        </details>
      </li>
      <li>
        <h3>Meta · 통합 로그인 화면</h3>
        <Steps section={4} rows={[
          ["1. 앱 구성", "3-4에서 열린 화면 · ‘Instagram API를 소개합니다’ 바로 아래 · 접혀 있으면 줄 맨 오른쪽 ⌄"],
          ["새로운 구성 만들기", "‘호환되는 구성을 찾을 수 없습니다’가 있는 회색 표 바로 아래 왼쪽 · 파란 버튼"],
          ["템플릿으로 만들기", "‘로그인 구성 상세 정보 확인’ 팝업 오른쪽 아래 · 초록 버튼. 권한 목록에서 instagram_basic, instagram_content_publish 확인"],
          ["Use this configuration", "구성 선택 창이 표시될 때만"],
        ]}/>
        <p className={styles.branch}>Instagram용 구성이 이미 선택되어 있으면 <Jump step="5-1">2. 액세스 토큰 생성</Jump></p>
        <Photo file="configuration" label="1. 앱 구성과 새로운 구성 만들기" width={1215} height={349}/>
        <Photo file="template" label="로그인 구성 상세 정보 확인과 템플릿으로 만들기" width={602} height={832}/>
      </li>
      <li>
        <h3>Meta에서 초대 → Instagram에서 수락</h3>
        <Steps section={5} rows={[
          ["2. 액세스 토큰 생성", "같은 Meta 화면 아래로 스크롤 → ‘로그인 URL’ 아래 줄 오른쪽 ⌄"],
          ["계정 추가", <>계정 목록 · 이미 내 아이디 옆에 ‘토큰 생성’이 보이면 <Jump step="6-1">토큰 생성</Jump></>],
          ["Instagram 테스터", "계정 추가 창 · 역할 선택"],
          ["Instagram 사용자 이름 입력 → 본인 계정 선택"],
          ["추가", "테스터 초대 전송"],
          [<Link href={invites}>앱 및 웹사이트</Link>, "새 탭 · 초대받은 Instagram 계정으로 로그인. 직접 경로는 더 보기(☰) → 설정 → 웹사이트 권한 → 앱 및 웹사이트"],
          ["테스터 초대", "Instagram ‘앱 및 웹사이트’ 화면의 탭"],
          ["수락", "내 Meta 앱 이름 옆"],
          ["Meta 개발자 탭 → 새로고침 → 2. 액세스 토큰 생성", "계정 목록에 초대를 수락한 Instagram 아이디 표시"],
        ]}/>
        <details className={styles.details}><summary>계정 추가에서 역할 선택 창이 열리지 않을 때</summary>
          <p>Meta 앱 대시보드 → 앱 역할 → 역할 → 사람 추가 → Instagram 테스터 → Instagram 사용자 이름 → 추가 → <Jump step="5-6">앱 및 웹사이트</Jump></p>
        </details>
        <Photo file="token-section" label="2. 액세스 토큰 생성 펼침 화살표" width={1215} height={91}/>
      </li>
      <li>
        <h3>Meta · 본인 계정 토큰 발급</h3>
        <Steps section={6} rows={[
          ["토큰 생성", "‘2. 액세스 토큰 생성’ 목록 · 게시할 Instagram 아이디 오른쪽"],
          ["Continue with Instagram", "로그인 선택 창이 뜰 때 · 게시할 아이디로 로그인"],
          ["본인 비즈니스 포트폴리오 → 게시할 Instagram 계정", "자산 선택 창이 뜰 때"],
          ["저장 (Save)", "게시 권한 확인 · 기존 Instagram Login 승인 창에서는 ‘허용’"],
          ["이해합니다 (I understand)", "토큰 표시 창 · 확인란이 보일 때"],
          ["복사 → 완료", "복사한 토큰은 뉴스룸의 액세스 토큰 칸에 사용"],
        ]}/>
      </li>
      <li>
        <h3>뉴스룸 · 게시 계정 연결</h3>
        <Steps section={7} rows={[
          ["인스타 계정 연동", "인스타 자동 뉴스룸 탭 · 왼쪽 메뉴"],
          ["인스타그램 사용자 이름", "게시할 Instagram 아이디 입력"],
          ["Meta에서 토큰을 발급한 화면", "통합 로그인은 ‘API setup with Unified login’ 선택 · 기존 앱에서 Instagram Login으로 발급했다면 ‘API setup with Instagram login’ 선택"],
          ["액세스 토큰", "6-6에서 복사한 값 붙여넣기 · 기존 Instagram Login은 ‘장기 액세스 토큰’"],
          ["계정 연결", "연결 성공 시 ‘연결됨’과 @아이디 표시"],
          ["자동 게시 시작", "자동 게시를 원할 때만 · ‘인스타 자동 게시’ 영역"],
        ]}/>
        {showPanelLink && <button className="guide-link" type="button" onClick={() => document.getElementById("instagram-connect-panel")?.scrollIntoView({ block: "start" })}>계정 연결 입력란으로 이동</button>}
      </li>
    </ol>
    </details>
    <div className="guide-reading"><span>Meta 공식 문서</span>
      <Link href={docs + "instagram-api-with-unified-login/get-started"}>Unified Login</Link>
      <Link href={docs + "instagram-api-with-instagram-login/get-started"}>Instagram Login</Link>
    </div>
  </section>;
}
