export interface Notification {
  id: number;
  src: string;
  title: string;
  time: string;
}

export const notificationsData: Notification[] = [
  { id: 1, src: "Slack",    title: "@maya mentioned you in #design",        time: "12m" },
  { id: 2, src: "Gmail",    title: "Anders Lindqvist replied: Contract v3",  time: "44m" },
  { id: 3, src: "Calendar", title: "Standup starts in 30 minutes",           time: "1h"  },
  { id: 4, src: "Linear",   title: "DSN-204 assigned to you",                time: "1h"  },
  { id: 5, src: "iMessage", title: "Mom: pictures from sunday",              time: "2h"  },
];
