import { useState } from "react";

export default function usePath() {
  const [path, setPath] = useState("");

  return {
    path,
    setPath,
  };
}
