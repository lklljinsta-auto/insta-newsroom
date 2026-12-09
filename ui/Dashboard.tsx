"use client";

import {
  FormEvent,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { initialDesk, openDesk, openComposer, rpc, otherGoogleAccount, chooseAccount, signIn, watchGoogleOwner, home } from './drive';
import { StoragePanel, AccountPanel, CardsPanel, AiPanel, createCardReader } from './Panels';
import {
  Images,
  Link2,
  Activity,
  Cpu,
  Archive,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Clock3,
  ExternalLink,
  Eye,
  Grid2X2,
  Folder,
  ListFilter,
  Newspaper,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  SquareStack,
  Timer,
  Trash2,
  Users,
  X,
} from "lucide-react";

type Account = {
  handle: string;
  name: string;
  category: string;
  source?: string | null;
  enabled: number | boolean;
  last_status: string | null;
  last_checked: number | null;
};
type Run = {
  slot: number | string;
  started: number;
  finished: number | null;
  status: string;
  attempted: number;
  succeeded: number;
  candidates: number;
  error: string | null;
};
type Post = {
  id: string;
  text: string;
  handle: string;
  views: number;
  url: string;
  published: number;
};
type Pick = Post & { selected: number; slot: string | number };
type Collection = { done: boolean; busy?: boolean; slot: number };
type Snapshot = {
  accounts: Account[];
  runs: Run[];
  picks: Pick[];
  schedule: { status: string; interval: number };
  sheetUrl?: string | null;
  snapshot?: { slot: number; posts: Post[] } | null;
  now: number;
};
type Tab =
  | "overview"
  | "history"
  | "accounts"
  | "publishing"
  | "connection"
  | "drive"
  | "ai-settings";
const tabs = [
  { key: "overview", label: "X 수집 현황", icon: Grid2X2 },
  { key: "history", label: "X 선정 기록", icon: Archive },
  { key: "accounts", label: "X 수집 계정", icon: Users },
  { key: "publishing", label: "인스타 카드뉴스·게시", icon: Images },
  { key: "connection", label: "인스타 계정 연동", icon: Link2 },
  { key: "drive", label: "내 Google Drive", icon: Folder },
  { key: "ai-settings", label: "AI 설정", icon: Cpu },
] as const;
const fmt = new Intl.NumberFormat("ko-KR");
const kst = (ts: number, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...opts }).format(
    ts,
  );
