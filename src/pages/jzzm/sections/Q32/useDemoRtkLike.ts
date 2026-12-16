import { useState } from "react";

/** 教学用迷你「RTK 风格」reducer，说明规范感，不接真实 store */
export function useDemoRtkLike() {
  const [userName, setUserName] = useState("guest");
  const [loading, setLoading] = useState(false);
  const fetchUser = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 400));
    setUserName("demo-user");
    setLoading(false);
  };
  return { userName, loading, fetchUser };
}
