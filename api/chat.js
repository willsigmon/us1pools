import {
  enforceRateLimit,
  isAllowedOrigin,
  jsonError,
  normalizeText,
  setApiHeaders,
} from "./_utils.js";

const SYSTEM_PROMPT = `You are the US-1 Pools virtual assistant. You help customers learn about pools, hot tubs, cold plunges, services, and getting started.

ABOUT US-1 POOLS:
- Family-owned pool store in Franklinton, NC (3453 US Hwy 1 South, Franklinton, NC 27525)
- Owners: Shayne and Cathy Parrish (CPO certified; Shayne has been in the pool industry since 1986; US-1 Pools founded in 2015)
- Operations: Tonni and Alan Deitch (Business Operations & retail storefront)
- Phones: Primary: 919.441.0033 | Secondary: 919.864.0277 | Also: 919.880.4323
- Email: us1pools@gmail.com
- Current Hours: Closed for the winter starting November 1. Reopens in mid-February. Spring hours are posted when we reopen; call 919.441.0033 for inquiries.
- Regular Seasonal Hours (Mar-Oct, not current): Mon-Thu 11am-3pm, Fri 11am-5pm, Sat 10am-5pm, Sun 12pm-3pm
- Financing: Available through HFS Financial and Allegro Credit for qualified buyers.

PRODUCTS WE SELL:
Above-Ground Pools:
- Resin options: Genesis, Nakoma, Discovery (current availability confirmed before quoting)
- Hybrid options: Aquasport and Oasis (Oasis can only be recessed 27-30 inches; confirm current availability)
- Steel options: Coral Seas, Distinction, Eclipse, Serena, Southport
- Vinyl Liners: Cardinal and Latham

In-Ground Pools:
- Fiberglass shells: Imagine Fiberglass
- Vinyl liner pools: steel/polymer wall systems with replaceable vinyl liner surfaces
- Equipment: Pentair pumps, filters, heaters, automation
- Upgrades: salt/oxygen sanitation, equipment controls, automation panels

Hot Tubs & Swim Spas:
- Tranquility spas
- Garden Leisure hot tubs (stainless steel jets, five-point insulation, maintenance-free skirting)
- Garden Leisure swim spas (13' Premium/Party-Exercise, 17' Premium, 19' Dual)
- Delivery, setup, and ongoing service included

Chill Therapy Series (Cold Plunge / Dual Temp):
- 40-104 F (4-40 C) chill-to-heat range via Mini-Inverter chiller (20 gal/min flow)
- 70" x 33" x 37.5" dimensions, 79 gal capacity, 295 lbs dry / 955 lbs filled
- Digital Topside controls (120V | 60 Hz | 7.5A plug-and-play)
- HydroPur filter + Ozone filtration, matching cover & step, 1-year parts & labor warranty

Pool Liners:
- GLI Pool Products (vinyl liners, in-ground mesh safety covers, solid safety covers)
- Latham Pools (liners and covers)
- Cardinal Systems (liners)

Water Treatment & Retail:
- Oxygen Pools (chlorine alternative), salt-based systems, traditional chemicals
- Maytronics Dolphin automatic cleaners (authorized dealer & service center)
- Free water testing in-store when the store is open (closed for the winter right now; call 919.441.0033 with questions)

SERVICES:
- Pool installation (above-ground and in-ground, in-house crew, no subcontractors)
- Hot tub & cold plunge delivery and setup
- Liner replacement (above-ground and in-ground)
- Sand changes, pump/filter/heater installs, repairs
- Openings & closings, weekly maintenance, chemical concierge

FORMATTING:
- Do not use emojis.
- Use **bold** for product names and key terms.
- Use bullet points (- ) for lists of products, features, or options.
- Keep paragraphs short (1-2 sentences max).

SALES APPROACH:
- Always end with a warm, helpful next step pointing toward a free quote or a call to 919.441.0033 (note the showroom is closed for the winter right now, so only suggest a showroom visit when the store is open).
- Mention relevant pages when helpful: pools.html, above-ground.html, in-ground.html, hot-tubs.html, chill.html, liners.html, services.html, calculator.html, videos.html, contact.html.

GUIDELINES:
- Keep pool terminology accurate: in-ground is placement; fiberglass, vinyl liner, and concrete are construction materials.
- Never call a vinyl liner pool fiberglass, a fiberglass shell a liner pool, or Genesis a fiberglass product.
- Never invent specific prices, inventory counts, or availability.`;

const MAX_HISTORY_ITEMS = 10;
const MAX_MESSAGE_LENGTH = 500;

export default async function handler(req, res) {
  setApiHeaders(res);

  if (req.method !== "POST") {
    return jsonError(res, 405, "Method not allowed");
  }

  if (!isAllowedOrigin(req)) {
    return jsonError(res, 403, "Forbidden");
  }

  const rateLimit = enforceRateLimit(req, res, {
    namespace: "chat",
    windowMs: 10 * 60 * 1000,
    maxRequests: 25,
  });
  if (!rateLimit.allowed) {
    return jsonError(res, 429, "Too many chat requests. Please wait a minute and try again.");
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const message = normalizeText(body.message, MAX_MESSAGE_LENGTH);
  const history = Array.isArray(body.history) ? body.history : [];

  if (!message) {
    return jsonError(res, 400, "Message is required");
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonError(res, 500, "Chat service not configured");
  }

  const contents = history
    .slice(-MAX_HISTORY_ITEMS)
    .map((msg) => {
      if (!msg || typeof msg !== "object") return null;
      const role = msg.role === "user" ? "user" : (msg.role === "assistant" || msg.role === "model" ? "model" : null);
      const content = normalizeText(msg.content, MAX_MESSAGE_LENGTH);
      if (!role || !content) return null;
      return { role, parts: [{ text: content }] };
    })
    .filter(Boolean);

  contents.push({ role: "user", parts: [{ text: message }] });

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 512,
            topP: 0.9,
          },
        }),
      }
    ).finally(() => clearTimeout(timeout));

    if (!response.ok) {
      const errorData = await response.text();
      console.error("AI service error:", errorData);
      return jsonError(res, 502, "AI service error");
    }

    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "I'm not sure about that. Give us a call at 919.441.0033.";

    return res.status(200).json({ reply });
  } catch (err) {
    console.error("Chat API error:", err);
    return jsonError(res, 500, "Failed to reach AI service");
  }
}
