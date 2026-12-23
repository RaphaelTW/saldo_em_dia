import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { deepStrictEqual, equal, match, ok } from "node:assert/strict";

const repository = "RaphaelTW/saldo_em_dia";
const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const releases = JSON.parse(read("app/releases.json"));
const current = releases[0];
const label = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" });
const bullets = (changes) => changes.map((text) => "- " + text).join("\n");
const tagFor = (entry) => "v" + entry.version;
const changelog =
  "# Histórico de versões\n\n" +
  releases
    .map((entry) => {
      const tag = tagFor(entry);
      return [
        "## [" + tag + "](https://github.com/" + repository + "/releases/tag/" + tag + ") — " + entry.title,
        label.format(new Date(entry.date)),
        bullets(entry.changes),
      ].join("\n\n");
    })
    .join("\n\n") +
  "\n";

function validate() {
  ok(releases.length, "Inclua a versão atual.");
  for (const [i, entry] of releases.entries()) {
    match(entry.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
    equal(new Date(entry.date).toISOString().slice(0, 10), entry.date);
    ok(entry.title.trim() && entry.changes.length && entry.changes.every((x) => x.trim()));
    if (i) {
      const prev = releases[i - 1];
      ok(
        prev.date >= entry.date && prev.version.localeCompare(entry.version, "en", { numeric: true }) > 0,
        "Liste as versões em ordem decrescente, sem repetições.",
      );
    }
  }
}

function sync() {
  const pkg = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  pkg.version = lock.version = lock.packages[""].version = current.version;
  for (const [name, obj] of [
    ["package.json", pkg],
    ["package-lock.json", lock],
  ]) {
    writeFileSync(new URL("../" + name, import.meta.url), JSON.stringify(obj, null, 2) + "\n");
  }
  writeFileSync(new URL("../CHANGELOG.md", import.meta.url), changelog);
}

function check() {
  const lock = JSON.parse(read("package-lock.json"));
  const message = "Execute npm run versions:sync e confira as mudanças.";
  for (const pkg of [JSON.parse(read("package.json")), lock, lock.packages[""]])
    equal(pkg.version, current.version, message);
  equal(read("CHANGELOG.md").replaceAll("\r\n", "\n"), changelog, message);
}

function publish() {
  const run = (file, ...args) => execFileSync(file, args, { encoding: "utf8" }).trim();
  const gh = (...args) => run("gh", ...args);
  const api = (path) => JSON.parse(gh("api", "repos/" + repository + "/" + path));
  const tag = tagFor(current),
    previous = tagFor(releases[1]);
  const head = run("git", "rev-parse", "HEAD");
  const main = api("commits/main");
  equal(run("git", "status", "--porcelain"), "", "Há alterações locais pendentes.");
  equal(
    gh("api", "user", "--jq", ".login"),
    repository.split("/")[0],
    "Confira a conta conectada no GitHub CLI.",
  );
  equal(main.sha, head, "O commit local precisa estar publicado na main.");
  equal(main.author?.login, repository.split("/")[0], "Confira a autoria do commit.");
  equal(main.parents.length, 1, "Confira a sequência dos commits.");
  equal(
    api("commits/" + previous).sha,
    main.parents[0].sha,
    "Publique a versão anterior primeiro. Cada commit tem sua própria versão.",
  );
  equal(api("releases/tags/" + previous).tag_name, previous);
  const old = JSON.parse(run("git", "show", main.parents[0].sha + ":app/releases.json"));
  deepStrictEqual(releases.slice(1), old, "Adicione uma única versão e preserve o histórico anterior.");
  const existing = api("git/matching-refs/tags/" + tag);
  ok(!existing.some((ref) => ref.ref === "refs/tags/" + tag), "Essa tag já existe. Nenhuma tag foi movida.");
  const url = gh(
    "release",
    "create",
    tag,
    "--repo",
    repository,
    "--target",
    head,
    "--title",
    "Saldo em Dia " + tag + " — " + current.title,
    "--notes",
    bullets(current.changes),
    "--latest",
  );
  equal(api("commits/" + tag).sha, head);
  equal(api("releases/tags/" + tag).draft, false);
  console.log(url);
}

const action = process.argv[2] || "check";
ok(["sync", "check", "publish"].includes(action));
validate();
if (action === "sync") sync();
check();
if (action === "publish") publish();
else console.log("Histórico conferido até " + tagFor(current) + ".");
