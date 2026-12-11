"use client";
export default function Failed() { return <main className="gate"><div className="gatebox"><h1>This page didn&apos;t load</h1><p>Check your connection and try again. If it keeps happening, tell TechnoSchool what you were opening.</p><button className="btn primary" onClick={() => location.reload()}>Try again</button></div></main>; }
