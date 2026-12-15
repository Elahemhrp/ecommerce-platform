import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, PasswordCard } from "@/components/shop/account";

export const Route = createFileRoute("/dashboard/security")({ component: Security });

function Security() {
  return (
    <div>
      <PageTitle title="امنیت و رمز عبور" />
      <PasswordCard />
    </div>
  );
}
