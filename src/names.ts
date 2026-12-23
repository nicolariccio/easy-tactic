// Names come from the data in English; these only translate them.
const TEAMS: Record<string, string> = { France: "Francia" };
const COMPETITIONS: Record<string, string> = { "FIFA World Cup 2022": "Mondiali 2022" };

export const teamName = (name: string) => TEAMS[name] ?? name;
export const competitionName = (name: string) => COMPETITIONS[name] ?? name;
