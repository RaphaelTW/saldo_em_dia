import Dashboard from "./dashboard";
import { chatGPTSignInPath, chatGPTSignOutPath } from "./chatgpt-auth";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Dashboard signIn={chatGPTSignInPath("/")} signOut={chatGPTSignOutPath("/login")} />;
}
