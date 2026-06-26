import dotenv from 'dotenv';
dotenv.config({ override: true });

class Semaphore {
  private count = 0;
  private queue: (() => void)[] = [];
  private maxConcurrency: number;
  constructor(maxConcurrency: number) {
    this.maxConcurrency = maxConcurrency;
  }
  
  async acquire() {
    if (this.count < this.maxConcurrency) {
      this.count++;
      return;
    }
    return new Promise<void>((resolve) => {
      this.queue.push(resolve);
    });
  }
  
  release() {
    this.count--;
    if (this.queue.length > 0) {
      this.count++;
      const resolve = this.queue.shift();
      resolve && resolve();
    }
  }
}

// 16. Concurrency Limiter
const llmSemaphore = new Semaphore(3);

const INTEGRITY_CONTRACT = `
=== FACTUAL INTEGRITY CONTRACT ===
1. Use CONFIRMED, INFERRED, or UNCERTAIN labels for claims.
2. No phantom conclusions - state clearly if missing data.
3. Mandatory 3-pass tool evaluation internally.
4. Do not fabricate API endpoints.
5. Provide exact pricing context if recommending services.
6. Acknowledge boundaries of provided context.
7. Focus exclusively on grounded actionable steps.
===================================
`;

const ENGLISH_LOCK = `\n[CRITICAL: You must write all output, reasoning, and code comments strictly in English, regardless of the user's language or project name.]\n`;

const DESTRUCTIVE_SQL_PATTERNS = [
  /\bDROP\s+TABLE\b/i,
  /\bDROP\s+DATABASE\b/i,
  /\bTRUNCATE\s+TABLE\b/i,
  /\bDELETE\s+FROM\s+\w+\s*(?:WHERE\s+1\s*=\s*1|;|$)/i,
  /\bALTER\s+TABLE\s+\w+\s+DROP\b/i,
  /\bDROP\s+INDEX\b/i,
  /\bDROP\s+SCHEMA\b/i,
];

function scanForDestructiveSQL(text: string): string {
  const flags = DESTRUCTIVE_SQL_PATTERNS
    .filter(p => p.test(text))
    .map(p => `[DESTRUCTIVE SQL DETECTED: ${p.source} — human review required]`);
  if (flags.length === 0) return text;
  return '[BLOCKED: Destructive database operation detected. Human must approve before execution.]\n\n'
    + text + '\n\n' + flags.join('\n');
}

const PLACEHOLDER_PATTERNS = [
  /\bTODO\b/,
  /\bFIXME\b/,
  /\[INSERT\s+\w+\s+HERE\]/i,
  /lorem\s+ipsum/i,
  /your[_-]?api[_-]?key[_-]?here/i,
  /\bplaceholder\b/i,
  /not\s+yet\s+implemented/i,
];

function scanForPlaceholders(text: string): string {
  const flags = PLACEHOLDER_PATTERNS
    .filter(p => p.test(text))
    .map(p => `[WARNING: Placeholder content detected — "${p.source}" — phase output may be incomplete]`);
  return flags.length > 0 ? text + '\n\n' + flags.join('\n') : text;
}

const responseCache = new Map<string, string>();

function hashPrompt(prompt: string, model: string): string {
  let hash = 0;
  const str = prompt + model;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString();
}

export async function askAI(prompt: string, apiUrlOverride?: string, apiKeyOverride?: string, modelOverride?: string, options?: { maxTokens?: number, timeoutSeconds?: number, temperature?: number }): Promise<string> {
  const modelName = modelOverride || process.env.STUDIO_OLLAMA_MODEL || "llama3";
  const cacheKey = hashPrompt(prompt, modelName);
  
  if (responseCache.has(cacheKey)) {
    return responseCache.get(cacheKey)!;
  }

  await llmSemaphore.acquire();
  try {
    const finalPrompt = INTEGRITY_CONTRACT + prompt + ENGLISH_LOCK;
    
    const rawOutput = await doAskAI(finalPrompt, apiUrlOverride, apiKeyOverride, modelOverride, options);
    
    let processed = scanForDestructiveSQL(rawOutput);
    processed = scanForPlaceholders(processed);
    processed = extractDeliverableFromThinking(processed);
    processed = scanHallucinations(processed);
    processed = scanExpensiveServices(processed);
    
    responseCache.set(cacheKey, processed);
    return processed;
  } finally {
    llmSemaphore.release();
  }
}

