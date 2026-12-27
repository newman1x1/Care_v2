import Care from "../components/Care";
import { configured } from "../lib/blob";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Care shared={configured()} />;
}
