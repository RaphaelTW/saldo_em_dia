import { Brand } from "./ui";
import { views } from "./navigation";

function Bar({ size = "medium", tall = false }: { size?: "short" | "medium" | "long" | "full"; tall?: boolean }) {
  return <span className={"skeletonBar " + size + (tall ? " tall" : "")} aria-hidden="true" />;
}
export function AuthSkeleton({ verification = false }: { verification?: boolean }) {
  return (
    <div className="authLoading skeletonAuth stack" role="status" aria-busy="true">
      <h1>{verification ? "Verificando o e-mail…" : "Acesse sua conta"}</h1>
      <p>{verification ? "Aguarde a confirmação do código." : "Verificando seu acesso…"}</p>
      <div className="skeletonAuthFields" aria-hidden="true">
        <Bar size="short" /><Bar size="full" tall />
        <Bar size="short" /><Bar size="full" tall />
        <Bar size="full" tall />
      </div>
    </div>
  );
}
function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <article className="panel skeletonPanel">
      <Bar size="medium" />
      {Array.from({ length: count }, (_, i) => (
        <div className="skeletonRow" key={i}>
          <span className="skeletonCircle" />
          <div><Bar size={i % 2 ? "medium" : "long"} /><Bar size="short" /></div>
          <Bar size="short" />
        </div>
      ))}
    </article>
  );
}
export function WorkspaceSkeleton({ view = 0 }: { view?: number }) {
  return (
    <main className="workspaceLoading" role="status" aria-busy="true" aria-label="Carregando sua área pessoal">
      <div className="skeletonNav" aria-hidden="true">
        <Brand />
        {views.map(([name]) => <div className="skeletonNavItem" key={name}><span className="skeletonCircle" /><Bar size="medium" /></div>)}
      </div>
      <div className="main">
        <div className="workspace">
          <div className="pageHead">
            <div>
              <h1 className="workspaceScreenTitle">{views[view]?.[0] || "Visão geral"}</h1>
              <p className="skeletonStatus">Verificando seu acesso e carregando a lista…</p>
            </div>
            <div className="skeletonActions" aria-hidden="true"><Bar size="medium" tall /><Bar size="short" tall /></div>
          </div>
          <div aria-hidden="true">
            {view === 0 && (
              <div className="skeletonMetrics">
                {[0, 1, 2].map(i => <article className="panel skeletonPanel" key={i}><Bar size="medium" /><Bar size="long" tall /><Bar size="short" /></article>)}
              </div>
            )}
            {view === 0 ? (
              <div className="columns"><SkeletonRows /><article className="panel skeletonPanel skeletonChart"><Bar /><span className="skeletonRing" /><Bar size="long" /></article></div>
            ) : view === 4 ? (
              <div className="settings"><SkeletonRows count={4} /><SkeletonRows count={3} /></div>
            ) : <SkeletonRows count={7} />}
          </div>
        </div>
      </div>
    </main>
  );
}
