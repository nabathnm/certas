import { useState, useEffect, useRef, useCallback } from "react";

export default function useCountdown(start: number = 5, onComplete?: () => void) {
  const [count, setCount] = useState<number>(start);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const callbackRef = useRef(onComplete);

  useEffect(() => { callbackRef.current = onComplete; }, [onComplete]);

  const begin = useCallback(() => {
    setCount(start);
    setIsRunning(true);
  }, [start]);

  const reset = useCallback(() => {
    setCount(start);
    setIsRunning(false);
  }, [start]);

  useEffect(() => {
    if (!isRunning) return;
    if (count <= 0) {
      setIsRunning(false);
      callbackRef.current?.();
      return;
    }
    const id = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [count, isRunning]);

  return { count, isRunning, begin, reset };
}
