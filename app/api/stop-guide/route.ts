import { NextResponse } from 'next/server';

interface StopGuideResult {
  source: 'ai' | 'curated';
  places: string[];
  foods: string[];
  travelTip: string;
}

const CURATED_GUIDES: Record<
  string,
  { places: string[]; foods: string[]; travelTip: string }
> = {
  delhi: {
    places: ['Humayun’s Tomb', 'Qutub Minar', 'India Gate & Kartavya Path', 'Chandni Chowk'],
    foods: ['Chole Bhature in Paharganj', 'Parathas at Paranthe Wali Gali', 'Butter Chicken in Old Delhi'],
    travelTip: 'Use the Delhi Metro to skip peak-hour road traffic between Old and South Delhi.',
  },
  jaipur: {
    places: ['Amber Fort', 'Hawa Mahal', 'City Palace & Jantar Mantar', 'Nahargarh Fort Sunset'],
    foods: ['Dal Baati Churma', 'Pyaaz Kachori at Rawat', 'Lassi at Lassiwala (MI Road)'],
    travelTip: 'Start Amber Fort by 8:30 AM to beat midday heat and tour bus crowds.',
  },
  ajmer: {
    places: ['Ajmer Sharif Dargah', 'Ana Sagar Lake', 'Adhai Din Ka Jhonpra'],
    foods: ['Kadhi Kachori', 'Sohan Halwa', 'Rajasthani Thali near Station Road'],
    travelTip: 'Ajmer is a 30-minute drive from Pushkar over the scenic Nag Pahar pass.',
  },
  pushkar: {
    places: ['Brahma Temple', 'Pushkar Lake & Ghats', 'Savitri Mata Ropeway'],
    foods: ['Malpua near Brahma Temple', 'Falafel & Israeli Platters', 'Rose Lassi'],
    travelTip: 'Most ghats and markets are best explored on foot; wear slip-on shoes for temple visits.',
  },
  udaipur: {
    places: ['City Palace & Lake Pichola Boat Ride', 'Saheliyon-ki-Bari', 'Monsoon Palace (Sajjangarh)'],
    foods: ['Dal Baati Churma', 'Mirchi Bada', 'Rooftop dinner overlooking Lake Pichola'],
    travelTip: 'Book the sunset boat ride at Lake Pichola 1 hour before dusk; old city lanes suit walking or 2-wheelers.',
  },
  goa: {
    places: ['Fort Aguada', 'Baga & Anjuna Beaches', 'Fontainhas Latin Quarter (Panaji)', 'Dudhsagar Falls'],
    foods: ['Goan Fish Curry & Rice', 'Pork Vindaloo / Chicken Xacuti', 'Bebinca dessert'],
    travelTip: 'Rent scooters for North/South beach hopping and carry cash for small beach shacks.',
  },
  mumbai: {
    places: ['Gateway of India & Colaba', 'Marine Drive Sunset', 'Elephanta Caves', 'Bandra Bandstand'],
    foods: ['Vada Pav', 'Pav Bhaji at Juhu/Chowpatty', 'Bun Maska & Irani Chai'],
    travelTip: 'Use local trains or the Coastal Road/Sea Link outside peak office hours.',
  },
  bengaluru: {
    places: ['Lalbagh Botanical Garden', 'Cubbon Park', 'Bangalore Palace', 'Church Street'],
    foods: ['Masala Dosa at Vidyarthi Bhavan / CTR', 'Filter Coffee', 'Bisi Bele Bath'],
    travelTip: 'Plan attractions by neighbourhood to avoid cross-city traffic.',
  },
  manali: {
    places: ['Solang Valley', 'Hadimba Devi Temple', 'Old Manali Cafes', 'Atal Tunnel / Sissu'],
    foods: ['Siddu (steamed local bread)', 'Himalayan Trout', 'Hot Thukpa & Momos'],
    travelTip: 'Leave before 7:30 AM for Solang Valley or Atal Tunnel to avoid mountain bottlenecks.',
  },
  paris: {
    places: ['Eiffel Tower & Trocadero', 'Louvre Museum', 'Montmartre & Sacre-Coeur', 'Seine River Cruise'],
    foods: ['Fresh Croissants & Pain au Chocolat', 'Steak Frites', 'Macarons & Crepes'],
    travelTip: 'Buy a multi-day Metro pass and book Louvre/Eiffel timed tickets in advance.',
  },
  london: {
    places: ['Tower of London & Tower Bridge', 'British Museum', 'Westminster & Big Ben', 'Camden Market'],
    foods: ['Fish & Chips', 'Borough Market Street Food', 'Sunday Roast'],
    travelTip: 'Tap your contactless card or phone on the Tube/buses—daily fare capping applies automatically.',
  },
  tokyo: {
    places: ['Senso-ji Temple (Asakusa)', 'Shibuya Crossing & Meiji Jingu', 'Shinjuku Gyoen', 'TeamLab Planets'],
    foods: ['Tonkotsu Ramen', 'Tsukiji Outer Market Sushi', 'Matcha Desserts'],
    travelTip: 'Get a Suica/Pasmo card on your phone for seamless train and convenience-store payments.',
  },
};

