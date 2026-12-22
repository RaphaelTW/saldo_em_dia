import Dashboard from "../dashboard";
import { chatGPTSignInPath, chatGPTSignOutPath } from "../chatgpt-auth";
export const dynamic = "force-dynamic";
export const metadata = { title: "Entrar • Saldo em Dia" };
export default function LoginPage() {
  return <Dashboard signIn={chatGPTSignInPath("/login")} signOut={chatGPTSignOutPath("/login")} />;
}
