import { driver } from "driver.js";
import "driver.js/dist/driver.css";
export function startTutorial(done:()=>void){
  const targets=[
    {element:".pageTitle",popover:{title:"Seu controle financeiro",description:"Acompanhe seu saldo e seus lançamentos em um só lugar."}},
    {element:".monthPicker",popover:{title:"Escolha o mês",description:"Troque de mês ou crie novos períodos para planejar suas contas."}},
    {element:".newButton",popover:{title:"Registre uma despesa",description:"Adicione contas fixas, variáveis ou parceladas."}},
    {element:'[aria-label="Buscar lançamentos em todos os meses"]',popover:{title:"Encontre seus lançamentos",description:"Pesquise receitas e despesas de qualquer mês."}},
    {element:".mobileNav",popover:{title:"Explore o sistema",description:"Use o menu para acessar despesas, categorias, relatórios e ajustes."}}
  ].filter(s=>{const el=document.querySelector(s.element);return el&&el.getClientRects().length>0});
  const tour=driver({showProgress:true,allowClose:true,animate:!matchMedia("(prefers-reduced-motion: reduce)").matches,nextBtnText:"Próximo",prevBtnText:"Anterior",doneBtnText:"Concluir",progressText:"{{current}} de {{total}}",popoverClass:"saldo-tour",steps:targets,onDestroyed:done});
  tour.drive();return ()=>tour.destroy();
}
