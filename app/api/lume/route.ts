import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { handle } from "@/lib/server";
export const dynamic = "force-dynamic";
async function run(request: Request) {
  // Fora do desenvolvimento, só aceite os cabeçalhos de um gateway autenticado.
  if (!import.meta.env.DEV && env.TRUST_SITES_IDENTITY !== "1") return handle(request, null, env);
  const user = await getChatGPTUser();
  return handle(request, user?.userId ?? null, env, user?.email);
}
export { run as GET, run as POST };
