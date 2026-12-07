import { getSystemSettings } from "@/lib/systemSettings";

export async function GET() {
  try {
    const settings = await getSystemSettings();
    return Response.json(
      {
        publicRegistration: settings.publicRegistration,
        language: ["en", "ne", "hi"].includes(settings.language)
          ? settings.language
          : "en",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Public registration settings load error:", error);
    return Response.json(
      { error: "Unable to load registration availability" },
      { status: 500 }
    );
  }
}
