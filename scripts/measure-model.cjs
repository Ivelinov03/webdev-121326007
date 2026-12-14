const fs = require("node:fs");
const {parseEnv} = require("node:util");
Object.assign(process.env, parseEnv(fs.readFileSync(".env", "utf8")));

const db = require("../data/db");
const {geminiClient} = require("../services/labRecommendation");
const originalFetch = global.fetch;
let usage;

global.fetch = async (...args) => {
  const response = await originalFetch(...args);
  if (!response.ok) throw new Error("Provider HTTP " + response.status);
  usage = (await response.clone().json()).usageMetadata;
  return response;
};

(async () => {
  try {
    if (process.env.GEMINI_MODEL !== "gemini-3.5-flash-lite")
      throw new Error("Model differs from the verified pricing.");

    const labs = await require("../data/labsData").getAllLabs();
    const result = await geminiClient({
      description: "I need GPUs and robotic arms for a computer vision project.",
      labs: labs.map(({id,name,equipment}) => ({id,name,equipment})),
      signal: AbortSignal.timeout(10000)
    });
    if (!labs.some(lab => lab.id === result?.labId))
      throw new Error("Invalid recommended lab.");
    if (!Number.isInteger(usage?.promptTokenCount) ||
        !Number.isInteger(usage?.candidatesTokenCount))
      throw new Error("Provider did not return token counts.");

    const input = usage.promptTokenCount;
    const cached = usage.cachedContentTokenCount || 0;
    const output = usage.candidatesTokenCount;
    const thinking = usage.thoughtsTokenCount || 0;
    const report = {
      measuredAt: new Date().toISOString(),
      model: process.env.GEMINI_MODEL,
      inputTokens: input,
      cachedInputTokens: cached,
      outputTokens: output,
      thinkingTokens: thinking,
      estimatedStandardPaidUSD:
        ((input-cached)*0.30 + cached*0.03 + (output+thinking)*2.50)/1000000,
      pricingSource: "https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite",
      note: "Measured real recommendation. List-price estimate, not actual billing. Free-tier usage may be free."
    };
    fs.mkdirSync("docs/evidence", {recursive:true});
    fs.writeFileSync("docs/evidence/model-usage.json",
      JSON.stringify(report,null,2)+"\n");
    console.log(JSON.stringify(report,null,2));
  } catch (error) {
    console.error("Measurement failed:", error.name);
    process.exitCode = 1;
  } finally {
    await db.pool.end();
  }
})();
