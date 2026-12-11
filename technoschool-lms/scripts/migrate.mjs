// Creates the tables and loads the catalogue. Safe to run on every deploy.
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import pg from "pg";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.log("No DATABASE_URL yet: skipping database setup. Connect a Postgres database and redeploy.");
  process.exit(0);
}
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  await db.query("begin");
  await db.query("select pg_advisory_xact_lock(7741)");
  await db.query(read("../db/schema.sql"));
  await db.query("insert into settings values('secret',$1) on conflict do nothing", [randomBytes(32).toString("hex")]);
  const seeded = await db.query("select 1 from settings where key='catalogue_loaded'");
  if (!seeded.rowCount) {
    let series, book, seriesSort = 0, bookSort = 0, chapterSort = 0;
    const addChapters = async (unit, list) => {
      for (const title of list.split(";").map((s) => s.trim()).filter(Boolean))
        await db.query("insert into chapters(book_id,unit,title,sort) values($1,$2,$3,$4)", [book, unit, title, ++chapterSort]);
    };
    for (const line of read("../db/catalogue.txt").split("\n").map((l) => l.trim()).filter(Boolean)) {
      if (line.startsWith("## ")) {
        const label = line.slice(3).trim();
        const grade = /^Class (\d+)$/.exec(label);
        chapterSort = 0;
        book = (await db.query("insert into books(series_id,label,grade,sort) values($1,$2,$3,$4) returning id", [series, label, grade ? +grade[1] : null, ++bookSort])).rows[0].id;
      } else if (line.startsWith("# ")) {
        const [program, name, note = ""] = line.slice(2).split("|").map((s) => s.trim());
        bookSort = 0;
        series = (await db.query("insert into series(program,name,note,sort) values($1,$2,$3,$4) returning id", [program, name, note, ++seriesSort])).rows[0].id;
      } else if (line.startsWith("@")) {
        const i = line.indexOf(":");
        await addChapters(line.slice(1, i).trim(), line.slice(i + 1));
      } else await addChapters("", line);
    }
    await db.query("insert into settings values('catalogue_loaded','1')");
    console.log("Catalogue loaded.");
  }
  await db.query("commit");
  console.log("Database ready.");
} catch (e) {
  await db.query("rollback");
  throw e;
} finally {
  await db.end();
}
