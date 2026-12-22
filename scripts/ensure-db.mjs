import "dotenv/config";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";

const url = process.env.DATABASE_URL ?? "file:./dev.db";
if (!url.startsWith("file:")) {
  throw new Error("The local setup command expects a SQLite file URL in DATABASE_URL.");
}

const fileName = decodeURIComponent(url.slice("file:".length).split("?")[0]);
const databasePath = resolve(process.cwd(), fileName);
if (!existsSync(databasePath)) {
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);
  database.close();
} else {
  try {
    const database = new Database(databasePath);
    // Ensure CivicLens Core is deployed to Main Projects (Real problems) with WebP screenshots and repository
    database.prepare(`
      UPDATE Project
      SET isOngoing = 0,
          featuredOnHome = 1,
          sortOrder = 2,
          image1 = '/projects/civiclens-core/01.webp',
          image2 = '/projects/civiclens-core/02.webp',
          image3 = '/projects/civiclens-core/03.webp',
          githubUrl = 'https://github.com/BijoySarkar19/CivicLens-Core'
      WHERE slug = 'civiclens-core'
    `).run();

    // Ensure SentinelEdge is migrated to Completed Projects if still marked ongoing or missing repo/screenshots
    const hasSentinel = database.prepare("SELECT id, isOngoing, githubUrl, image1 FROM Project WHERE slug = 'sentineledge'").get();
    if (hasSentinel && (hasSentinel.isOngoing === 1 || !hasSentinel.githubUrl || String(hasSentinel.image1 || "").includes("ongoing-"))) {
      database.prepare(`
        UPDATE Project
        SET isOngoing = 0,
            featuredOnHome = 0,
            sortOrder = 16,
            image1 = '/projects/sentineledge/01.webp',
            image2 = '/projects/sentineledge/02.webp',
            image3 = '/projects/sentineledge/03.webp',
            imagesJson = '[]',
            githubUrl = 'https://github.com/BijoySarkar19/SentinelEdge'
        WHERE slug = 'sentineledge'
      `).run();
    }
    database.close();
  } catch {}
}
