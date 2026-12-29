import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { dateBR, increment, isDate, monthsPT, period } from "@/lib/ledger";
import { Modal, Select, Button } from "./ui";

const weekdays = [
  ["Dom", "Domingo"],
  ["Seg", "Segunda-feira"],
  ["Ter", "Terça-feira"],
  ["Qua", "Quarta-feira"],
  ["Qui", "Quinta-feira"],
  ["Sex", "Sexta-feira"],
  ["Sáb", "Sábado"],
] as const;
const fullDate = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const yearOf = (month: string) => Number(month.slice(0, 4));
const monthOf = (month: string) => Number(month.slice(5, 7));
const makeMonth = (year: number, month: number) =>
  year + "-" + String(month).padStart(2, "0");

/** Grade de domingo a sábado, sem expor dias dos meses vizinhos. Datas civis, sem fuso horário. */
export function calendarDays(month: string) {
  const year = yearOf(month),
    number = monthOf(month);
  const first = new Date(Date.UTC(year, number - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from(
    { length: Math.ceil((first + length) / 7) * 7 },
    (_, index) =>
      index < first || index >= first + length
        ? null
        : month + "-" + String(index - first + 1).padStart(2, "0"),
  );
}
export function validCalendarDate(date: string, min: string, max: string) {
  return isDate(date) && date >= min && date <= max;
}
const todayBR = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

/** Componente controlado em React com a estrutura gráfica oficial p-calendar-touch.
 * O script da biblioteca usa textos ingleses e pressupõe DOM estático; a grade
 * declarativa permite português, datas-limite e sincronização com a despesa.
 */
export function ExpenseCalendar({
  value,
  min,
  max,
  pick,
}: {
  value: string;
  min: string;
  max: string;
  pick: (value: string) => void;
}) {
  const today = todayBR();
  const initial = validCalendarDate(value, min, max)
    ? value
    : validCalendarDate(today, min, max)
      ? today
      : min;
  const [shown, setShown] = useState(initial.slice(0, 7));
  const [jump, setJump] = useState(false);
  const [typed, setTyped] = useState(initial);
  const first = min.slice(0, 7),
    last = max.slice(0, 7);
  const canPick = validCalendarDate(typed, min, max);
  function browse(month: string) {
    setShown(month < first ? first : month > last ? last : month);
  }
  return (
    <div className="calendarContent stack">
      <div
        className="p-calendar p-calendar-touch p-calendar-touch-tinted expenseCalendar"
        data-p-date={value}
      >
        <div className="p-calendar-header">
          <button
            className="p-calendar-title"
            type="button"
            aria-expanded={jump}
            aria-label={"Escolher mês e ano, " + period(shown, true)}
            onClick={() => setJump(!jump)}
          >
            <span aria-live="polite">{period(shown)}</span>
          </button>
          <button
            type="button"
            className="p-calendar-nav"
            data-p-cal="prev"
            aria-label="Mês anterior do calendário"
            disabled={shown <= first}
            onClick={() => browse(increment(shown, -1))}
          />
          <button
            type="button"
            className="p-calendar-nav"
            data-p-cal="next"
            aria-label="Próximo mês do calendário"
            disabled={shown >= last}
            onClick={() => browse(increment(shown, 1))}
          />
        </div>
        {jump && (
          <div className="calendarJump fieldPair">
            <label className="p-label field">
              Mês
              <Select
                value={monthOf(shown)}
                onChange={(e) =>
                  browse(makeMonth(yearOf(shown), Number(e.target.value)))
                }
              >
                {monthsPT.map((month, i) => {
                  const candidate = makeMonth(yearOf(shown), i + 1);
                  return (
                    <option
                      key={month}
                      value={i + 1}
                      disabled={candidate < first || candidate > last}
                    >
                      {month}
                    </option>
                  );
                })}
              </Select>
            </label>
            <label className="p-label field">
              Ano
              <Select
                value={yearOf(shown)}
                onChange={(e) =>
                  browse(makeMonth(Number(e.target.value), monthOf(shown)))
                }
              >
                {Array.from(
                  { length: yearOf(last) - yearOf(first) + 1 },
                  (_, i) => yearOf(first) + i,
                ).map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        )}
        <div className="p-calendar-weekdays">
          {weekdays.map(([short, full]) => (
            <abbr key={short} title={full}>
              {short}
            </abbr>
          ))}
        </div>
        <div
          className="p-calendar-grid"
          aria-label={"Dias de " + period(shown, true)}
        >
          {calendarDays(shown).map((date, i) =>
            date ? (
              <button
                key={date}
                type="button"
                className={
                  "p-calendar-day" +
                  (date === value
                    ? " p-selected"
                    : date === today
                      ? " p-today"
                      : "")
                }
                aria-label={fullDate.format(new Date(date + "T00:00:00Z"))}
                aria-pressed={date === value}
                disabled={!validCalendarDate(date, min, max)}
                onClick={() => pick(date)}
              >
                {Number(date.slice(-2))}
              </button>
            ) : (
              <span
                key={"blank" + i}
                className="p-calendar-day p-calendar-blank"
                aria-hidden="true"
              />
            ),
          )}
        </div>
      </div>
      <div className="calendarManual">
        <label className="p-label field">
          Ou digite a data
          <input
            type="date"
            className="p-field p-field-touch"
            min={min}
            max={max}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (canPick) pick(typed);
              }
            }}
          />
        </label>
        <Button disabled={!canPick} onClick={() => pick(typed)}>
          Usar data
        </Button>
      </div>
    </div>
  );
}

export function DateField({
  value,
  min,
  max,
  change,
  label = "Data",
}: {
  value: string;
  min: string;
  max: string;
  change: (value: string) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="p-label field calendarField">
      <span>{label}</span>
      <button
        type="button"
        className="p-button p-button-touch p-button-default dateCapsule"
        aria-label={
          "Selecionar " + label.toLocaleLowerCase("pt-BR") + ", " +
          (value ? dateBR(value) : "nenhuma data selecionada")
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <CalendarDays size={17} aria-hidden="true" />
        {value ? dateBR(value) : "Escolher data"}
      </button>
      {open && (
        <Modal title={"Selecionar " + label.toLocaleLowerCase("pt-BR")} close={() => setOpen(false)}>
          <ExpenseCalendar
            value={value}
            min={min}
            max={max}
            pick={(next) => {
              if (validCalendarDate(next, min, max)) {
                change(next);
                setOpen(false);
              }
            }}
          />
        </Modal>
      )}
    </div>
  );
}
