export interface CalendarEvent {
  start: number;
  end: number;
  title: string;
  loc: string;
  color: string;
}

export interface CalendarDay {
  label: string;
  dayName: string;
  date: number;
  month: string;
  events: CalendarEvent[];
}

export const calendarData: CalendarDay[] = [
  {
    label: "Today",
    dayName: "Tuesday",
    date: 12,
    month: "May",
    events: [
      { start: 9,    end: 9.5,  title: "Standup",                   loc: "Zoom",          color: "blue"   },
      { start: 10,   end: 11,   title: "Design review · Q3 roadmap", loc: "Studio B",      color: "violet" },
      { start: 11.5, end: 12,   title: "1:1 with Maya",              loc: "Coffee bar",    color: "amber"  },
      { start: 13,   end: 14,   title: "Lunch w/ Jordan",            loc: "Lila's",        color: "rose"   },
      { start: 15,   end: 16.5, title: "Customer workshop",          loc: "Room 4",        color: "teal"   },
      { start: 17,   end: 17.5, title: "Gym",                        loc: "Equinox",       color: "green"  },
      { start: 19,   end: 21,   title: "Dinner · Sam's birthday",    loc: "Le Bernardin",  color: "rose"   },
    ],
  },
  {
    label: "Tomorrow",
    dayName: "Wednesday",
    date: 13,
    month: "May",
    events: [
      { start: 10, end: 11, title: "Investor sync",   loc: "Zoom",   color: "blue"   },
      { start: 14, end: 15, title: "Brand workshop",  loc: "Room 2", color: "violet" },
      { start: 18, end: 19, title: "Yoga",            loc: "Studio", color: "green"  },
    ],
  },
  {
    label: "Thu",
    dayName: "Thursday",
    date: 14,
    month: "May",
    events: [
      { start: 9,  end: 10, title: "All hands",        loc: "Theater", color: "amber" },
      { start: 13, end: 14, title: "Recruiting screen", loc: "Zoom",    color: "blue"  },
    ],
  },
  {
    label: "Fri",
    dayName: "Friday",
    date: 15,
    month: "May",
    events: [
      { start: 11, end: 12, title: "Demo day prep", loc: "Room 4",  color: "violet" },
      { start: 17, end: 19, title: "Happy hour",    loc: "Rooftop", color: "rose"   },
    ],
  },
  {
    label: "Sat",
    dayName: "Saturday",
    date: 16,
    month: "May",
    events: [
      { start: 9,  end: 11, title: "Farmers market",     loc: "Grand Army Plaza", color: "green"  },
      { start: 19, end: 22, title: "Concert · Big Thief", loc: "Pier 17",          color: "violet" },
    ],
  },
];
