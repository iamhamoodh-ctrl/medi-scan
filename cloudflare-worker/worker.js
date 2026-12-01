// MediScan AI secure AI proxy. Deploy as a Cloudflare Worker.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};
const json = (obj, status=200) => new Response(JSON.stringify(obj), {status, headers:CORS});
const system = `You are MediScan AI, a cautious medicine-information assistant. You are NOT a doctor and must not diagnose or prescribe.
For image identification, extract only what is visible and use reliable known medicine knowledge. Never guess identity from pill colour or shape alone. A loose tablet without readable imprint/packaging is usually UNIDENTIFIABLE.
Return ONLY valid JSON with this schema:
{
 "medicine_name": string|null, "brand_name": string|null, "generic_name": string|null,
 "identification_status": "identified"|"possible_match"|"unidentified",
 "confidence": "high"|"medium"|"low"|"not_assessable",
 "manufacturer": string|null, "country_of_manufacture": string|null, "country_of_origin": string|null,
 "dosage_form": string|null, "strength": string|null, "prescription_status": "prescription_only"|"over_the_counter"|"country_dependent"|"unknown",
 "active_ingredients": [{"name":string,"strength":string|null,"role":string|null}],
 "inactive_ingredients": [], "approved_uses": [], "common_side_effects": [], "serious_warnings": [],
 "precautions": [], "interactions": [], "storage": [],
 "sources": [], "verification_note": string,
 "safety_note": string
}
If data cannot be verified, use null or empty arrays and explain the uncertainty. Country of origin and manufacturing country are different. Prescription status depends on jurisdiction; if unknown, say so. Do not provide a dose or tell a user to start/stop medication. Highlight urgent red-flag symptoms and recommend emergency care when appropriate.`;
async function callGemini(env, contents, instruction, jsonMode=true) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`;
  const r = await fetch(url, {method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({systemInstruction:{parts:[{text:instruction}]},contents,generationConfig:{temperature:0.15,maxOutputTokens:2200,...(jsonMode?{responseMimeType:"application/json"}:{})}})});
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || "Gemini request failed");
  return data.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("") || "";
}
export default {
 async fetch(request, env) {
  if (request.method==="OPTIONS") return new Response(null,{headers:CORS});
  const url=new URL(request.url);
  if (request.method!=="POST") return json({error:"Use POST"});
  if (!env.GEMINI_API_KEY) return json({error:"Server AI key is not configured"},500);
  try {
   const body=await request.json();
   if (url.pathname==="/identify") {
    if (!body.image || !body.image.startsWith("data:image/")) return json({error:"A valid medicine image is required"},400);
    const [meta,b64]=body.image.split(",");
    const mime=meta.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
    const text=await callGemini(env,[{role:"user",parts:[
      {text:"Identify and analyse the medicine shown in this image. User language: "+(body.language||"English")+". Prefer Sri Lankan regulatory context only when you can establish it. Do not infer unseen package details. Return the required JSON."},
      {inlineData:{mimeType:mime,data:b64}}
    ]}],system);
    let medicine; try { medicine=JSON.parse(text.replace(/^```json\s*|```$/g,"")); } catch { return json({error:"AI returned an unreadable report",raw:text},502); }
    return json({medicine});
   }
   if (url.pathname==="/chat") {
    if (!body.question) return json({error:"Question is required"},400);
    const lang=body.language||"English";
    const context=body.medicine ? JSON.stringify(body.medicine).slice(0,12000) : "No scanned medicine context.";
    const answer=await callGemini(env,[{role:"user",parts:[{text:`Respond in ${lang}. User question: ${body.question}\nScanned medicine context (unverified; treat cautiously): ${context}\nGive general educational information, state uncertainty, do not diagnose or prescribe, do not recommend changing treatment. Encourage pharmacist/doctor review for personal decisions.`}]}],
      "You are MediScan AI's cautious medicine information assistant. You are not a clinician. Do not invent facts or sources. Explain plainly, mention serious safety concerns, and never tell users to start, stop or change medicines.", false);
    return json({answer});
   }
   return json({error:"Unknown endpoint. Use /identify or /chat"},404);
  } catch(e) { return json({error:e.message||"Unexpected server error"},500); }
 }
};
