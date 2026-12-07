import { getSystemSettings } from "@/lib/systemSettings";

export async function GET(request) {
  try {
    const settings = await getSystemSettings();
    const headerCountry =
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      "";
    const headerRegion =
      request.headers.get("x-vercel-ip-country-region") ||
      request.headers.get("cf-region-code") ||
      "";

    return Response.json(
      {
        publicRegistration: settings.publicRegistration,
        language: ["en", "ne", "hi"].includes(settings.language)
          ? settings.language
          : "en",
        country: /^[a-z]{2}$/i.test(headerCountry)
          ? headerCountry.toUpperCase()
          : "",
        region: /^[a-z0-9-]{1,16}$/i.test(headerRegion)
          ? headerRegion.toUpperCase()
          : "",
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