const time = (ts: number | null | undefined) =>
  ts ? kst(ts, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "—";
const dateTime = (ts: number | null | undefined) =>
  ts ? kst(ts, { month: "numeric", day: "numeric" }) + " " + time(ts) : "—";
const dayKey = (ts: number) => Math.floor((ts + 9 * 3600000) / 86400000);
const accountName = (accounts: Account[], handle: string) =>
  accounts.find((a) => a.handle.toLowerCase() === handle.toLowerCase())?.name ||
  "@" + handle;
const headline = (p: Post) =>
  p.text
    .replace(/https?:\/\/\S+/gi, "")
    .trim()
    .split("\n")
    .filter(Boolean)[0] || "제목 없는 게시물";
const safeLink = (p: Post) =>
  /^https:\/\/(?:www\.)?(?:x|twitter)\.com\//i.test(p.url)
    ? p.url
    : "https://x.com/i/web/status/" + encodeURIComponent(p.id);
function readableError(value: unknown) {
  return value instanceof Error ? value.message : "요청을 완료하지 못했습니다.";
}
async function request<T=unknown>(path:string,options?:RequestInit):Promise<T>{
  return rpc(path.replace('/api/',''), typeof options?.body==='string'?JSON.parse(options.body):{});
}
function Stamp({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "blue" | "green" | "amber" | "neutral" | "red";
}) {
  return <span className={"stamp " + tone}>{children}</span>;
}
function runState(run: Run) {
  if (!run.finished && !["failed", "error", "skipped"].includes(run.status))
    return { label: "진행 중", tone: "blue" } as const;
  if (
    ["failed", "error"].includes(run.status) ||
    (run.attempted > 0 && !run.succeeded)
  )
    return { label: "확인 실패", tone: "red" } as const;
  if (run.succeeded < run.attempted)
    return { label: "일부 성공", tone: "amber" } as const;
  if (!run.attempted) return { label: "대상 없음", tone: "neutral" } as const;
  return { label: "완료", tone: "green" } as const;
}
function accountState(a: Account) {
  if (!a.enabled) return { label: "일시정지", tone: "neutral" } as const;
  if (!a.last_checked) return { label: "확인 전", tone: "neutral" } as const;
  if (
    a.last_status &&
    ["ok", "success", "succeeded", "active", "empty", "no_candidates"].includes(
      String(a.last_status).toLowerCase(),
    )
  )
    return { label: "정상", tone: "green" } as const;
  return { label: "확인 필요", tone: "amber" } as const;
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      className="dialog"
      ref={ref}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="닫기"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="empty">
      <SquareStack size={23} />
      <strong>{title}</strong>
      {body && <p>{body}</p>}
    </div>
  );
}
function SourceName({
  accounts,
  handle,
}: {
  accounts: Account[];
  handle: string;
}) {
  return (
    <span className="source-name">
      <span className="x-small" aria-hidden="true">
        𝕏
      </span>
      {accountName(accounts, handle)}
    </span>
  );
}
function PickTable({
  items,
  accounts,
  onSelect,
}: {
  items: Pick[];
  accounts: Account[];
  onSelect: (p: Pick) => void;
}) {
  if (!items.length)
    return (
      <Empty
        title="선정된 게시물이 없습니다"
        body="새 게시물이 선정되면 이곳에 기록됩니다."
      />
    );
  return (
    <div className="scrollbox">
      <table className="data-table">
        <thead>
          <tr>
            <th>선정 시각</th>
            <th>게시물</th>
            <th className="right">조회수</th>
            <th className="narrow">
              <span className="sr-only">상세 보기</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td className="nowrap mono">{dateTime(p.selected)}</td>
              <td className="flexcol">
                <button className="headline-link" onClick={() => onSelect(p)}>
                  {headline(p)}
                </button>
                <span className="source-sub">
                  {accountName(accounts, p.handle)}
                </span>
              </td>
              <td className="right mono">{fmt.format(p.views)}</td>
              <td>
                <a
                  className="external"
                  aria-label="X 원문 열기"
                  href={safeLink(p)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={16} />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Candidates({ data }: { data: Snapshot | null }) {
  const posts = data?.snapshot?.posts ?? [];
  return (
    <details className="panel candidates">
      <summary>
        <span>
          <strong>최근 회차 후보</strong>
          <small>Drive에 저장된 최근 회차 자료</small>
        </span>
        <span className="candidate-count">
          {fmt.format(posts.length)}건 <ChevronRight size={16} />
        </span>
      </summary>
      {posts.length ? (
        <div className="scrollbox">
          <table className="data-table">
            <thead>
              <tr>
                <th>게시 시각</th>
                <th>게시물</th>
                <th className="right">조회수</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id}>
                  <td className="nowrap mono">{dateTime(p.published)}</td>
                  <td>
                    <a
                      href={safeLink(p)}
                      target="_blank"
                      rel="noreferrer"
                      className="headline-link"
                    >
                      {headline(p)}
                    </a>
                    <span className="source-sub">
                      {accountName(data?.accounts ?? [], p.handle)}
                    </span>
                  </td>
                  <td className="right mono">{fmt.format(p.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="이 회차의 개별 후보 목록이 Drive에 없습니다" />
      )}
    </details>
  );
}
function Runs({ runs }: { runs: Run[] }) {
  if (!runs.length)
    return (
      <Empty
        title="아직 수집 기록이 없습니다"
        body="첫 수집을 실행하면 시간대별 결과를 확인할 수 있습니다."
      />
    );
  return (
    <div className="scrollbox">
      <table className="data-table run-table">
        <thead>
          <tr>
            <th>시작 시각</th>
            <th>상태</th>
            <th>응답 계정</th>
            <th className="right">후보 글</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => {
            const s = runState(r);
            return (
              <tr key={r.slot}>
                <td className="mono nowrap">{dateTime(r.started)}</td>
                <td>
                  <Stamp tone={s.tone}>{s.label}</Stamp>
                  {r.error && <small className="run-error">{r.error}</small>}
                </td>
                <td className="mono">
                  {r.succeeded} / {r.attempted}
                </td>
                <td className="right mono">{fmt.format(r.candidates)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
const blankForm = { name: "", handle: "", category: "" };
export default function Home(){
  const [account,setAccount]=useState<any>(initialDesk);
  const [session,setSession]=useState(0);
  const [entryError,setEntryError]=useState('');
  const attempt=useRef(0);
  const loadAccount=useCallback(async(view:'startup'|'refresh')=>{
    const id=++attempt.current;
    setEntryError('');
    try{
      const data=await openDesk(view);
      if(id===attempt.current)setAccount(data);
    }catch(e){
      if(id===attempt.current)setEntryError(readableError(e));
      throw e;
    }
  },[]);
  const refreshIdentity=useCallback(()=>loadAccount('refresh'),[loadAccount]);
  const retry=()=>{void loadAccount('refresh').catch(()=>{});};
  async function login(other:boolean){
    const id=++attempt.current;
    setSession(v=>v+1);setAccount(null);setEntryError('');
    try{
      await signIn(other);
      if(id===attempt.current)await loadAccount('startup');
    }catch(e){if(id===attempt.current)setEntryError(readableError(e));}
  }
  useEffect(()=>{void loadAccount('startup').catch(()=>{});},[loadAccount]);
  useEffect(()=>{if(account?.email)void openComposer().catch(()=>{});},[account?.email]);
  return <Newsroom key={session} account={account} entryError={entryError}
    refreshIdentity={refreshIdentity} retry={retry} login={login}/>;
}
function Newsroom({account,entryError,refreshIdentity,retry,login}:{
  account:any;entryError:string;refreshIdentity:()=>Promise<void>;retry:()=>void;login:(other:boolean)=>void;
}){
  const [googleOwner,setGoogleOwner]=useState('');
  useEffect(()=>watchGoogleOwner(setGoogleOwner),[]);
  const [tab, setTab] = useState<Tab>(() => {
    const requested = window.location.hash.slice(1);
    return tabs.some(t => t.key === requested) ? requested as Tab : "overview";
  });
  const [data, setData] = useState<Snapshot | null>(account?.snapshot??null);
  const [intervalInput,setIntervalInput]=useState("");
  const [savingInterval,setSavingInterval]=useState(false);
  async function saveInterval(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const interval=Number(intervalInput);
    if(savingInterval || !Number.isSafeInteger(interval) || interval<1)return;
    setSavingInterval(true);setError("");setNotice("");
    try{
      const result=await rpc('configure',{action:'collectionInterval',interval});
      setData(current=>current?{...current,schedule:{...current.schedule,interval:result.interval}}:current);
      setIntervalInput("");setNotice('수집 주기를 '+result.interval+'분으로 저장했습니다.');
    }catch(error){setError(readableError(error));}
    finally{setSavingInterval(false);}
  }
  const [timer, setTimer] = useState<number | null>(account?.snapshot?.now??null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const [productionJob, setProductionJob] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [formError, setFormError] = useState("");
  const [removal, setRemoval] = useState<Account | null>(null);
  const [search, setSearch] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyType, setHistoryType] = useState<"picks" | "runs">("picks");
  const [statusFilter, setStatusFilter] = useState("all");
  const fetchGeneration = useRef(0);
  const load = useCallback(async () => {
    const gen = ++fetchGeneration.current;
    try {
      const value: Snapshot = await request<Snapshot>("/api/dashboard");
      if (gen === fetchGeneration.current) {
        setData(value);
        setTimer(value.now);
        setError("");
      }
    } catch (e) {
      if (gen === fetchGeneration.current) setError(readableError(e));
    }
  }, []);
  useEffect(() => {
    if(!account?.email)return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60000);
    return () => clearInterval(id);
  }, [load,account?.email]);
  useEffect(() => {
    const navigate = () => {
      const hash = window.location.hash.slice(1);
      setTab(tabs.some((t) => t.key === hash) ? (hash as Tab) : "overview");
    };
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(()=>{
    const next=account?.snapshot;
    if(next){
      setData(current=>!current||next.now>=current.now?next:current);
      setTimer(current=>Math.max(current||0,next.now));
    }
  },[account?.snapshot]);
  const [readCard]=useState(createCardReader);
  const recentPicks=data?.picks||[];
  const journal=(data as any)?.journal||account?.journal;
  const lastPublished=recentPicks.find(p=>journal?.[p.slot+'/'+p.id]==='published');
  useEffect(()=>{
    if(!account?.email)return;
    const preload=recentPicks.slice(0,2);
    if(lastPublished&&!preload.some(p=>p.id===lastPublished.id))preload.push(lastPublished);
    for(const pick of preload)void readCard(pick).catch(()=>{});
  },[account?.email,recentPicks[0]?.id,recentPicks[1]?.id,lastPublished?.id,readCard]);
  function go(t: Tab) {
    setTab(t);
    const url = new URL(window.location.href);
    url.hash = t;
    try { window.history.replaceState(null, "", url.href); } catch { /* Google embeds may restrict history. */ }
    window.scrollTo({ top: 0 });
  }
  async function collect() {
    if (running) return;
    setRunning(true);
    setNotice("");
    try {
      let result = await request<Collection>("/api/collect", {
        method: "POST",
      });
      const slot = result.slot;
      while (result.done === false && !result.busy && slot != null) {
        result = await request<Collection>("/api/collect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slot }),
        });
      }
      setNotice(
        result.busy
          ? "이미 진행 중인 회차입니다. 완료 후 결과가 표시됩니다."
          : "이번 회차의 수집 결과를 확인했습니다.",
      );
    } catch (e) {
      setNotice(readableError(e));
    } finally {
      await load();
      setRunning(false);
    }
  }
  async function accountChange(payload: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    setFormError("");
    try {
      await request("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await load();
      return true;
    } catch (e) {
      const message = readableError(e);
      setFormError(message);
      setNotice(message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function add(event: FormEvent) {
    event.preventDefault();
    const handle = form.handle.trim().replace(/^@/, "");
    if (!/^[a-zA-Z0-9_]{1,15}$/.test(handle)) {
      setFormError("X 아이디는 영문, 숫자, 밑줄 1~15자로 입력해 주세요.");
      return;
    }
    if (await accountChange({ action: "add", ...form, handle })) {
      setAdding(false);
      setForm(blankForm);
      setNotice("계정을 추가했습니다.");
    }
  }
  const accounts = data?.accounts ?? [],
    picks = data?.picks ?? [],
    runs = data?.runs ?? [],
    latest = picks[0],
    recent = runs[0];
  const enabled = accounts.filter((a) => a.enabled).length,
    todayCount = data
      ? picks.filter((p) => dayKey(p.selected) === dayKey(data.now)).length
      : 0;
  const matching = accounts.filter(
    (a) =>
      [a.name, a.handle, a.category]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim().replace(/^@/, "")) &&
      (statusFilter === "all" ||
        (statusFilter === "enabled" ? !!a.enabled : !a.enabled)),
  );
  const filteredPicks = picks.filter((p) =>
    [p.text, p.handle, accountName(accounts, p.handle)]
      .join(" ")
      .toLowerCase()
      .includes(historySearch.toLowerCase().trim()),
  );
  const schedule = data?.schedule.status;
  const active = schedule === "active";
  const scheduleText = active
    ? "자동 수집 중"
    : schedule === "unavailable"
      ? "예약 미연결"
      : schedule === "pending"
        ? "예약 대기"
        : data
          ? "예약 확인 필요"
          : "불러오는 중";
  const sectionTitle = tabs.find((t) => t.key === tab)?.label ?? "X 수집 현황";
  return (
    <div className="shell" data-screen="common-drive-desk">
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => go("overview")}
          aria-label="인스타 자동 뉴스룸 X 수집 현황"
        >
          <span className="brand-icon" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="brand-title">
            인스타 <b>자동 뉴스룸</b>
          </span>
        </button>
        <nav className="nav" aria-label="주 메뉴">
          {tabs.map(({ key, label, icon: Icon }) => (
            <a
              href={"#" + key}
              onClick={e=>{e.preventDefault();go(key);}}
              key={key}
              className={"nav-item " + (tab === key ? "selected" : "")}
              aria-current={tab === key ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
              {tab === key && <i />}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="foot-icon">
            <Radio size={18} />
          </div>
          <div>
            <strong>수집 스케줄</strong>
            <span>
              <i className={"dot " + (active ? "live" : "")} />
              {scheduleText}
            </span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span className="crumb">
            워크스페이스 <ChevronRight size={14} />{" "}
            <strong>{sectionTitle}</strong>
          </span>
          <div className="session-actions">
          {!account&&googleOwner&&<span className="session-user">{googleOwner}</span>}
          {account&&<button className="session-user" title={account.email} onClick={() => go("ai-settings")}>{account.email}</button>}
          <a href={otherGoogleAccount} target="_top" rel="noreferrer" onClick={e=>{e.preventDefault();login(true);}}>다른 Google 계정으로 로그인</a>
          
          <span className="dateline">
            <CalendarDays size={15} />
            {timer
              ? kst(timer, {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  weekday: "short",
                })
              : "서울 시간"}
            <b>KST</b>
          </span>
          </div>
        </header>
        <main>
          <div className="heading">
            <div>
              <h1>{sectionTitle}</h1>
              <p>
                {tab === "overview"
                  ? "X 계정의 최신 글과 조회수 기준 선정 결과를 확인하세요."
                  : tab === "history"
                    ? "선정된 게시물과 회차별 수집 결과를 확인하세요."
                    : tab === "publishing"
                      ? "선정된 글은 다음 무료 AI 제작 작업에서 카드뉴스로 만들어집니다."
                      : tab === "connection"
                        ? "이 뉴스룸에서 직접 연결한 인스타그램 계정에만 게시합니다."
                        : tab === "drive"
                          ? "수집 기록, 원고와 카드 이미지를 본인의 Google Drive에 보관하세요."
                          : tab === "ai-settings"
                          ? "본인 계정에서 사용할 AI와 예약 작업을 설정하세요."
                          : "수집할 X 계정을 추가하거나 일시정지하세요."}
              </p>
              {tab !== "drive" && <a className="drive-location" href="#drive" onClick={e=>{e.preventDefault();go("drive");}}><Folder size={15}/>내 Drive 저장 위치</a>}
            </div>
            {!account ? null : tab === "accounts" ? (
              <button
                className="primary"
                onClick={() => {
                  setAdding(true);
                  setFormError("");
                }}
              >
                <Plus size={18} />
                X 계정 추가
              </button>
            ) : tab === "overview" || tab === "history" ? (
              <button
                className="primary"
                disabled={running || !data}
                onClick={collect}
              >
                <RefreshCw size={17} className={running ? "spin" : ""} />
                {running ? "수집 중" : "지금 수집"}
              </button>
            ) : tab === "publishing" ? (
              <button className="secondary" onClick={() => go("ai-settings")}>
                <Cpu size={16} />
                AI 설정
              </button>
            ) : null}
          </div>
          {entryError && <div className="alert" role="alert"><CircleAlert size={17}/><span>{entryError}</span>
            <button onClick={retry}>다시 시도</button>
            {!account&&<a href={chooseAccount} target="_top" onClick={e=>{e.preventDefault();login(false);}}>Google 계정으로 로그인</a>}
          </div>}
          {tab==="ai-settings" && <AiPanel owner={googleOwner}/> }
          {!account && tab!=="ai-settings" && !entryError &&
            <p className="notice" role="status">내 Drive에서 뉴스룸 자료를 불러오는 중입니다.</p>}
          {(account||tab==="overview") && <>
          {error &&
            tab !== "publishing" &&
            tab !== "connection" &&
            tab !== "drive" && tab !== "ai-settings" && (
              <div className="alert" role="alert">
                <CircleAlert size={17} />
                <span>{error}</span>
                <button onClick={() => void load()}>다시 시도</button>
              </div>
            )}
          {notice &&
            tab !== "publishing" &&
            tab !== "connection" &&
            tab !== "drive" && tab !== "ai-settings" && (
              <div className="notice" role="status">
                <span>{notice}</span>
                <button
                  className="icon-btn"
                  aria-label="알림 닫기"
                  onClick={() => setNotice("")}
                >
                  <X size={16} />
                </button>
              </div>
            )}
          {tab === "overview" && (
            <>
              {account && !account.root && <div className="drive-setup-notice"><span>개인 파일을 저장할 Google Drive를 연결하세요.</span><button className="secondary" onClick={() => go("drive")}>내 Google Drive 연결</button></div>}
              <div className="stats">
                <Metric
                  icon={<Users size={19} />}
                  label="수집 대상 계정"
                  value={data ? fmt.format(enabled) : "—"}
                  unit="개"
                  detail={
                    data
                      ? "전체 " + fmt.format(accounts.length) + "개 계정"
                      : ""
                  }
                />
                <Metric
                  icon={<Newspaper size={19} />}
                  label="최근 회차 후보"
                  value={recent ? fmt.format(recent.candidates) : "—"}
                  unit="건"
                  detail={
                    recent
                      ? "계정 " + recent.succeeded + "개 응답"
                      : data ? "아직 수집 전" : ""
                  }
                />
                <Metric
                  icon={<Archive size={19} />}
                  label="오늘 선정"
                  value={data ? fmt.format(todayCount) : "—"}
                  unit="건"
                  detail="한국 시간 기준"
                />
                <Metric
                  icon={<Timer size={19} />}
                  label="수집 주기"
                  value={data ? String(data.schedule.interval) : "—"}
                  unit="분"
                  detail={scheduleText}
                />
              </div>
              {data&&<form onSubmit={saveInterval} className="panel desk-fields">
                <label>수집 주기(분) <input aria-label="수집 주기(분)" type="number" min="1" step="1" required value={intervalInput} placeholder={String(data.schedule.interval)} onChange={e=>setIntervalInput(e.target.value)} /></label>{" "}
                <button type="submit" className="secondary" disabled={savingInterval||!intervalInput}>{savingInterval?'저장 중':'수집 주기 저장'}</button>
              </form>}
              <div className="dashboard-grid">
                <section className="feature">
                  <div className="feature-top">
                    <span className="label">
                      <span className="feature-square">
                        <Newspaper size={17} />
                      </span>
                      최근 선정 뉴스
                    </span>
                    {latest && (
                      <span className="feature-time">
                        {dateTime(latest.selected)} 선정
                      </span>
                    )}
                  </div>
                  {latest ? (
                    <>
                      <div className="hero-source">
                        <i />
                        {accountName(accounts, latest.handle)}
                      </div>
                      <h2 className="feature-title">{headline(latest)}</h2>
                      <div className="feature-bottom">
                        <span className="hero-views">
                          <Eye size={18} />
                          <strong>{fmt.format(latest.views)}</strong>회
                        </span>
                        <button
                          className="light-btn"
                          onClick={() => {
                            setProductionJob(latest.id);
                            go("publishing");
                          }}
                        >
                          인스타 카드뉴스 보기 <ChevronRight size={15} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="feature-placeholder">
                      <h2>
                        {data
                          ? "첫 선정을 기다리고 있습니다"
                          : "선정 자료를 불러오는 중입니다"}
                      </h2>
                      <p>조회수가 가장 높은 미선정 글이 이곳에 표시됩니다.</p>
                    </div>
                  )}
                </section>
                <section className="panel run-summary">
                  <div className="panel-head">
                    <h2>최근 수집 상태</h2>
                    <Activity className="panel-icon" size={19} />
                  </div>
                  <dl>
                    <div>
                      <dt>시작 시각</dt>
                      <dd>{dateTime(recent?.started)}</dd>
                    </div>
                    <div>
                      <dt>응답 계정</dt>
                      <dd>
                        {recent
                          ? recent.succeeded + " / " + recent.attempted + "개"
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>완료 시각</dt>
                      <dd>{time(recent?.finished)}</dd>
                    </div>
                  </dl>
                  <div className="summary-foot">
                    {recent ? (
                      <Stamp tone={runState(recent).tone}>
                        {runState(recent).label}
                      </Stamp>
                    ) : (
                      <Stamp>{data?"수집 전":"—"}</Stamp>
                    )}
                    <span>회차당 최대 1건 선정</span>
                  </div>
                </section>
              </div>
              <Candidates data={data} />
              <section className="panel records">
                <div className="panel-head">
                  <h2>최근 선정 기록</h2>
                  <button
                    className="text-btn"
                    onClick={() => {
                      go("history");
                      setHistoryType("picks");
                    }}
                  >
                    전체 보기 <ChevronRight size={16} />
                  </button>
                </div>
                <PickTable
                  items={picks.slice(0, 5)}
                  accounts={accounts}
                  onSelect={setPick}
                />
              </section>
            </>
          )}
          {tab === "history" && (
            <section className="panel records">
              <div className="tools">
                <div className="switcher">
                  <button
                    className={historyType === "picks" ? "on" : ""}
                    onClick={() => setHistoryType("picks")}
                  >
                    선정 글
                  </button>
                  <button
                    className={historyType === "runs" ? "on" : ""}
                    onClick={() => setHistoryType("runs")}
                  >
                    수집 회차
                  </button>
                </div>
                {data?.sheetUrl &&
                  /^https:\/\/docs\.google\.com\/spreadsheets\//.test(
                    data.sheetUrl,
                  ) && (
                    <a
                      href={data.sheetUrl}
                      className="sheet-link"
                      target="_blank"
                      rel="noreferrer"
                    >
                      구글 시트 열기 <ExternalLink size={13} />
                    </a>
                  )}
                {historyType === "picks" && (
                  <label className="search">
                    <Search size={17} />
                    <input
                      aria-label="기사 또는 계정 검색"
                      placeholder="기사 또는 계정 검색"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                    />
                  </label>
                )}
              </div>
              {historyType === "picks" ? (
                filteredPicks.length || !historySearch ? (
                  <PickTable
                    items={filteredPicks}
                    accounts={accounts}
                    onSelect={setPick}
                  />
                ) : (
                  <Empty title="검색 결과가 없습니다" />
                )
              ) : (
                <Runs runs={runs} />
              )}
            </section>
          )}
          {tab === "accounts" && (
            <section className="panel records">
              <div className="tools">
                <label className="search">
                  <Search size={17} />
                  <input
                    aria-label="계정 검색"
                    placeholder="이름 또는 아이디 검색"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <label className="filter">
                  <ListFilter size={16} />
                  <select
                    aria-label="계정 상태 필터"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">전체 계정</option>
                    <option value="enabled">수집 대상</option>
                    <option value="paused">일시정지</option>
                  </select>
                </label>
              </div>
              {!matching.length ? (
                <Empty
                  title={
                    accounts.length
                      ? "조건에 맞는 계정이 없습니다"
                      : "등록된 계정이 없습니다"
                  }
                />
              ) : (
                <div className="scrollbox">
                  <table className="data-table accounts-table">
                    <thead>
                      <tr>
                        <th>계정</th>
                        <th>분류</th>
                        <th>최근 상태</th>
                        <th>최근 확인</th>
                        <th className="right">관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matching.map((a) => (
                        <tr key={a.handle}>
                          <td>
                            <strong>{a.name || a.handle}</strong>
                            <span className="source-sub">
                              <a
                                href={"https://x.com/" + a.handle}
                                target="_blank"
                                rel="noreferrer"
                              >
                                @{a.handle}
                              </a>
                              {a.source && (
                                <>
                                  {" "}
                                  ·{" "}
                                  <a
                                    href={a.source}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    공식 출처
                                  </a>
                                </>
                              )}
                            </span>
                          </td>
                          <td>{a.category || "미분류"}</td>
                          <td>
                            <Stamp tone={accountState(a).tone}>
                              {accountState(a).label}
                            </Stamp>
                          </td>
                          <td className="mono">{dateTime(a.last_checked)}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                disabled={busy}
                                type="button"
                                className="icon-btn"
                                aria-label={
                                  a.handle +
                                  (a.enabled ? " 일시정지" : " 수집 재개")
                                }
                                title={a.enabled ? "일시정지" : "수집 재개"}
                                onClick={() =>
                                  void accountChange({
                                    action: "toggle",
                                    handle: a.handle,
                                    enabled: !a.enabled,
                                  })
                                }
                              >
                                {a.enabled ? (
                                  <Pause size={16} />
                                ) : (
                                  <Play size={16} />
                                )}
                              </button>
                              <button
                                disabled={busy}
                                className="icon-btn danger"
                                type="button"
                                aria-label={a.handle + " 삭제"}
                                title="삭제"
                                onClick={() => {
                                  setFormError("");
                                  setRemoval(a);
                                }}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {tab==="drive" && <StoragePanel data={account} refresh={refreshIdentity}/>}
          {tab==="connection" && <AccountPanel data={account} refresh={refreshIdentity}/>}
          {tab==="publishing" && <CardsPanel read={readCard} journal={(data as any)?.journal||account.journal} picks={picks} accounts={accounts} initial={productionJob} data={account} connect={()=>go("connection")}/>}
          </>}
        </main>
      </div>
      {pick && (
        <Modal title="선정 게시물" onClose={() => setPick(null)}>
          <div className="preview-sheet">
            <div className="preview-top">
              <span>인스타 자동 뉴스룸</span>
              <span>선정 원문</span>
            </div>
            <h3>{headline(pick)}</h3>
            <div className="preview-by">
              <SourceName accounts={accounts} handle={pick.handle} />
            </div>
          </div>
          <div className="pick-details">
            <span>
              <Eye size={16} />
              {fmt.format(pick.views)}회
            </span>
            <span>
              <Clock3 size={16} />
              {dateTime(pick.selected)} 선정
            </span>
          </div>
          <p className="post-text">{pick.text}</p>
          <a
            className="secondary"
            href={safeLink(pick)}
            target="_blank"
            rel="noreferrer"
          >
            X 원문 열기 <ExternalLink size={15} />
          </a>{" "}
          <button
            className="primary"
            onClick={() => {
              setProductionJob(pick.id);
              setPick(null);
              go("publishing");
            }}
          >
            인스타 카드뉴스 보기
          </button>
        </Modal>
      )}
      {adding && (
        <Modal title="X 계정 추가" onClose={() => setAdding(false)}>
          <form className="account-form" onSubmit={add}>
            <label>
              X 아이디
              <input
                autoFocus
                required
                autoComplete="off"
                value={form.handle}
                onChange={(e) => setForm({ ...form, handle: e.target.value })}
                placeholder="@yonhaptweet"
              />
            </label>
            <label>
              표시 이름 <small>선택</small>
              <input
                maxLength={70}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="예: 연합뉴스"
              />
            </label>
            <label>
              분류 <small>선택</small>
              <input
                maxLength={40}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="예: 언론"
              />
            </label>
            {formError && (
              <p role="alert" className="form-error">
                {formError}
              </p>
            )}
            <div className="dialog-actions">
              <button
                className="secondary"
                type="button"
                onClick={() => setAdding(false)}
              >
                취소
              </button>
              <button className="primary" disabled={busy}>
                <Plus size={16} />
                {busy ? "추가 중" : "계정 추가"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {removal && (
        <Modal title="계정 삭제" onClose={() => setRemoval(null)}>
          <p className="confirm-copy">
            @{removal.handle} 계정을 수집 목록에서 삭제할까요?
          </p>
          {formError && <p className="form-error">{formError}</p>}
          <div className="dialog-actions">
            <button className="secondary" onClick={() => setRemoval(null)}>
              취소
            </button>
            <button
              className="delete-btn"
              disabled={busy}
              onClick={async () => {
                if (
                  await accountChange({
                    action: "remove",
                    handle: removal.handle,
                  })
                ) {
                  setRemoval(null);
                  setNotice("계정을 삭제했습니다.");
                }
              }}
            >
              삭제
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Metric({
  icon,
  label,
  value,
  unit,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  unit: string;
  detail: string;
}) {
  return (
    <div className="metric">
      <div className="metric-label">
        <span>{label}</span>
        {icon}
      </div>
      <div className="metric-num">
        {value}
        {value !== "—" && <small>{unit}</small>}
      </div>
      <span className="metric-note">{detail}</span>
    </div>
  );
}
