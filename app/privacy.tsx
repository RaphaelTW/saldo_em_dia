import { useState, useEffect } from "react";
import { Archive, Download, History, Trash2 } from "lucide-react";
import { backupArchive, parseBackup, InputError, type Access, type BackupArchive } from "@/lib/ledger";
import { type Call, friendlyError } from "./access";
import { Button, Modal, Note } from "./ui";

const actions = {save:"Despesa cadastrada ou alterada",pay:"Pagamento atualizado",delete:"Despesa excluída",duplicate:"Despesa duplicada",copy:"Despesas copiadas",addMonth:"Mês adicionado",restore:"Backup restaurado",saveIncome:"Receita cadastrada ou alterada",deleteIncome:"Receita excluída",saveCategory:"Categoria personalizada salva",deleteCategory:"Categoria excluída",setBudget:"Orçamento atualizado",saveGoal:"Meta atualizada",deleteGoal:"Meta excluída",installments:"Parcelas criadas",saveWallet:"Carteira salva",deleteWallet:"Carteira excluída",saveCard:"Cartão salvo",deleteCard:"Cartão excluído",saveTransfer:"Transferência registrada",deleteTransfer:"Transferência excluída",payInvoice:"Pagamento de fatura atualizado",importRows:"Lançamentos importados",restoreTrash:"Lançamento restaurado da lixeira",purgeTrash:"Lançamento excluído definitivamente"};
export function Privacy({account,call}:{account:Access;call:Call}) {
  const [removing,setRemoving]=useState(false),[archive,setArchive]=useState<BackupArchive|null>(null),[restoreRevision,setRestoreRevision]=useState<number|undefined>(),[password,setPassword]=useState(""),[code,setCode]=useState(""),[confirmation,setConfirmation]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState("");
  const [emailCode,setEmailCode]=useState("");
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{if(!removing)return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[removing]);
  const sent=!!account.deletionExpires&&account.deletionExpires>now;
  const wait=Math.max(0,Math.ceil(((account.resendAt||0)-now)/1000));
  const reset=()=>{setArchive(null);setRemoving(false);setPassword("");setCode("");setConfirmation("");setEmailCode("");};
  async function act(fn:()=>Promise<void>,message="") {
    setBusy(true);setError("");setSuccess("");
    try{await fn();setSuccess(message);}catch(e){setError(friendlyError(e));}finally{setBusy(false);}
  }
  async function download() {
    await act(async()=>{
      const r=await call("backupData");
      if(!r.ledger) throw new InputError("Não foi possível preparar o backup. Tente novamente.");
      const url=URL.createObjectURL(new Blob([JSON.stringify(backupArchive(r.ledger),null,0)],{type:"application/json"}));
      const a=document.createElement("a");a.href=url;a.download="saldo-em-dia-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    },"Backup preparado. Guarde o arquivo em um lugar seguro.");
  }
  async function choose(file?:File) {
    if(!file)return;
    await act(async()=>{
      if(file.size>1400000)throw new InputError("Este arquivo é grande demais para restaurar.");
      let raw:unknown;try{raw=JSON.parse(await file.text());}catch{throw new InputError("Escolha um arquivo JSON de backup do Saldo em Dia.");}
      const valid=parseBackup(raw);reset();setRestoreRevision(account.revision);setArchive(valid);
    });
  }
  async function restore(e:React.FormEvent) {
    e.preventDefault(); if(!archive||busy)return;
    await act(async()=>{
      await call("restoreBackup",{archive,confirmation,password,code,revision:restoreRevision});
      reset();
    },"Backup restaurado. Seus dados financeiros foram substituídos.");
  }
  async function sendDeletion() {
    await act(async()=>{await call("requestDeletion",{password});setEmailCode("");setNow(Date.now());},"Mensagem de confirmação enviada. Confira sua caixa de entrada.");
  }
  async function cancelDeletion() {
    if(sent) await act(async()=>{await call("cancelDeletion");reset();});
    else reset();
  }
  async function deleteAccount(e:React.FormEvent) {
    e.preventDefault();if(busy||!sent||emailCode.length!==6||confirmation!=="EXCLUIR")return;
    await act(async()=>{await call("deleteAccount",{confirmation,password,code,emailCode});reset();});
  }
  return <article className="panel setting stack">
    <h2><Archive/> Backup e privacidade</h2>
    <p>Baixe uma cópia dos meses, despesas, receitas, categorias, limites, metas, carteiras, cartões, transferências, lixeira e repetições. O arquivo contém seus dados financeiros, sem senha, sessões ou códigos de segurança. Guarde-o em local privado.</p>
    <Button onClick={download} disabled={busy}><Download/> Baixar backup completo</Button>
    <label className="stack"><span>Restaurar backup (.json)</span><input type="file" accept=".json,application/json" className="p-field p-field-touch" disabled={busy} onChange={e=>{void choose(e.target.files?.[0]);e.target.value="";}}/></label>
    <Note error={!archive&&!removing?error:""} success={success}/>
    <h3><History/> Histórico financeiro</h3>
    <p>Últimas 50 alterações confirmadas, registradas a partir desta atualização. Não inclui valores nem senhas.</p>
    <Button disabled={busy} onClick={()=>act(async()=>{await call("securityOverview");},"Histórico atualizado.")}>Atualizar histórico</Button>
    {account.financialHistory?.length ? <ul className="p-list p-list-touch p-list-inset preferences">
      {account.financialHistory.map(ev=><li className="p-list-row privacyEvent" key={ev.revision}>
        <strong>{actions[ev.action]}</strong>
        <small>{new Date(ev.at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})} · {ev.added} incluída(s), {ev.changed} alterada(s), {ev.removed} excluída(s)</small>
      </li>)}
    </ul>:<p className="helper">Nenhuma alteração registrada até agora.</p>}
    <h3>Excluir minha conta</h3>
    <p>Apague os lançamentos, o histórico e o cadastro da sua conta. Todos os dispositivos serão desconectados. Guarde um backup antes de excluir.</p>
    <Button kind="danger" disabled={busy} onClick={()=>{reset();setError("");setSuccess("");setRemoving(true);}}><Trash2/> Excluir minha conta</Button>
    {removing&&<Modal title="Excluir conta definitivamente" close={()=>{void cancelDeletion();}} busy={busy}>
      <form className="stack" onSubmit={deleteAccount}>
        <p>Esta ação não pode ser desfeita pelo Saldo em Dia. Seus dados serão removidos do banco ativo. Cópias de infraestrutura e registros técnicos podem permanecer pelo prazo de retenção do serviço.</p>
        <label>Senha atual<input className="p-field p-field-touch" autoComplete="current-password" type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <p className="helper">Confirme o pedido com o código enviado ao seu e-mail cadastrado ({account.maskedEmail}).</p>
        <Button disabled={busy||!password||wait>0} onClick={sendDeletion}>{wait>0?"Reenviar em "+wait+"s":sent?"Reenviar código":"Enviar código por e-mail"}</Button>
        {sent&&<><p className="helper">{account.viaLink?"Abra o link no mesmo navegador e copie o código exibido.":"Digite o código de seis números que chegou no e-mail."} Válido por {Math.ceil(((account.deletionExpires||0)-now)/60000)} min.</p>
        <label>Código do e-mail<input className="p-field p-field-touch" autoComplete="one-time-code" inputMode="numeric" maxLength={6} required value={emailCode} onChange={e=>setEmailCode(e.target.value.replace(/\D/g,""))}/></label></>}
        {account.mfaEnabled&&<label>Código do autenticador<input className="p-field p-field-touch" autoComplete="one-time-code" inputMode="numeric" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/></label>}
        <label>Digite EXCLUIR<input className="p-field p-field-touch" autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
        <Note error={error} success={success}/>
        <Button kind="danger" type="submit" disabled={busy||!sent||emailCode.length!==6||confirmation!=="EXCLUIR"||!password||(!!account.mfaEnabled&&code.length!==6)}>Excluir definitivamente</Button>
        <Button disabled={busy} onClick={cancelDeletion}>Cancelar</Button>
      </form>
    </Modal>}
    {archive&&<Modal title="Restaurar backup" close={()=>{reset();setError("");}} busy={busy}>
      <form className="stack" onSubmit={restore}>
        <p>O arquivo contém <strong>{archive.ledger.entries.length} despesas</strong> em <strong>{archive.ledger.months.length} meses</strong>. A restauração substitui os lançamentos, metas, categorias e orçamentos atuais. Baixe um backup antes de continuar.</p>
        <label>Senha atual<input className="p-field p-field-touch" autoComplete="current-password" type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
        {account.mfaEnabled&&<label>Código do autenticador<input className="p-field p-field-touch" autoComplete="one-time-code" inputMode="numeric" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/></label>}
        <label>Digite RESTAURAR<input className="p-field p-field-touch" autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
        <Note error={error}/>
        <Button kind="danger" type="submit" disabled={busy||confirmation!=="RESTAURAR"||!password||(!!account.mfaEnabled&&code.length!==6)}>Substituir meus dados financeiros</Button>
        <Button disabled={busy} onClick={reset}>Cancelar</Button>
      </form>
    </Modal>}
  </article>;
}
