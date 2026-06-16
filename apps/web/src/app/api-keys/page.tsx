import { Suspense } from "react";

import { ApiKeysPage } from "@/components/api-keys/api-keys-page";

export default function ApiKeysPageRoute() {
  return (
    <Suspense fallback={null}>
      <ApiKeysPage />
    </Suspense>
  );
}
