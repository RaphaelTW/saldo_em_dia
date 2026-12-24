import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  calendarDays,
  validCalendarDate,
  ExpenseCalendar,
  DateField,
} from "../app/calendar.tsx";

test("A grade do calendário começa no domingo e respeita meses e anos bissextos", () => {
  const leap = calendarDays("2028-02");
  assert.equal(leap.length, 35);
  assert.equal(leap.indexOf("2028-02-01"), 2);
  assert.equal(leap.filter(Boolean).length, 29);
  assert.equal(calendarDays("2100-02").filter(Boolean).length, 28);
  assert.equal(calendarDays("2026-08").length, 42);
  assert.equal(calendarDays("2026-02").length, 28);
});

test("A edição de conta recorrente não permite selecionar uma data de outro mês", () => {
  const min = "2028-02-01",
    max = "2028-02-29";
  assert.ok(validCalendarDate("2028-02-29", min, max));
  for (const date of ["2028-01-31", "2028-03-01", "2028-02-30", "", "2028-2-3"])
    assert.equal(validCalendarDate(date, min, max), false);
  const html = renderToStaticMarkup(
    createElement(ExpenseCalendar, { value: "2028-02-12", min, max }),
  );
  assert.match(html, /p-calendar p-calendar-touch p-calendar-touch-tinted/);
  assert.match(html, /data-p-date="2028-02-12"/);
  assert.match(html, /data-p-cal="prev"[^>]*disabled=""/);
  assert.match(html, /data-p-cal="next"[^>]*disabled=""/);
  assert.match(html, /p-calendar-day p-selected[^>]*aria-pressed="true"/);
  assert.match(html, /title="Domingo">Dom</);
  assert.match(html, /type="date" class="p-field p-field-touch"/);
});

test("A cápsula da data usa o formato brasileiro e abre uma caixa de seleção", () => {
  const html = renderToStaticMarkup(
    createElement(DateField, {
      value: "2027-01-10",
      min: "1900-01-01",
      max: "2199-12-31",
    }),
  );
  assert.match(html, /aria-label="Selecionar data, 10\/01\/2027"/);
  assert.match(html, /aria-haspopup="dialog" aria-expanded="false"/);
});