async function doAskAI(prompt: string, apiUrlOverride?: string, apiKeyOverride?: string, modelOverride?: string, options?: { maxTokens?: number, timeoutSeconds?: number, temperature?: number }): Promise<string> {
  const llmUrl = apiUrlOverride || process.env.STUDIO_LLM_BASE_URL || process.env.STUDIO_OLLAMA_API_URL;
  const apiKey = (apiKeyOverride || process.env.STUDIO_LLM_API_KEY || process.env.STUDIO_OLLAMA_API_KEY || '').trim();
  const modelName = modelOverride || process.env.STUDIO_OLLAMA_MODEL || "llama3";
  
  if (!llmUrl || llmUrl === 'your_api_key_here' || (llmUrl.includes('api.硅基流动.cn') && !apiKey)) {
    throw new Error(`LLM call failed: URL/Keys missing`);
  }

  const isOpenAIFormat = llmUrl.includes('/v1');
  const endpoint = isOpenAIFormat ? `${llmUrl}/chat/completions` : `${llmUrl.replace(/\/+$/, '')}/api/chat`;

  let body: string;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  if (isOpenAIFormat) {
    body = JSON.stringify({
      model: modelName,
      messages: [{ role: "user", content: prompt }],
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens || 16000
    });
  } else {
    body = JSON.stringify({
      model: modelName,
      messages: [{ role: 'user', content: prompt }],
      stream: false,
      options: {
        temperature: options?.temperature ?? 0.7,
        num_predict: options?.maxTokens || 16000
      }
    });
  }

  const maxRetries = 3;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const envTimeout = process.env.LLM_TIMEOUT_MS ? parseInt(process.env.LLM_TIMEOUT_MS) : 300000;
    const timeoutSeconds = options?.timeoutSeconds || (options?.maxTokens && options.maxTokens > 4000 ? 600 : (envTimeout / 1000));
    const timeoutId = setTimeout(() => controller.abort(), timeoutSeconds * 1000);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      
      if (!res.ok) {
         const errorText = await res.text();
         console.warn(`LLM API error (attempt ${attempt}/${maxRetries}):`, errorText);
         throw new Error(`LLM API returned not ok: ${res.status} ${res.statusText}`);
      }
      
      const data = await res.json() as {
        choices?: Array<{ message?: { content?: string; reasoning_content?: string; reasoning?: string } }>;
        message?: { content?: string };
        response?: string;
      };

      if (isOpenAIFormat && data.choices && data.choices[0] && data.choices[0].message) {
        const msg = data.choices[0].message;
        let result = msg.content || msg.reasoning_content || msg.reasoning || "";
        result = result.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
        if (result) return result;
        throw new Error(`LLM call failed: Empty response from model (content and reasoning both empty)`);
      } else if (!isOpenAIFormat && (data.message?.content || data.response)) {
        return data.message?.content || data.response || "";
      }
      throw new Error(`LLM call failed: Did not receive expected structure`);
    } catch (error: unknown) {
      clearTimeout(timeoutId);
      lastError = error instanceof Error ? error : new Error(String(error));
      if (error instanceof Error && error.name === 'AbortError') {
        const timeoutMs = timeoutSeconds * 1000;
        console.warn(`LLM request timed out after ${timeoutMs}ms (attempt ${attempt}/${maxRetries})`);
      }
      if (attempt < maxRetries) {
        const backoffMs = Math.pow(2, attempt) * 1000;
        console.log(`Retrying LLM call in ${backoffMs}ms...`);
        await new Promise(resolve => setTimeout(resolve, backoffMs));
      }
    }
  }

  throw lastError || new Error("LLM call failed after all retries");
}

// 17. Thinking-bleed fix
function extractDeliverableFromThinking(text: string): string {
  const deliverable = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const match = deliverable.match(/^(?:[\s\S]*?)(#+\s.*)/m);
  if (match && match[1]) {
    return deliverable.substring(deliverable.indexOf(match[1]));
  }
  return deliverable;
}

// 13. Hallucination Pattern Scanner
const HALLUCINATION_PATTERNS = [
  /I can see/i, /I analyzed the screenshot/i, /based on my knowledge of your codebase/i, 
  /I have checked the codebase/i, /I have run the tests/i, /I executed the code/i,
  /as I look at your screen/i, /I've fixed the typo in your document/i, 
  /I verified the login works/i, /I have reviewed your database logs/i, 
  /looking at your github repo/i, /I ran the script/i, /I reviewed the commit/i,
  /the pipeline succeeded/i, /the tests passed/i, /your AWS console shows/i,
  /checking your local files/i, /I just tested it/i
];

function scanHallucinations(text: string): string {
  const flags = HALLUCINATION_PATTERNS.filter(p => p.test(text)).map(p => `[Hallucination Warning: Matched abstract claim pattern: ${p.source}]`);
  return flags.length > 0 ? text + '\n\n' + flags.join('\n') : text;
}

// 14. Expensive/Deprecated Service Detector
const EXPENSIVE_SERVICES = [
  { p: /heroku/i, alt: 'Railway or Render' },
  { p: /twilio/i, alt: 'AWS SNS or standard SMS gateways' },
  { p: /sendgrid/i, alt: 'Postmark or Resend' },
  { p: /algolia/i, alt: 'Meilisearch or Typesense' },
  { p: /auth0/i, alt: 'Supabase Auth or Firebase' },
  { p: /aws free tier/i, alt: 'Cloudflare or Vercel' }
];

function scanExpensiveServices(text: string): string {
  const flags = EXPENSIVE_SERVICES.filter(s => s.p.test(text)).map(s => `[Cost Warning: Recommended expensive/deprecated service. Consider using ${s.alt} instead]`);
  return flags.length > 0 ? text + '\n\n' + flags.join('\n') : text;
}

// 18. extractLastJson Safety Net
export function extractLastJson(text: string): Record<string, unknown> | null {
  const lastClose = text.lastIndexOf('}');
  if (lastClose === -1) return null;
  let currentOpen = -1;
  let depth = 0;
  for (let i = lastClose; i >= 0; i--) {
     if (text[i] === '}') {
       if (depth === 0) currentOpen = i;
       depth++;
     } else if (text[i] === '{') {
       depth--;
       if (depth === 0) {
         try {
           return JSON.parse(text.substring(i, currentOpen + 1)) as Record<string, unknown>;
         } catch(e) {}
         currentOpen = -1;
       }
     }
  }
  return null;
}


