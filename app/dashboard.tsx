"use client";
import { useState, useEffect, useRef, useCallback, lazy, Suspense } from "react";
import {
  CircleAlert,
  CircleCheck,
  Settings,
  Sun,
  Moon,
  Contrast,
  Plus,
  LockKeyhole,
  ShieldCheck,
  CircleHelp,
  LogOut,
  Cookie,
  Eye,
  EyeOff,
  CalendarPlus,
  Search,
} from "lucide-react";
import {
  type Ledger,
  type Access,
  type Op,
  type Category,
  type Income,
  applyOp,
  money,
  empty,
  InputError,
} from "@/lib/ledger";
import { prepareDeletion, remainingSeconds, undoSeconds, type PendingDeletion } from "@/lib/undo";
import { initialTheme, nextTheme, themeClasses, themes, themeLabels, type Theme } from "@/lib/theme";
import { AuthSkeleton, WorkspaceSkeleton } from "./skeleton";
import { InstallButton, InstallHelp, useInstall } from "./install";
import { AppFooter } from "./footer";
import { readWorkspace, workspaceURL, financeSection } from "@/lib/navigation";
import { example } from "@/lib/demo";
import { Navigation, views } from "./navigation";
import { Button, Modal, Switch, HelpText, CategoryContext } from "./ui";
import { Manage, MonthPicker, type Popup } from "./forms";
import { TagTools } from "./tags";
import { BalanceCard, CategoryTools, FinanceWorkspace, type FinanceTab } from "./finance";
import { GlobalSearch } from "./search";
import type { SearchResult } from "@/lib/search";
import { BudgetNotices } from "./budget-alerts";
import { TrashPanel } from "./trash";
import { idleMs, activityInterval } from "@/lib/inactivity";
import { shortcut } from "@/lib/shortcuts";
import { newBudgetAlerts } from "@/lib/insights";
const ImportPanel=lazy(()=>import("./import").then(m=>({default:m.ImportPanel})));
import { Privacy } from "./privacy";
import { Histories } from "./histories";
import { AccessForm, LockScreen, Backup, Security, LinkedAccounts, request, friendlyError, type Call } from "./access";
import {
  Donut,
  Summary,
  Table,
  CategoryPanel,
  Reports,
  filterRows,
  initialFilter,
  type FilterState,
} from "./panels";
type Saved = { theme: boolean; menu: boolean };
const key = "lume.preferencias.v1";
const none = { theme: false, menu: false };
function address(view: number, month: string, demo = false) {
  const url=new URL(workspaceURL(view,month,demo,window.location.hash),window.location.origin);
  if(view===3){const section=financeSection(window.location.search);if(section!=="reports")url.searchParams.set("secao",section);}
  window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
}
function monthNow() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
}
export default function Dashboard() {
  const pwa = useInstall();
  const [appearance, theme] = useState<Theme>(initialTheme),
    [mini, collapse] = useState(false),
    [consent, consentSet] = useState<Saved>(none),
    [draft, draftSet] = useState<Saved>(none),
    [notice, noticeSet] = useState(false);
  const [searchOpen,setSearchOpen]=useState(false);
  const [shortcutHelp,setShortcutHelp]=useState(false);
  const tourLaunched=useRef(false), tourStop=useRef<(()=>void)|null>(null);
  const [tourRequested,setTourRequested]=useState(false);
  const [searchIncome,setSearchIncome]=useState<Income|null>(null);
  const [financeTab,setFinanceTab]=useState<FinanceTab>(()=>typeof window==="undefined"?"reports":financeSection(window.location.search));
  const [view, setView] = useState(0),
    [month, setMonth] = useState("2026-12"),
    [savedLedger, save] = useState<Ledger>(empty);
  const [pendingDeletion, setPendingDeletion] = useState<PendingDeletion | null>(null);
  const [seconds, setSeconds] = useState(undoSeconds);
  const deletionRef = useRef<PendingDeletion | null>(null);
  const deletionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const undoButton = useRef<HTMLButtonElement>(null);
  const ledger = pendingDeletion?.projected ?? savedLedger;
  const [demo, setDemo] = useState(false);
  const [account, setAccount] = useState<Access>({ state: "anonymous" }),
    [ready, setReady] = useState(false),
    [backup, backupSet] = useState("");
  const [popup, pop] = useState<Popup | null>(null),
    [details, showDetails] = useState(false),
    [hidden, hide] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [f, filter] = useState<FilterState>(initialFilter);
  const ref = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pause = useRef(false),
    authEpoch = useRef(0);
  const open = account.state === "open",
    showAccess = !open && !demo;
  const current = ledger.entries.filter((x) => x.date.startsWith(month)),
    rows = filterRows(current, f);
  const show = (n: number) => (hidden ? "••••••" : money(n));
  const announce = useCallback((text: string, error = false) => {
    clearTimeout(ref.current);
    setMsg({ text, error });
    ref.current = setTimeout(() => setMsg(null), error ? 7500 : 3700);
  }, []);
  const clearDeletion = useCallback(() => {
    clearTimeout(deletionTimer.current);
    deletionRef.current = null;
    setPendingDeletion(null);
  }, []);
  function undoDeletion() {
    if (!deletionRef.current) return;
    clearDeletion();
    announce("Exclusão desfeita. A despesa foi mantida.");
  }
  useEffect(() => {
    if (!pendingDeletion) return;
    const tick = () => setSeconds(remainingSeconds(pendingDeletion.expires));
    tick();
    undoButton.current?.focus({ preventScroll: true });
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [pendingDeletion]);
  function close() {
    pop(null);
    setError("");
  }
  function dialog(p: Popup) {
    if (deletionRef.current && ["edit", "amount", "remove", "duplicate", "copy", "month", "export"].includes(p.type)) {
      announce("Desfaça ou aguarde a exclusão antes de alterar ou exportar despesas.", true);
      return;
    }
    setError("");
    pop(p);
  }
  function cookies() {
    draftSet(consent);
    dialog({ type: "cookies" });
  }
  function setMonthView(m: string) {
    setMonth(m);
    address(view, m, demo);
    filter(initialFilter);
  }
  function navigate(v: number) {
    if(v!==3||view!==3)setFinanceTab("reports");
    setView(v);
    address(v, month, demo);
    filter(initialFilter);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function selectFinance(tab:FinanceTab) {
    setFinanceTab(tab);
    const url=new URL(window.location.href);
    if(tab==="reports")url.searchParams.delete("secao");else url.searchParams.set("secao",tab);
    window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
  }
  useEffect(()=>{if(showAccess){setSearchOpen(false);setSearchIncome(null);}},[showAccess]);
  function chooseResult(result: SearchResult) {
    setSearchOpen(false);
    const m=result.item.date.slice(0,7), v=result.kind==="expense"?1:3;
    setMonth(m);navigate(v);address(v,m,demo);
    if(result.kind==="expense") dialog({type:"edit",entry:result.item});
    else { selectFinance("income");setSearchIncome(result.item); }
  }
  function go(c: Category, status = "") {
    navigate(1);
    filter({ ...initialFilter, category: c, status });
  }
  function changeFilter(p: Partial<FilterState>) {
    filter((old) => ({ ...old, page: 0, ...p }));
  }
  function setTheme(next: Theme) {
    theme(next);
    if (consent.theme)
      try {
        localStorage.setItem("lume.theme", next);
      } catch {}
  }
  function setMini() {
    collapse(!mini);
    if (consent.menu)
      try {
        localStorage.setItem("lume.menu", !mini ? "small" : "large");
      } catch {}
  }
  function remember(c: Saved) {
    consentSet(c);
    noticeSet(false);
    close();
    try {
      if (c.theme) localStorage.setItem("lume.theme", appearance);
      else localStorage.removeItem("lume.theme");
      if (c.menu) localStorage.setItem("lume.menu", mini ? "small" : "large");
      else localStorage.removeItem("lume.menu");
      if (c.theme || c.menu) localStorage.setItem(key, JSON.stringify(c));
      else localStorage.removeItem(key);
      announce(
        c.theme || c.menu
          ? "Preferências salvas neste aparelho."
          : "Apenas os cookies essenciais estão ativos.",
      );
    } catch {
      announce("Suas preferências valem só nesta página. O navegador não permitiu salvá-las.", true);
    }
  }
  const process = useCallback((result: Access) => {
    const { ledger: next, backup: code, uri, secret, ...rest } = result;
    if (rest.state) {
      clearDeletion();
      setAccount(rest);
      const fromLogin = window.location.pathname === "/login";
      const route = readWorkspace(fromLogin ? "" : window.location.search);
      const previewing = route.demo && rest.state !== "blocked" && rest.state !== "open" && rest.state !== "mfa";
      setDemo(previewing);
      if (rest.state === "open" && next) {
        save(next);
        const selected = next.months.includes(route.month)
          ? route.month
          : next.months.includes(monthNow()) ? monthNow() : next.months[0];
        setMonth(selected);
        setView(route.view);
        address(route.view, selected);
        document.title = "Saldo em Dia • Finanças pessoais";
      } else if (previewing) {
        const sample = example();
        const selected = sample.months.includes(route.month) ? route.month : "2026-12";
        save(sample);
        setView(route.view);
        setMonth(selected);
        address(route.view, selected, true);
      } else {
        save(empty());
        hide(false);
        backupSet("");
        setMonth("2026-12");
        setView(0);
      }
      pop(null);
      setError("");
      filter(initialFilter);
    } else {
      if (next) { save(next); setMonth(m=>next.months.includes(m)?m:next.months[0]); }
      setAccount((a) => ({ ...a, ...rest }));
    }
    if (code) backupSet(code);
  }, [clearDeletion]);
  const refresh = useCallback(async () => {
    const k = ++authEpoch.current;
    try {
      const r = await request("", {}, window.location.pathname === "/login");
      if (k === authEpoch.current) process(r);
    } catch {
      if (k === authEpoch.current) process({ state: "offline" });
    } finally {
      setReady(true);
    }
  }, [process]);
  useEffect(() => {
    refresh();
    try {
      const raw = localStorage.getItem(key),
        c = raw ? JSON.parse(raw) : none;
      consentSet(c);
      noticeSet(!(c.menu || c.theme));

      if (c.menu) collapse(localStorage.getItem("lume.menu") === "small");
    } catch {
      noticeSet(true);
    }
    const pageShow = (e: PageTransitionEvent) => {
      if (e.persisted) refresh();
    };
    window.addEventListener("pageshow", pageShow);
    return () => {
      clearTimeout(ref.current);
      clearTimeout(deletionTimer.current);
      deletionRef.current = null;
      window.removeEventListener("pageshow", pageShow);
    };
  }, [refresh]);
  useEffect(() => {
    if (!open || !account.ends) return;
    const end = setTimeout(
      () => {
        process({ state: "locked" });
        announce("Para continuar, entre novamente na sua conta.", true);
        refresh();
      },
      Math.max(0, account.ends - Date.now() + 300),
    );
    const check = async () => {
      if (document.hidden || pause.current) return;
      const k = authEpoch.current;
      try {
        const res = await request();
        if (k !== authEpoch.current || pause.current) return;
        if (res.state !== "open") {
          process(res);
          if (res.state !== "blocked") announce("Para continuar, entre novamente na sua conta.", true);
        } else if (res.revision !== account.revision && res.ledger && !popup) {
          if (deletionRef.current) {
            clearDeletion();
            announce("A lista mudou em outra tela. A exclusão foi cancelada.", true);
          }
          save(res.ledger);
          setAccount((a) => ({ ...a, revision: res.revision }));
        }
      } catch {}
    };
    document.addEventListener("visibilitychange", check);
    const sessionCheck = setInterval(check, 60000);
    return () => {
      clearTimeout(end);
      clearInterval(sessionCheck);
      document.removeEventListener("visibilitychange", check);
    };
  }, [open, account.ends, account.revision, process, refresh, popup, announce, clearDeletion]);
  useEffect(()=>{
    if(!open)return;
    let timer:ReturnType<typeof setTimeout>,lastSent=Date.now(),deadline=account.idleEnds??Date.now()+idleMs,locked=false;
    const lock=()=>{
      if(locked)return;locked=true;++authEpoch.current;clearDeletion();process({state:"new"});announce("Sessão bloqueada por inatividade. Entre novamente para continuar.",true);
      void request("logout").catch(()=>{});
    };
    const check=()=>{clearTimeout(timer);const left=deadline-Date.now();if(left<=0){lock();return;}timer=setTimeout(check,left);};
    const activity=()=>{
      if(locked||document.hidden)return;
      if(Date.now()>=deadline){lock();return;}
      deadline=Date.now()+idleMs;check();
      if(Date.now()-lastSent>=activityInterval&&!pause.current){lastSent=Date.now();const epoch=authEpoch.current;void request("activity").then(res=>{if(epoch!==authEpoch.current||locked)return;if(res.state&&res.state!=="open"){process(res);locked=true;}else if(res.idleEnds){deadline=Math.min(deadline,res.idleEnds);check();}}).catch(()=>{});}
    };
    check();
    for(const ev of ["pointerdown","keydown","wheel","touchstart"])window.addEventListener(ev,activity,{passive:true});
    document.addEventListener("visibilitychange",check);
    return ()=>{locked=true;clearTimeout(timer);for(const ev of ["pointerdown","keydown","wheel","touchstart"])window.removeEventListener(ev,activity);document.removeEventListener("visibilitychange",check);};
  },[open,account.idleEnds,process,announce,clearDeletion]);
  const call: Call = async (action, fields) => {
    if (["backupData","restoreBackup","deleteAccount"].includes(action) && (deletionRef.current || pause.current)) throw new InputError("Aguarde a alteração em andamento antes de continuar.");
    if (deletionRef.current) clearDeletion();
    const k = ++authEpoch.current;
    const res = await request(action, fields);
    if (k !== authEpoch.current)
      throw new InputError("Seu acesso mudou em outra tela. Atualize a página para continuar.");
    process(res);
    if(res.deleted) { window.history.replaceState(null,"","/"); announce("Sua conta foi excluída e todos os aparelhos foram desconectados."); }
    if (res.error) {
      if (res.state === "new") announce(res.error, true);
      throw new InputError(res.error);
    }
    if (action === "login" && res.state === "open") announce("Você entrou na sua conta.");
    return res;
  };
  const tourBlocked=!!(notice||popup||backup||details||searchOpen||shortcutHelp||pwa.help);
  function tutorial(){
    if(tourStop.current||tourRequested)return;
    close();
    navigate(0);
    setTourRequested(true);
  }
  // O primeiro acesso espera a área pessoal e os avisos de segurança ficarem livres.
  useEffect(()=>{
    if(!open){tourLaunched.current=false;return;}
    if(ready&&account.tourSeen!==true&&!tourLaunched.current&&!tourBlocked){
      tourLaunched.current=true;tutorial();
    }
  },[open,ready,account.tourSeen,tourBlocked]);
  useEffect(()=>{
    if(showAccess){setTourRequested(false);return;}
    if(!tourRequested||view!==0||tourBlocked||!ready)return;
    let cancelled=false;
    void import("./tutorial").then(({startTutorial})=>{
      if(cancelled)return;
      tourStop.current=startTutorial((seen)=>{
        tourStop.current=null;
        if(cancelled)return;
        setTourRequested(false);
        if(seen&&open&&account.tourSeen!==true)void call("completeTour").catch(()=>announce("Não foi possível salvar sua preferência de tutorial. Você pode revê-lo em Ajustes.",true));
      });
    }).catch(()=>{if(!cancelled){setTourRequested(false);announce("Não foi possível abrir o tutorial. Tente novamente em Ajustes.",true);}});
    return ()=>{cancelled=true;tourStop.current?.();tourStop.current=null;};
  },[tourRequested,view,showAccess,tourBlocked,ready]);
  useEffect(()=>{
    if(showAccess){tourStop.current?.();setShortcutHelp(false);return;}
    const listener=(e:KeyboardEvent)=>{
      const target=e.target as HTMLElement|null;
      if(popup||searchOpen||shortcutHelp||document.querySelector("dialog[open],.driver-active"))return;
      const action=shortcut(e,!!target?.closest("input,textarea,select,[contenteditable=true]"));
      if(action===null)return;e.preventDefault();
      if(action==="search")setSearchOpen(true);
      else if(action==="new")dialog({type:"edit"});
      else if(action==="help")setShortcutHelp(true);
      else navigate(action);
    };
    window.addEventListener("keydown",listener);return ()=>window.removeEventListener("keydown",listener);
  },[showAccess,popup,searchOpen,shortcutHelp,view,month,demo]);
  async function finishDeletion(pending: PendingDeletion) {
    if (deletionRef.current !== pending) return;
    clearTimeout(deletionTimer.current);
    deletionRef.current = null;
    // Mantém a prévia até a resposta, mas bloqueia novas alterações durante o envio.
    if (pending.epoch !== authEpoch.current || pause.current) {
      clearDeletion();
      announce("A exclusão foi cancelada porque sua sessão mudou.", true);
      return;
    }
    pause.current = true;
    setBusy(true);
    try {
      if (pending.demo) save(pending.projected);
      else await call("change", { change: pending.op, revision: pending.revision });
      announce(pending.success + (pending.demo ? " Apenas na demonstração." : ""));
    } catch (err) {
      announce(friendlyError(err, "Não foi possível confirmar a exclusão. Atualize a lista e tente de novo."), true);
      if (!pending.demo) await refresh();
    } finally {
      clearDeletion();
      setBusy(false);
      pause.current = false;
    }
  }
  async function submit(op: Op, success: string, m?: string) {
    if (pause.current) return false;
    if (deletionRef.current) {
      announce("Desfaça ou aguarde a exclusão antes de fazer outra alteração.", true);
      return false;
    }
    if (!ready || (!open && !demo)) {
      announce("Estamos verificando seu acesso. Tente de novo em instantes.", true);
      return false;
    }
    if (op.op === "delete") {
      try {
        const pending = prepareDeletion(savedLedger, op, {
          epoch: authEpoch.current, revision: account.revision, demo: !open, success,
        });
        clearTimeout(ref.current);
        setMsg(null);
        deletionRef.current = pending;
        setPendingDeletion(pending);
        setSeconds(undoSeconds);
        close();
        deletionTimer.current = setTimeout(() => { void finishDeletion(pending); }, undoSeconds * 1000);
        return true;
      } catch (err) {
        setError(friendlyError(err, "Não foi possível preparar a exclusão."));
        return false;
      }
    }
    pause.current = true;
    setBusy(true);
    setError("");
    try {
      const result=open?(await call("change",{change:op,revision:account.revision})).ledger:applyOp(ledger,op);
      if(!open&&result)save(result);
      const alerts=result?newBudgetAlerts(ledger,result,m||month):[];
      if (m) {
        setMonthView(m);
        if (view > 1) {
          navigate(0);
          address(0, m, demo);
        }
      }
      close();
      if (success) announce(success + (alerts.length?" Limite atingido: "+alerts.map(a=>a.category).join(", ")+".":"") + (open ? "" : " Apenas na demonstração."));
      return true;
    } catch (err) {
      const message = friendlyError(
        err,
        "Não foi possível salvar a alteração. Confira sua conexão e tente de novo.",
      );
      if (popup) setError(message);
      else announce(message, true);
      return false;
    } finally {
      setBusy(false);
      pause.current = false;
    }
  }
  async function leave() {
    if (pause.current) return;
    clearDeletion();
    try {
      await call("logout");
      window.history.replaceState(null, "", "/");
      announce("Você saiu da sua conta.");
      refresh();
    } catch {
      announce("Você ainda pode estar conectado. Confira sua conexão e tente sair de novo.", true);
    }
  }
  function preview() {
    if (!ready || open || account.state === "blocked") return;
    save(example());
    setMonth("2026-12");
    setDemo(true);
    hide(false);
    navigate(0);
    address(0, "2026-12", true);
  }
  function access() {
    if (pause.current) return;
    if (open) {
      dialog({ type: "exit" });
      return;
    }
    clearDeletion();
    close();
    setDemo(false);
    save(empty());
    setReady(false);
    navigate(0);
    window.history.replaceState(null, "", "/");
    refresh();
  }
  const toggleTheme = (
    <button
      className="p-nav-bar__button iconBtn"
      aria-label={`Tema atual: ${themeLabels[appearance]}. Usar tema ${themeLabels[nextTheme(appearance)].toLowerCase()}`}
      title={`Tema: ${themeLabels[appearance]}. Toque para alternar`}
      type="button"
      onClick={() => setTheme(nextTheme(appearance))}
    >
      {appearance === "light" ? <Sun /> : appearance === "dark" ? <Moon /> : <Contrast />}
    </button>
  );
  const auth = (
    <AccessForm
      key={account.state + (account.lockReason || "")}
      demo={preview}
      account={account}
      call={call}
      legal={() => showDetails(true)}
      refresh={refresh}
    />
  );
  const table = (
    <Table
      rows={rows}
      f={f}
      set={changeFilter}
      display={show}
      open={dialog}
      toggle={(e) =>
        submit(
          { op: "pay", id: e.id, paid: !e.paid },
          e.paid ? "Despesa marcada como pendente." : "Despesa marcada como paga.",
        )
      }
      busy={busy}
      full={view === 1}
      len={current.length}
    />
  );
  const initialRoute = typeof window !== "undefined" && window.location.pathname !== "/login" ? readWorkspace(window.location.search) : null;
  const loadingWorkspace = !ready && initialRoute && (initialRoute.month || initialRoute.demo);
  const accountTitle = open
    ? "Minha conta"
    : account.state === "new"
      ? "Entrar ou criar conta"
      : account.state === "pending"
        ? "Ativar conta"
        : "Entrar";
  return (
    <CategoryContext.Provider value={ledger.customCategories||[]}>
    <div className={"app " + themeClasses(appearance) + (mini ? " mini" : "")}>
      {loadingWorkspace ? <WorkspaceSkeleton view={initialRoute.view} /> : showAccess ? (
        <LockScreen privacy={() => showDetails(true)} cookies={cookies} theme={<>{!pwa.installed && <InstallButton compact install={pwa.install} />}{toggleTheme}</>}>
          {ready ? (
            auth
          ) : (
            <AuthSkeleton />
          )}
        </LockScreen>
      ) : (
        <>
          <Navigation
            view={view}
            navigate={navigate}
            mini={mini}
            toggle={setMini}
            appearance={appearance}
            setTheme={() => setTheme(nextTheme(appearance))}
            theme={toggleTheme}
            accountTitle={accountTitle}
            access={access}
            open={open}
            help={() => dialog({ type: "help" })}
          />
          <main className={"main " + (notice ? "hasNotice" : "")}>
            <div className="workspace">
              <div className="pageHead">
                <div className="pageTitle">
                  <h1 className="workspaceScreenTitle" key={view} aria-live="polite">
                    {views[view][0]}
                  </h1>
                  <button type="button" className="p-button p-button-borderless p-button-icon-only iconBtn" title="Buscar lançamentos" aria-label="Buscar lançamentos em todos os meses" onClick={()=>setSearchOpen(true)}><Search/></button>
                  {!open && (
                    <button
                      className="badge"
                      onClick={() => dialog({ type: "demo" })}
                      title="Sobre a demonstração"
                    >
                      Demonstração
                    </button>
                  )}
                  {open && view !== 0 && view !== 4 && (
                    <button
                      className="p-button p-button-borderless p-button-icon-only iconBtn"
                      aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}
                      onClick={() => hide(!hidden)}
                    >
                      {hidden ? <EyeOff /> : <Eye />}
                    </button>
                  )}
                </div>
                {view !== 4 && (
                  <div className={"headingActions"+(view===1?" expenseActions":"")}>
                    <MonthPicker
                      month={month}
                      months={ledger.months}
                      pick={setMonthView}
                      add={() => dialog({ type: "month" })}
                    />
                    {view===1&&<div className="importAction"><Suspense fallback={<span className="helper">Preparando importação…</span>}><ImportPanel ledger={ledger} show={show} busy={busy} submit={submit}/></Suspense></div>}
                    <Button kind="primary" className="newButton" onClick={() => dialog({ type: "edit" })}>
                      <Plus />
                      Nova despesa
                    </Button>
                  </div>
                )}
              </div>
              {account.state === "offline" && (
                <p className="offline">
                  Sua sessão não pôde ser verificada. Apenas os exemplos estão disponíveis.{" "}
                  <button className="p-button p-button-borderless textBtn" onClick={refresh}>
                    Reconectar
                  </button>
                </p>
              )}
              <div className="viewContent" key={view}>
              {view === 0 && (
                <>
                  <BudgetNotices ledger={ledger} month={month} show={show} go={()=>navigate(2)}/>
                  <BalanceCard ledger={ledger} month={month} show={show} go={tab=>{navigate(3);selectFinance(tab);}}/>
                  <Summary
                    key={month}
                    items={current}
                    show={show}
                    hidden={hidden}
                    toggle={() => hide(!hidden)}
                    review={(status) => {
                      navigate(1);
                      filter({ ...initialFilter, status });
                    }}
                  />
                  <div className="columns">
                    {table}
                    <Donut key={month} items={current} show={show} go={go} />
                  </div>
                </>
              )}
              {view === 1 && table}
              {view === 2 && <><CategoryTools ledger={ledger} month={month} show={show} submit={submit} busy={busy}/><TagTools ledger={ledger} busy={busy} submit={submit}/><CategoryPanel items={current} show={show} go={go} /></>}
              {view === 3 && (
                <FinanceWorkspace ledger={ledger} month={month} show={show} submit={submit} busy={busy} tab={financeTab} setTab={selectFinance} openExpense={entry=>dialog({type:"edit",entry})} openSubscription={()=>dialog({type:"edit",subscription:true})} openCardExpense={cardId=>dialog({type:"edit",cardId})} searchIncome={searchIncome} clearSearchIncome={()=>setSearchIncome(null)}>
                <Reports
                  ledger={ledger}
                  month={month}
                  show={show}
                  go={(m) => {
                    navigate(0);
                    setMonthView(m);
                    address(0, m, demo);
                  }}
                  open={dialog}
                />
                </FinanceWorkspace>
              )}
              {view === 4 && (
                <div className="settings">
                    <article className="panel setting stack">
                      <h2>
                        <Settings /> Preferências
                      </h2>
                      <ul className="p-list p-list-touch p-list-inset preferences">
                        <li className="p-list-row themePreference">
                          <span className="p-list-title"><Contrast /> Aparência</span>
                          <div className="p-segmented p-segmented-touch themeChoices" role="group" aria-label="Tema do sistema">
                            {themes.map((value) => (
                              <label className="p-segment" key={value}>
                                <input type="radio" name="appearance" value={value} checked={appearance === value} onChange={() => setTheme(value)} />
                                <span>{themeLabels[value]}</span>
                              </label>
                            ))}
                          </div>
                          <small className="p-sublabel">Alto contraste reforça textos, bordas e indicadores sem depender só das cores.</small>
                        </li>
                        <li className="p-list-row spread lineRow">
                          <span className="p-list-title">
                            <EyeOff /> Ocultar valores
                          </span>
                          <Switch label="Ocultar valores" on={hidden} change={() => hide(!hidden)} />
                        </li>
                      </ul>
                      <div className="settingsActions">
                      <Button onClick={() => dialog({ type: "month" })}>
                        <CalendarPlus />
                        Adicionar mês
                      </Button>
                      {!pwa.installed && <InstallButton install={pwa.install} />}
                      {pwa.installed && <p className="helper">Aplicativo instalado neste aparelho.</p>}
                      <Button onClick={cookies}>
                        <Cookie />
                        Preferências de cookies
                      </Button>
                      <Button onClick={() => showDetails(true)}>
                        <ShieldCheck />
                        Privacidade e termos
                      </Button>
                      <Button onClick={() => dialog({ type: "help" })}>
                        <CircleHelp />
                        Como usar o Saldo em Dia
                      </Button>
                      <Button onClick={tutorial}><CircleHelp />Ver tutorial novamente</Button>
                      <TrashPanel ledger={ledger} busy={busy} show={show} submit={submit}/>
                      <Button onClick={()=>setShortcutHelp(true)}>Atalhos de teclado</Button>
                      </div>
                      {open&&<p className="helper">Sua sessão é bloqueada após 15 minutos de inatividade.</p>}
                    </article>
                  {open ? (
                    <><LinkedAccounts account={account} call={call}/><Security account={account} call={call} logout={leave} /><Histories account={account} call={call}/><div className="settingsWide"><Privacy account={account} call={call}/></div></>
                  ) : (
                    <article className="panel setting stack">
                      <h2>
                        <LockKeyhole />
                        Área pessoal
                      </h2>
                      <p>
                        Você está vendo despesas fictícias. Entre na sua conta para salvar lançamentos
                        pessoais.
                      </p>
                      <Button kind="primary" onClick={access}>
                        {accountTitle}
                      </Button>
                      <HelpText />
                    </article>
                  )}
                </div>
              )}
              </div>
              <AppFooter privacy={() => showDetails(true)} cookies={cookies} />
            </div>
          </main>
        </>
      )}
      {!showAccess&&shortcutHelp&&<Modal title="Atalhos de teclado" close={()=>setShortcutHelp(false)}><div className="stack"><p>Use os atalhos fora dos campos de edição.</p><ul className="p-list p-list-touch p-list-inset">{["Alt + 1 — Início","Alt + 2 — Despesas","Alt + 3 — Categorias","Alt + 4 — Relatórios","Alt + 5 — Ajustes","Alt + B — Buscar","Alt + N — Nova despesa","Alt + H — Atalhos"].map(x=><li className="p-list-row" key={x}>{x}</li>)}</ul><Button onClick={()=>setShortcutHelp(false)}>Fechar</Button></div></Modal>}
      {!showAccess && searchOpen && <GlobalSearch ledger={ledger} show={show} close={()=>setSearchOpen(false)} choose={chooseResult}/>}
      {pwa.help && <InstallHelp close={pwa.close} />}
      {popup && (
        <Manage
          allMonths={view === 3}
          start={access}
          key={popup.type + (popup.entry?.id || "")}
          popup={popup}
          ledger={ledger}
          month={month}
          close={close}
          submit={submit}
          filtered={view === 3 ? ledger.entries : rows}
          pick={setMonthView}
          demo={!open}
          error={error}
          busy={busy}
          announce={announce}
        />
      )}
      {popup?.type === "demo" && (
        <Modal title="Modo de demonstração" close={close}>
          <div className="stack">
            <p>
              Os valores são fictícios. Você pode testar tudo aqui. As alterações somem quando você recarregar
              a página ou entrar na sua área pessoal.
            </p>
            <HelpText />
            <Button kind="primary" onClick={access}>
              {accountTitle}
            </Button>
          </div>
        </Modal>
      )}
      {popup?.type === "exit" && (
        <Modal title="Minha conta" close={close}>
          <div className="stack">
            <p>Suas despesas estão salvas na sua área pessoal.</p>
            <Button
              onClick={() => {
                close();
                navigate(4);
              }}
            >
              <Settings />
              Ajustes de segurança
            </Button>
            <Button kind="primary" onClick={leave}>
              <LogOut />
              Sair do Saldo em Dia
            </Button>
          </div>
        </Modal>
      )}
      {backup && <Backup account={account} call={call} value={backup} close={() => backupSet("")} />}
      {popup?.type === "help" && (
        <Modal title="Como usar o Saldo em Dia" close={close}>
          <div className="stack info">
            <Button kind="primary" onClick={tutorial}><CircleHelp />Ver tutorial interativo</Button>
            {!open && (
              <>
                <p>A demonstração é temporária. Entre para acessar sua lista pessoal.</p>
                <Button kind="primary" onClick={access}>
                  {accountTitle}
                </Button>
              </>
            )}
            <h3>Menu e acesso</h3>
            <p>
              No computador, clique em “Abrir” abaixo da marca para expandir o menu. No celular, use a barra
              inferior. Para voltar à tela de login, escolha “Minha conta” e depois “Sair do Saldo em Dia”.
            </p>
            <h3>Registrar e dividir</h3>
            <p>
              Em “Nova despesa”, informe o objeto, o vencimento e o valor integral. Para dividir em partes
              iguais, indique o número de pessoas. Só a sua parte, arredondada ao centavo, entra no total.
            </p>
            <h3>Contas mensais</h3>
            <p>
              Em “Nova despesa”, escolha a data e ative “Repetir todo mês”. Use “Valor fixo” se o valor se
              repete ou “Valor variável” para deixar as próximas contas em branco. Sem término, a conta também
              aparece nos novos meses.
            </p>
            <p>
              Para a fatura do cartão, escolha o dia 10 e “Valor variável”. Toque em “A preencher” quando
              souber o valor. Só os valores informados entram nos totais.
            </p>
            <h3>Pagar e editar</h3>
            <p>
              Toque no status para marcar uma conta como paga ou pendente. Use os três pontos para editar,
              duplicar ou excluir. “Duplicar mês” mantém as regras das contas recorrentes. Em “Editar
              recorrência”, altere este mês e os próximos. Para parar, use “Excluir” e selecione “Este e as
              próximas previsões” a partir do primeiro mês que quer remover. Depois de excluir, você tem 15 segundos para tocar em “Desfazer”.
            </p>
            <h3>Consultar e exportar</h3>
            <p>
              Toque nos cartões do resumo para ver todas as despesas do mês, só as pagas ou só as pendentes.
              Toque no mês para mudar de período ou adicionar outro. No gráfico, escolha Todas, Pagas ou
              Pendentes. Toque em uma categoria para abrir as despesas com esse filtro. Em “Exportar”, escolha
              o período e o formato do arquivo.
            </p>
            <HelpText />
            <button className="p-button p-button-borderless textBtn" onClick={() => showDetails(true)}>
              Privacidade e termos
            </button>
          </div>
        </Modal>
      )}
      {notice && (
        <aside className="cookieBar" aria-label="Privacidade e cookies">
          <div className="cookieContent">
            <i>
              <Cookie />
            </i>
            <div>
              {showAccess ? (
                <p>
                  Cookies essenciais mantêm seu acesso. Salvar tema e menu é opcional.{" "}
                  <button className="p-button p-button-borderless textBtn" onClick={() => showDetails(true)}>
                    Ver termos
                  </button>
                </p>
              ) : (
                <>
                  <b>Privacidade e cookies</b>
                  <p>
                    Cookies essenciais mantêm o acesso. Tema e menu são opcionais. Não informe dados
                    sensíveis.{" "}
                    <button
                      className="p-button p-button-borderless textBtn"
                      onClick={() => showDetails(true)}
                    >
                      Ver termos
                    </button>
                  </p>
                </>
              )}
            </div>
          </div>
          <div className="cookieActions">
            <button className="p-button p-button-borderless textBtn" onClick={cookies}>
              Personalizar
            </button>
            <Button className="compact" onClick={() => remember(none)}>
              Só essenciais
            </Button>
            <Button className="compact" kind="primary" onClick={() => remember({ theme: true, menu: true })}>
              Aceitar todos
            </Button>
          </div>
        </aside>
      )}
      {popup?.type === "cookies" && (
        <Modal title="Preferências de cookies" close={close}>
          <div className="stack">
            <p>
              O acesso usa cookies essenciais. Você escolhe quais preferências o Saldo em Dia pode guardar
              neste navegador. O aplicativo não usa cookies de publicidade.
            </p>
            <div className="spread lineRow">
              <span>Salvar tema</span>
              <Switch
                label="Salvar tema"
                on={draft.theme}
                change={() => draftSet({ ...draft, theme: !draft.theme })}
              />
            </div>
            <div className="spread lineRow">
              <span>Salvar estado do menu</span>
              <Switch
                label="Salvar estado do menu"
                on={draft.menu}
                change={() => draftSet({ ...draft, menu: !draft.menu })}
              />
            </div>
            <p className="helper">Sem opcionais, removemos as preferências e o aviso volta ao recarregar.</p>
            <button className="p-button p-button-borderless textBtn" onClick={() => showDetails(true)}>
              Privacidade e termos
            </button>
            <div className="actions">
              <Button onClick={() => remember(none)}>Rejeitar opcionais</Button>
              <Button kind="primary" onClick={() => remember(draft)}>
                Salvar escolhas
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {details && (
        <Modal title="Privacidade e termos de uso" close={() => showDetails(false)}>
          <div className="stack info">
            <h3>Controle pessoal</h3>
            <p>
              O Saldo em Dia organiza suas despesas. Informe apenas o nome simples da conta, data, valor,
              categoria, divisão e situação. Nunca inclua documentos, dados bancários, senhas de outros
              serviços ou informações sensíveis.
            </p>
            <h3>Sua responsabilidade</h3>
            <p>
              Conferir valores, vencimentos e pagamentos é responsabilidade sua. Marcar uma despesa não paga a
              conta. O Saldo em Dia não realiza operações bancárias nem se responsabiliza por erros nos
              lançamentos, atrasos, perdas ou decisões tomadas com base nos registros, nos limites da lei.
            </p>
            <h3>Dados e acesso</h3>
            <p>
              Para entrar, você precisa confirmar seu e-mail. Suas despesas e seu e-mail ficam protegidos por
              criptografia. A senha não é guardada em texto legível. Para enviar as mensagens de confirmação e
              recuperação, compartilhamos seu endereço com o serviço de envio de e-mails (Supabase ou Brevo).
              A demonstração usa apenas dados fictícios. Você pode excluir lançamentos e exportar os dados.
              Proteja os arquivos baixados.
            </p>
            <h3>Cookies e notificações</h3>
            <p>Ao entrar com Google, Discord, GitHub, Facebook ou LinkedIn, quando disponíveis, o provedor escolhido confirma a identidade da conta social e o Cloudflare Turnstile realiza a verificação contra automação. Esses provedores recebem dados técnicos necessários à operação; não enviamos seus lançamentos a eles. Lembretes opcionais enviam somente um aviso genérico ao aparelho autorizado. <a href="/privacidade.html" target="_blank" rel="noopener noreferrer">Consulte a política de privacidade e a exclusão de dados.</a></p>
            <p>
              Cookies essenciais mantêm as sessões. Com sua autorização, este aparelho lembra o tema e o menu.
              Não exibimos anúncios nem carregamos rastreadores publicitários no aplicativo. Um portal público separado poderá oferecer publicidade não personalizada mediante autorização específica; recusar ou revogar anúncios não altera nenhuma funcionalidade. Aceitar estes termos ou salvar tema e menu não autoriza publicidade no portal. Não compartilhamos seus lançamentos com anunciantes. Ao ativar notificações, o serviço do navegador recebe
              mensagens cifradas para entregar códigos de recuperação. Não compartilhe seus códigos.
            </p>
            <Button kind="primary" onClick={() => showDetails(false)}>
              Entendi
            </Button>
          </div>
        </Modal>
      )}
      {pendingDeletion && !showAccess && (
        <div className="toast feedback undoToast" role="group" aria-label="Exclusão recente">
          <div className="undoMessage">
            <span role="status">{msg?.error ? msg.text : busy ? "Confirmando exclusão…" : "Despesa removida da tela. Desfaça se precisar."}</span>
            {!busy && <small aria-hidden="true">Confirma em {seconds}s</small>}
          </div>
          {!busy && <button type="button" className="p-button p-button-touch undoAction" ref={undoButton} onClick={undoDeletion}>Desfazer</button>}
        </div>
      )}
      {msg && !pendingDeletion && (
        <div
          className={"toast feedback" + (msg.error ? " toastError" : "")}
          role={msg.error ? "alert" : "status"}
        >
          {msg.error ? (
            <CircleAlert size={18} aria-hidden="true" />
          ) : (
            <CircleCheck size={18} aria-hidden="true" />
          )}
          <span>{msg.text}</span>
        </div>
      )}
    </div>
    </CategoryContext.Provider>
  );
}
