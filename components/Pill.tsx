export function Pill({ children, done = false }: { children: React.ReactNode; done?: boolean }) {
  return <span className={done ? "pill pill-done" : "pill"}>{children}</span>;
}
