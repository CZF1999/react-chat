import { useState, useCallback } from "react";

/** Q32：教学用 RTK 风格异步（不接真实 Redux，只演示规范感） */
export function useDemoUserStore() {
  const [userName, setUserName] = useState("guest");
  const [loading, setLoading] = useState(false);

  const fetchUser = useCallback(async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 400));
    setUserName("demo-user");
    setLoading(false);
  }, []);

  return { userName, loading, fetchUser };
}
