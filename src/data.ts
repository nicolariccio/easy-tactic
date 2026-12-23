import { useEffect, useState } from "react";
import { MatchAnalysis, MatchIndex } from "./schema/model";

async function getJson(name: string): Promise<unknown> {
  const response = await fetch(`${import.meta.env.BASE_URL}matches/${name}`);
  if (!response.ok) throw new Error(`${response.status} ${name}`);
  return response.json();
}

export const loadIndex = async () => MatchIndex.parse(await getJson("index.json"));
export const loadMatch = async (id: number) => MatchAnalysis.parse(await getJson(`${id}.json`));

export type Loaded<T> = { state: "loading" } | { state: "error" } | { state: "ok"; data: T };

export function useLoad<T>(load: () => Promise<T>, key: string): Loaded<T> {
  const [result, setResult] = useState<{ key: string; value: Loaded<T> }>();
  useEffect(() => {
    let current = true;
    load().then(
      (data) => current && setResult({ key, value: { state: "ok", data } }),
      () => current && setResult({ key, value: { state: "error" } }),
    );
    return () => {
      current = false;
    };
    // `load` is identified by `key`.
  }, [key]);
  return result?.key === key ? result.value : { state: "loading" };
}
