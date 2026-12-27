import { empty, type Entry, type Category } from "./ledger";

// A amostra é descartada ao entrar ou recarregar e nunca é gravada no banco.
export function example() {
  const ledger = empty();
  const data: [number, string, Category, number, boolean, number?][] = [
    [3, "Aluguel", "Moradia", 280000, true, 2],
    [5, "Supermercado", "Alimentação", 64890, true],
    [7, "Internet", "Serviços", 10990, false],
    [10, "Combustível", "Transporte", 32000, true],
    [12, "Energia elétrica", "Moradia", 18360, false],
    [15, "Academia", "Saúde", 12990, true],
    [20, "Restaurante", "Alimentação", 16450, false],
    [22, "Streaming", "Lazer", 8490, true],
    [27, "Transporte por app", "Transporte", 9850, false],
    [29, "Cinema", "Lazer", 9600, false],
  ];
  for (const [i, [day, name, category, cents, paid, split]] of data.entries()) {
    const id = "exemplo-" + i;
    const entry: Entry = {
      date: "2026-12-" + String(day).padStart(2, "0"),
      name,
      category,
      cents,
      paid,
      split: split || 1,
      id,
      series: id,
    };
    ledger.entries.push(entry);
  }
  ledger.incomes=[{id:"demo-salario",name:"Salário (exemplo)",date:"2026-12-05",cents:450000,received:true},{id:"demo-extra",name:"Renda extra (exemplo)",date:"2026-12-28",cents:35000,received:false}];
  ledger.budgets=[{month:"2026-12",category:"Alimentação",cents:95000}];
  ledger.goals=[{id:"demo-meta",name:"Reserva de emergência (exemplo)",target:500000,saved:175000,deadline:"2027-06-30"}];
  return ledger;
}
