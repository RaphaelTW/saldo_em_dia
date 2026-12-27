import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

export function startTutorial(done: (seen: boolean) => void) {
  const visible = (selector: string) => {
    const el = document.querySelector(selector);
    return !!el && el.getClientRects().length > 0 && !el.closest("[inert]") && getComputedStyle(el).visibility !== "hidden";
  };
  const menu = [".mobileNav", ".sideNav", ".desktopToggle"].find(visible);
  const targets: DriveStep[] = [
    {popover:{title:"Bem-vindo ao Saldo em Dia!",description:"Vamos conhecer os recursos essenciais. Você pode sair a qualquer momento e rever este tutorial em Ajustes."}},
    {element:".pageTitle",popover:{title:"Seu controle financeiro",description:"Acompanhe seu saldo e seus lançamentos em um só lugar."}},
    {element:".monthPicker",popover:{title:"Escolha o mês",description:"Troque de mês ou crie novos períodos para planejar suas contas."}},
    {element:".newButton",popover:{title:"Registre uma despesa",description:"Adicione contas fixas, variáveis ou parceladas."}},
    {element:'[aria-label="Buscar lançamentos em todos os meses"]',popover:{title:"Encontre seus lançamentos",description:"Pesquise receitas e despesas de qualquer mês."}},
    ...(menu ? [{element:menu,popover:{title:"Explore o sistema",description:"Use o menu para acessar despesas, categorias, relatórios e ajustes."}}] : []),
    {popover:{title:"Tudo pronto!",description:"Em Ajustes, escolha Ver tutorial novamente sempre que precisar de ajuda."}}
  ].filter(s=>!s.element||(typeof s.element==="string"&&visible(s.element)));
  const app=document.querySelector(".app"), variant=app?.classList.contains("contrast")?" saldo-tour-contrast":app?.classList.contains("dark")?" saldo-tour-dark":"";
  const tour=driver({showProgress:true,allowClose:true,animate:!matchMedia("(prefers-reduced-motion: reduce)").matches,nextBtnText:"Próximo",prevBtnText:"Anterior",doneBtnText:"Concluir",progressText:"{{current}} de {{total}}",popoverClass:"saldo-tour"+variant,steps:targets,onDestroyStarted:()=>{tour.destroy();done(true);}});
  tour.drive();return ()=>tour.destroy();
}
