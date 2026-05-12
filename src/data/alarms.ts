export interface Alarm {
  id: number;
  time: string;
  label: string;
  enabled: boolean;
}

export const alarmsData: Alarm[] = [
  { id: 1, time: "06:30", label: "Wake up",          enabled: true },
  { id: 2, time: "07:45", label: "Leave for office",  enabled: true },
];
