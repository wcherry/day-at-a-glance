// What the National Weather Service warns of, as the dashboards show it.

const SEVERITIES = ["extreme", "severe", "moderate"] as const;

export interface WeatherAlert {
  event: string;
  severity: (typeof SEVERITIES)[number];
  /** ISO times. An alert may not say when it ends. */
  onset: string | null;
  ends: string | null;
}

const isoTime = (value: unknown): string | null => {
  const at = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isNaN(at) ? null : new Date(at).toISOString();
};

/** The worst first, then the soonest, and each kind once. Leaves out minor ones, such as for small craft, and any that are over. */
export function alertsFrom(features: Array<{ properties: Record<string, unknown> }>, now = Date.now()): WeatherAlert[] {
  const all = features.flatMap(({ properties: p }): WeatherAlert[] => {
    const severity = SEVERITIES.find(s => s === String(p.severity).toLowerCase());
    const ends = isoTime(p.ends);
    if (!severity || typeof p.event !== "string" || p.messageType === "Cancel" || p.urgency === "Past") return [];
    if (ends && Date.parse(ends) <= now) return [];
    return [{ event: p.event, severity, onset: isoTime(p.onset), ends }];
  });
  all.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || (a.onset ?? "").localeCompare(b.onset ?? ""));
  return all.filter((a, i) => all.findIndex(b => b.event === a.event) === i);
}