function getCuratedGuide(
  city: string,
  duration?: string,
  travelMode?: string
): StopGuideResult {
  const key = city.trim().toLowerCase();
  const match = CURATED_GUIDES[key];
  if (match) {
    return { source: 'curated', ...match };
  }

  const modeHint = travelMode ? ` when arriving by ${travelMode}` : '';
  const durHint = duration ? ` (${duration})` : '';
  return {
    source: 'curated',
    places: [
      `${city} Old Town / Heritage Walk`,
      `${city} Central Market & Local Bazaar`,
      `Top Scenic Viewpoint in ${city}`,
    ],
    foods: [
      `Signature Regional Thali / Platter in ${city}`,
      `Popular Street Food & Local Chai/Coffee Spot`,
      `Local Bakery or Sweet Shop`,
    ],
    travelTip: `Group nearby sights in ${city}${durHint} into morning and evening loops${modeHint} to save transit time.`,
  };
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQUESTS;
}

export async function POST(request: Request) {
  try {
    const clientIp =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    if (isRateLimited(clientIp)) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment.' },
        { status: 429 }
      );
    }

    const body = (await request.json()) as {
      city?: string;
      duration?: string;
      travelMode?: string;
      exclude?: string[];
    };
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    if (!city || city.length > 80) {
      return NextResponse.json(
        { error: 'City name must be between 1 and 80 characters.' },
        { status: 400 }
      );
    }

    const duration =
      typeof body.duration === 'string' ? body.duration.trim().slice(0, 40) : undefined;
    const travelMode =
      typeof body.travelMode === 'string' ? body.travelMode.trim().slice(0, 40) : undefined;

    const excludeList = Array.isArray(body.exclude)
      ? body.exclude
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 60))
          .slice(0, 10)
      : [];

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        getCuratedGuide(city, duration, travelMode)
      );
    }

    const excludeNote =
      excludeList.length > 0
        ? `\nDo NOT repeat any of these already-shown suggestions: ${excludeList.join(', ')}. Give fresh alternatives.`
        : '';

    const prompt = `Give concise travel suggestions for a group trip stop in "${city}"${
      duration ? ` (stay: ${duration})` : ''
    }${travelMode ? ` (arriving by ${travelMode})` : ''}.${excludeNote}
Return ONLY valid JSON with this exact shape:
{
  "places": ["3-4 must-visit places"],
  "foods": ["3 must-try local foods/spots"],
  "travelTip": "1 short practical transit/timing tip"
}`;

    const models = [
      'gemini-flash-latest',
      'gemini-flash-lite-latest',
      'gemini-2.0-flash',
    ];

    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(5000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: excludeList.length > 0 ? 0.85 : 0.5,
              },
            }),
          }
        );

        if (!res.ok) continue;

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) continue;

        const cleanedText = text
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '')
          .trim();
        const parsed = JSON.parse(cleanedText) as Partial<StopGuideResult>;
        if (
          Array.isArray(parsed.places) &&
          Array.isArray(parsed.foods) &&
          typeof parsed.travelTip === 'string'
        ) {
          return NextResponse.json({
            source: 'ai',
            places: parsed.places.slice(0, 4),
            foods: parsed.foods.slice(0, 4),
            travelTip: parsed.travelTip,
          } satisfies StopGuideResult);
        }
      } catch {
        // Try next model
      }
    }

    return NextResponse.json(
      getCuratedGuide(city, body.duration, body.travelMode)
    );
  } catch {
    return NextResponse.json(
      getCuratedGuide('this destination')
    );
  }
}
