"use client";

import { createContext, useContext, useMemo, useState } from "react";

type Role = "vendor" | "buyer";

const RoleContext = createContext<{ role: Role; setRole: (r: Role) => void }>({
  role: "vendor",
  setRole: () => undefined,
});

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<Role>("vendor");
  const value = useMemo(() => ({ role, setRole }), [role]);
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  return useContext(RoleContext);
}
