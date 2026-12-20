const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  upRight: "M5 19 19 5M8 5h11v11",
  downRight: "m5 5 14 14m0-11v11H8",
  down: "M12 4v16m-7-7 7 7 7-7",
  up: "M12 20V4m-7 7 7-7 7 7",
  chevron: "m9 5 7 7-7 7",
  pencil: "m4 15-1 6 6-1L21 8l-5-5L4 15Zm10-10 5 5",
  grip: "M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01",
  star: "m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9Z",
  stopwatch: "M9 2h6m-3 0v4m5.5 2.5L20 6m-8 4v4l2 2m6-2a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  plus: "M12 5v14M5 12h14",
  check: "m4 12 5 5L20 6",
  close: "m6 6 12 12M18 6 6 18",
  menu: "M4 6h16M4 12h16M4 18h16",
  expand: "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5",
  calendar: "M4 6h16v14H4zM8 4v4m8-4v4M4 10h16m-10 4h.01m4 0h.01m-4 3h.01m4 0h.01",
  notebook: "M6 3h14v18H6zM3 7h5m-5 5h5m-5 5h5m4-8h4m-4 5h4",
  bars: "M4 20v-6h3v6m4 0V9h3v11m4 0V4h3v16",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}
