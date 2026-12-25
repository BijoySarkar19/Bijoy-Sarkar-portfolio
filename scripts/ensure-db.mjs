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

    // Ensure ZORDAR exists in Completed Projects & sits in Top 1 (replacing OWASP in Home Top 5)
    const hasZordar = database.prepare("SELECT id, sortOrder, featuredOnHome FROM Project WHERE slug = 'zordar'").get();
    if (!hasZordar) {
      database.prepare(`
        INSERT INTO Project (
          id, slug, title, description, longDescription,
          image1, image2, image3, imagesJson,
          techStack, features, githubUrl, liveUrl,
          published, isOngoing, featuredOnHome, sortOrder,
          createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(
        "proj_zordar_17",
        "zordar",
        "ZORDAR",
        "Turn your home into a laser tag arena for up to 12 friends, using only phones and on-device AI.",
        "An open-source AR laser tag game in development for Android phones and tablets. The phone's camera is designed to detect players and score head, body, and limb hits, while one phone hosts the match over Wi-Fi or a hotspot, with no internet, sign-up, or extra gear.",
        "/projects/zordar/01.webp",
        "/projects/zordar/02.webp",
        "/projects/zordar/03.webp",
        "[]",
        JSON.stringify([
          "Flutter",
          "Kotlin",
          "Computer Vision",
          "On-device AI",
          "Local Multiplayer",
          "Open Source",
          "Dart",
          "CameraX",
          "Pose Detection",
          "Augmented Reality",
          "Local Networking"
        ]),
        JSON.stringify([
          "Camera-based hit detection",
          "Solo, Duo, and Squad modes for up to 12 players",
          "Offline play over Wi-Fi or a hotspot",
          "Live team map and customizable controls"
        ]),
        "https://github.com/BijoySarkar19/zordar",
        "https://zordar-game.vercel.app/"
      );
      database.prepare("UPDATE Project SET featuredOnHome = 0, sortOrder = 17 WHERE slug = 'owasp-ai-security-assistant'").run();
    } else if (hasZordar.sortOrder === 17 && hasZordar.featuredOnHome === 0) {
      database.prepare("UPDATE Project SET featuredOnHome = 1, sortOrder = 1 WHERE slug = 'zordar'").run();
      database.prepare("UPDATE Project SET featuredOnHome = 0, sortOrder = 17 WHERE slug = 'owasp-ai-security-assistant'").run();
    }
    database.close();
  } catch {}
}
