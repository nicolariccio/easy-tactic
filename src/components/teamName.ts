// Team names come from the data in English; this only translates them.
const ITALIAN: Record<string, string> = { France: "Francia" };

export const teamName = (name: string) => ITALIAN[name] ?? name;
