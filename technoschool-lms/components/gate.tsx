import type { ReactNode } from "react";
export function Gate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="gate">
      <div className="gatebox"><img src="/logo.png" alt="TechnoSchool, Education Redefined" width={260} height={43} /><h1>{title}</h1>{children}</div>
      <svg className="waves" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true"><path className="w1" d="M0 90 C200 10 340 30 560 100 S960 190 1200 70 V200 H0Z" /><path className="w2" d="M520 200 C700 90 900 40 1200 60 V200Z" /></svg>
    </main>
  );
}
