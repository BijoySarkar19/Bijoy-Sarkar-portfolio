import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";
import { cleanText } from "@/lib/validation";
import { sanitizeAspectRatio, sanitizeImageFit } from "@/lib/project-image-settings";
import { revalidatePortfolio } from "@/lib/revalidate";

export const runtime = "nodejs";

function isAdmin(role?: string) {
  return role === "ADMIN";
}

export async function GET() {
  try {
    const settings = await prisma.siteSetting.findMany();
    const settingsMap: Record<string, string> = {};
    for (const s of settings) {
      settingsMap[s.key] = s.value;
    }
    return NextResponse.json({ settings: settingsMap }, { headers: { "cache-control": "no-store, max-age=0" } });
  } catch (error) {
    console.warn("Settings fetch fallback engaged:", error);
    return NextResponse.json({
      settings: {
        heroTitle: "Software Engineer & AI Developer",
        heroSubhead: "Building intelligent systems and full-stack solutions.",
        heroBio: "Computer Science undergraduate focused on AI/ML, secure software, and useful digital products.",
        contactEmail: "bijoysarkar7252@gmail.com",
        contactRecipientEmail: "bijoysarkar7252@gmail.com",
        location: "Agartala, Tripura, India",
        locationMapUrl: "https://maps.google.com/?q=Agartala,+Tripura,+India",
        status: "Open to opportunities",
        githubUrl: "https://github.com/BijoySarkar19",
      },
    });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdmin(session?.user?.role)) {
    return NextResponse.json({ error: "Unauthorized access." }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    // Fetch existing settings for audit & undo snapshot
    const previousMap: Record<string, string> = {};
    try {
      const existing = await prisma.siteSetting.findMany();
      for (const s of existing) {
        previousMap[s.key] = s.value;
      }
    } catch (err) {
      console.warn("Could not fetch existing settings from DB:", err);
    }

    const currentMap: Record<string, string> = {};
    const allowedKeys = [
      "heroTitle",
      "heroSubhead",
      "heroBio",
      "contactEmail",
      "contactRecipientEmail",
      "location",
      "locationMapUrl",
      "currentLocation",
      "currentLocationMapUrl",
      "displayAddressMode",
      "status",
      "githubUrl",
      "linkedinUrl",
      "twitterUrl",
      "instagramUrl",
      "facebookUrl",
      "youtubeUrl",
      "discordUrl",
      "googleSheetsWebhookUrl",
      "themeAccent",
      "themeMode",
      // Section toggles
      "heroEnabled",
      "aboutEnabled",
      "skillsEnabled",
      "projectsEnabled",
      "resumeEnabled",
      "gamesEnabled",
      "contactEnabled",
      // Section copy texts
      "aboutTitle",
      "aboutBio",
      "aboutLead",
      "skillsTitle",
      "skillsSubtitle",
      "projectsTitle",
      "projectsSubtitle",
      "ongoingTitle",
      "ongoingSubtitle",
      "resumeTitle",
      "resumeSubtitle",
      "gamesTitle",
      "gamesSubtitle",
      "contactTitle",
      "contactSubtitle",
      // Degrees & Education
      "degreesList",
      // Project Artwork & Gallery Settings
      "ongoingDefaultImage",
      "defaultProjectImageCount",
      "projectImageAspect",
      "projectImageAspectTablet",
      "projectImageAspectMobile",
      "projectImageFit",
      // CV Watermark Controls (Edit & Remove)
      "cvWatermarkEnabled",
      "cvWatermarkText",
      "cvWatermarkOpacity",
      "cvWatermarkAngle",
      "cv_watermark_enabled",
      "cv_watermark_text",
      "cv_watermark_opacity",
      "cv_watermark_angle",
    ];

    for (const key of allowedKeys) {
      if (key in body) {
        let val: string;
        if (key === "degreesList") {
          try {
            const parsed = typeof body[key] === "string" ? JSON.parse(body[key]) : body[key];
            val = JSON.stringify(parsed);
          } catch {
            val = "[]";
          }
        } else if (
          key === "projectImageAspect" ||
          key === "projectImageAspectTablet" ||
          key === "projectImageAspectMobile"
        ) {
          val = sanitizeAspectRatio(String(body[key] ?? ""));
        } else if (key === "projectImageFit") {
          val = sanitizeImageFit(String(body[key] ?? ""));
        } else {
          val = cleanText(String(body[key] ?? "")).trim();
        }

        currentMap[key] = val;

        try {
          await prisma.siteSetting.upsert({
            where: { key },
            update: { value: val },
            create: { key, value: val },
          });
        } catch (upsertError) {
          console.warn(`Failed to upsert site setting "${key}":`, upsertError);
        }
      }
    }

    // Automatically sync ongoing default image to all active development projects in DB
    if (currentMap.ongoingDefaultImage) {
      try {
        const ongoingProjects = await prisma.project.findMany({
          where: { isOngoing: true },
        });
        for (const proj of ongoingProjects) {
          if (
            !proj.image1 ||
            proj.image1.includes("ongoing-project-cover") ||
            proj.image1.includes("ongoing-coder")
          ) {
            await prisma.project.update({
              where: { id: proj.id },
              data: { image1: currentMap.ongoingDefaultImage },
            });
          }
        }
      } catch (projErr) {
        console.warn("Could not sync ongoingDefaultImage to ongoing projects:", projErr);
      }
    }

    let auditLogId: string | undefined = undefined;
    try {
      const auditEntry = await logAuditEvent({
        entity: "SETTINGS",
        entityId: "site-settings",
        action: "UPDATE",
        changes: {
          summary: `Updated site settings (${Object.keys(currentMap).join(", ")})`,
          previous: previousMap,
          current: currentMap,
        },
        adminId: session?.user?.id || "unknown",
        adminName: session?.user?.name || "Admin",
      });
      auditLogId = auditEntry?.id;
    } catch (auditError) {
      console.warn("Audit log save failed:", auditError);
    }

    // Save to /tmp/settings-store.json only on serverless runtimes
    if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      try {
        const { writeFileSync } = await import("node:fs");
        const storePath = "/tmp/settings-store.json";
        writeFileSync(storePath, JSON.stringify({ ...previousMap, ...currentMap }), "utf-8");
      } catch (storeErr) {
        console.warn("Could not save /tmp/settings-store.json:", storeErr);
      }
    }

    revalidatePortfolio();

    const response = NextResponse.json({
      success: true,
      settings: { ...previousMap, ...currentMap },
      auditLogId,
    });

    const activeAccent = currentMap.themeAccent || previousMap.themeAccent;
    if (activeAccent) {
      response.cookies.set("portfolio_theme_accent", activeAccent, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }

    const activeMode = currentMap.themeMode || previousMap.themeMode;
    if (activeMode) {
      response.cookies.set("portfolio_theme_mode", activeMode, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }

    const activeOngoingImg = currentMap.ongoingDefaultImage || previousMap.ongoingDefaultImage;
    if (activeOngoingImg) {
      response.cookies.set("portfolio_ongoing_image", activeOngoingImg, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }

    const activeAspect = currentMap.projectImageAspect || previousMap.projectImageAspect;
    if (activeAspect) {
      response.cookies.set("portfolio_project_aspect", sanitizeAspectRatio(activeAspect), {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }
    const activeAspectTablet = currentMap.projectImageAspectTablet || previousMap.projectImageAspectTablet;
    if (activeAspectTablet) {
      response.cookies.set("portfolio_project_aspect_tablet", sanitizeAspectRatio(activeAspectTablet), {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }
    const activeAspectMobile = currentMap.projectImageAspectMobile || previousMap.projectImageAspectMobile;
    if (activeAspectMobile) {
      response.cookies.set("portfolio_project_aspect_mobile", sanitizeAspectRatio(activeAspectMobile), {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }
    const activeFit = currentMap.projectImageFit || previousMap.projectImageFit;
    if (activeFit) {
      response.cookies.set("portfolio_project_fit", sanitizeImageFit(activeFit), {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }

    return response;
  } catch (error) {
    console.error("Failed to update site settings:", error);
    return NextResponse.json({ error: "Failed to save settings." }, { status: 500 });
  }
}
