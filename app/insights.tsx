import { useState } from "react";
import { ChartNoAxesColumn, CircleAlert, CircleCheck, Calculator, ArrowDownLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { comparePeriod, highestSpending, monthlyInsights, simulatePurchase } from "@/lib/insights";
import { increment, isMonth, parseMoney, period, type Ledger } from "@/lib/ledger";
import { Select } from "./ui";
import { BudgetNotices } from "./budget-alerts";
type Props={ledger:Ledger;month:string;show:(n:number)=>string;go?:()=>void};
const statusLabel={empty:"Ainda sem lançamentos",partial:"Dados incompletos",attention:"Pontos de atenção",balanced:"Sem desequilíbrio previsto nos dados"} as const;
export function InsightsPanel({ledger,month,show}:Props){
  const [comparison,setComparison]=useState("month"),[otherMonth,setOtherMonth]=useState(""),[amount,setAmount]=useState(""),[installments,setInstallments]=useState("1");
  const year=month.slice(0,4),report=monthlyInsights(ledger,month),basePeriod=comparison==="year"?year:month;
  const otherPeriod=comparison==="year"?String(+year-1):otherMonth&&otherMonth!==month?otherMonth:increment(month,-1);
  const current=comparePeriod(ledger,basePeriod),previous=comparePeriod(ledger,otherPeriod),top=highestSpending(ledger,year);
  const max=Math.max(1,current.cost,previous.cost,current.revenue,previous.revenue);
  const delta=previous.cost>0?(current.cost-previous.cost)/previous.cost*100:null;
  const simulated=simulatePurchase(ledger,month,parseMoney(amount),+installments);
  const label=(m:string)=>m.length===4?m:period(m,true);
  const pct=(n:number|null)=>n===null?"Sem referência":Math.round(n*100)+"%";
  return <div className="stack insightsWorkspace">
    <BudgetNotices ledger={ledger} month={month} show={show}/>
    <section className="panel stack financePanel">
      <header className="spread"><h2><ChartNoAxesColumn/> Resumo financeiro · {period(month)}</h2><small>Atualizado automaticamente</small></header>
      <div className="balanceGrid">
        <div><small><ArrowDownLeft size={15}/> Receitas previstas</small><strong>{show(report.b.revenue)}</strong><small>Recebidas: {show(report.b.received)}</small></div>
        <div><small><ArrowUpRight size={15}/> Despesas conhecidas</small><strong>{show(report.b.cost)}</strong><small>Pagas: {show(report.b.paid)}</small></div>
        <div><small>Saldo previsto</small><strong>{show(report.b.balance)}</strong></div><div><small>Saldo realizado</small><strong>{show(report.b.cash)}</strong></div>
      </div>
      {!!report.b.loanNet&&<p className="helper">Movimentação de empréstimos: {show(report.b.loanNet)}. Não entra nas receitas ou despesas.</p>}
      <small>{report.pending} despesa(s) pendente(s) · {report.receivedCount} de {report.incomeCount} receita(s) recebida(s){report.b.missing? " · "+report.b.missing+" valor(es) a preencher":""}</small>
      <h3>Saúde financeira</h3><div className="reservePlanner progressCard"><header className="spread"><strong>{statusLabel[report.level]}</strong>{report.level==="balanced"?<CircleCheck/>:<CircleAlert/>}</header>
      <p className="helper">Indicadores descritivos, calculados a partir do mês selecionado. Não são uma classificação de crédito nem aconselhamento financeiro.</p>
      <div className="balanceGrid"><div><small>Receita comprometida</small><strong>{pct(report.incomeCoverage)}</strong></div><div><small>Despesas marcadas como pagas</small><strong>{pct(report.paidRate)}</strong></div><div><small>Categorias no limite</small><strong>{report.alerts.filter(a=>a.level==="limit").length}</strong></div></div>
      {!report.b.revenue&&<p className="helper">Cadastre as receitas do mês para comparar gastos com os recebimentos.</p>}{!!report.b.missing&&<p className="helper">Informe os valores pendentes para completar a análise.</p>}
      </div>
      <h3><Sparkles size={18}/> Sugestões de organização</h3>
      <div className="stack">
        {report.category.length>0&&<p>Revise a maior categoria de gastos conhecida: <strong>{report.category[0].category}</strong> ({show(report.category[0].total)}). Confira se há lançamentos que podem ser reorganizados sem comprometer necessidades.</p>}
        {report.subscription>0&&<p>As assinaturas cadastradas somam <strong>{show(report.subscription)}</strong> neste mês. Verifique quais serviços ainda utiliza e possíveis duplicidades de assinatura.</p>}
        {report.alerts.length>0&&<p>Revise os limites destas categorias: {report.alerts.map(a=>a.category).join(", ")}.</p>}
        {report.previous.records>0&&report.previous.missing===0&&report.current.missing===0&&report.current.cost>report.previous.cost&&<p>O gasto conhecido aumentou {show(report.current.cost-report.previous.cost)} em relação ao mês anterior. Compare as categorias para entender a diferença.</p>}
        {report.level==="empty"&&<p>Comece cadastrando receitas, despesas e limites para visualizar sugestões.</p>}
        {report.b.balance<0&&<p>O saldo previsto dos lançamentos está negativo. Confira se receitas ou despesas estão faltando e revise o orçamento antes de assumir novos compromissos.</p>}
      </div>
    </section>
    <section className="panel stack financePanel">
      <header className="spread"><h2><ChartNoAxesColumn/> Comparar períodos</h2></header>
      <label className="field">Período<Select value={comparison} onChange={e=>setComparison(e.target.value)}><option value="month">Mês a mês</option><option value="year">Ano a ano</option></Select></label>
      {comparison==="month"&&<label className="field">Comparar com<Select value={otherPeriod} onChange={e=>setOtherMonth(e.target.value)}>{[...new Set([...ledger.months,increment(month,-1)])].filter(m=>m!==month&&isMonth(m)).sort().map(m=><option key={m} value={m}>{period(m,true)}</option>)}</Select></label>}
      {[current,previous].map((x,i)=><article className="progressCard" key={i}><header className="spread"><strong>{label(x.period)}</strong><small>{x.records?x.isYear?x.months+" meses com registros":x.records+" lançamentos":"Sem registros"}</small></header>
        <div className="spread"><small>Receitas previstas</small><b>{show(x.revenue)}</b></div><progress max={max} value={x.revenue} aria-label="Receitas previstas"/>
        <div className="spread"><small>Despesas conhecidas</small><b>{show(x.cost)}</b></div><progress max={max} value={x.cost} aria-label="Despesas conhecidas"/>{!!x.missing&&<small>{x.missing} valor(es) a preencher</small>}</article>)}
      {delta!==null&&current.records>0&&previous.records>0&&<p>{delta===0?"Os gastos conhecidos foram iguais.":Math.abs(delta).toFixed(1).replace(".",",")+"% "+(delta>0?"a mais":"a menos")+" em despesas conhecidas."}</p>}
      <small>{comparison==="year"?"Compare a cobertura de meses registrados. ":""}Totais parciais se houver despesas sem valor; meses sem lançamentos não comprovam ausência de gastos.</small>
      <h3>Meses com maiores despesas · {year}</h3>{top.length===0?<p>Nenhum gasto conhecido neste ano.</p>:top.slice(0,5).map((x,i)=><div className="financeRow" key={x.period}><div className="financeDescription"><strong>{i+1}. {period(x.period)}</strong><small>{x.missing?"Total parcial":"Despesas conhecidas"}</small></div><b>{show(x.cost)}</b></div>)}
    </section>
    <section className="panel stack financePanel">
      <header className="spread"><h2><Calculator/> Simulador de compra</h2><small>Não altera lançamentos</small></header>
      <p>Simule o impacto de uma compra nas previsões, incluindo parcelas futuras. Informe o preço total com eventuais encargos para obter a estimativa.</p>
      <div className="fieldPair"><label className="field">Valor total (R$)<input className="p-field p-field-touch" inputMode="decimal" maxLength={18} placeholder="0,00" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="field">Parcelas<Select value={installments} onChange={e=>setInstallments(e.target.value)}>{Array.from({length:36},(_,i)=><option key={i+1} value={i+1}>{i===0?"À vista":String(i+1)+" parcelas"}</option>)}</Select></label></div>
      {amount&&!simulated.length&&<p className="helper">Informe um valor válido que permita ao menos R$ 0,01 por parcela.</p>}
      {!!simulated.length&&<><div className="balanceGrid"><div><small>Meses com saldo previsto negativo após simulação</small><strong>{simulated.filter(x=>x.after<0).length}</strong></div><div><small>Total simulado</small><strong>{show(parseMoney(amount))}</strong></div></div>
      {simulated.map(x=><article key={x.month} className="progressCard"><header className="spread"><strong>{period(x.month)}</strong><small>Parcela {show(x.parcel)}</small></header><div className="spread"><span>Saldo previsto atual</span><b>{show(x.balance)}</b></div><div className="spread"><span>Saldo após compra</span><b className={x.after<0?"financeNegative":"financePositive"}>{show(x.after)}</b></div>{!!x.missing&&<small>Previsão parcial: {x.missing} despesa(s) sem valor.</small>}</article>)}</>}
      <small>Simulação usa os lançamentos previstos conhecidos; não consulta contas bancárias, não calcula juros e não cria despesas automaticamente.</small>
    </section>
  </div>;
}
