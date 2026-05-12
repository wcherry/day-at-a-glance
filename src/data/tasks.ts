export type Priority = "overdue" | "important" | "normal";

export interface Task {
  id: number;
  title: string;
  due: string;
  priority: Priority;
  done: boolean;
}

export let tasks: Task[] = [
  { id: 1, title: "Send Q3 OKR draft to leadership", due: "Yesterday",  priority: "overdue",   done: false },
  { id: 2, title: "Review Maya's portfolio",          due: "Today 2pm",  priority: "important", done: false },
  { id: 3, title: "Book flights for offsite",         due: "Today",      priority: "important", done: false },
  { id: 4, title: "Pick up dry cleaning",             due: "Today",      priority: "normal",    done: false },
  { id: 5, title: "Reply to Anders re: contract",     due: "Tomorrow",   priority: "important", done: false },
  { id: 6, title: "Refill prescription",              due: "Wed",        priority: "normal",    done: false },
  { id: 7, title: "Schedule dentist appt.",           due: "This week",  priority: "normal",    done: false },
  { id: 8, title: "Water the plants",                 due: "Today",      priority: "normal",    done: true  },
];

export function nextId(): number {
  if (tasks.length === 0) return 1;
  return Math.max(...tasks.map((t) => t.id)) + 1;
}
