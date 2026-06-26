hey so heres exactly what to change. three files need edits.

FILE 1: apps/api/src/lib/llm-gateway.ts

find this line:
```
      default:
        throw new Error(`Unsupported LLM provider: ${provider}`);
```

replace it with this ENTIRE block (inserting the minimax case BEFORE default):

```
      case 'minimax': {
        const apiKey = config.apiKey || process.env.MINIMAX_API_KEY || process.env.LLM_API_KEY || '';
        const apiUrl = config.apiUrl || process.env.LLM_BASE_URL || 'https://api.minimax.io/anthropic';
        const model = config.model || process.env.LLM_MODEL || 'MiniMax-M3';
        const sysMsg = finalMessages.filter((m) => m.role === 'system');
        const userAndAssMsg = finalMessages.filter((m) => m.role !== 'system');
        const systemPrompt = sysMsg.map((m) => m.content).join('\n\n');
        const maxOut = options?.maxTokens || 65536;
        const response = await fetch(`${apiUrl}/v1/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model, system: systemPrompt || undefined, messages: userAndAssMsg.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content })), max_tokens: maxOut, temperature: options?.temperature ?? 0.3 }),
        });
        if (!response.ok) { const errText = await response.text(); throw new Error(`MiniMax API error: ${response.status} - ${errText}`); }
        const resData = await response.json();
        let textContent = '';
        if (Array.isArray(resData.content)) {
          textContent = resData.content.map((c: any) => { if (c.type === 'text' && c.text) return c.text; if (c.type === 'thinking' && (c.thinking || c.text)) return c.thinking || c.text || ''; return ''; }).join('');
        }
        if (!textContent.trim() && resData.reasoning_content) textContent = resData.reasoning_content;
        textContent = textContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        if (!textContent.trim() && resData.usage?.output_tokens > 10) { console.warn('MiniMax M3 consumed tokens but returned no extractable text'); textContent = JSON.stringify(resData.content); }
        const usage = resData.usage ? { promptTokens: Number(resData.usage.input_tokens||0), completionTokens: Number(resData.usage.output_tokens||0), totalTokens: Number(resData.usage.input_tokens||0)+Number(resData.usage.output_tokens||0) } : undefined;
        return { content: textContent, model: resData.model ?? model, usage };
      }

      default:
        throw new Error(`Unsupported LLM provider: ${provider}`);
```

also in that same file find the line:
```
          content: choice?.message?.content || choice?.message?.reasoning || '',
```
and replace the `return {` block for openai case so content gets sanitized. replace:
```
        return {
          content: choice?.message?.content || choice?.message?.reasoning || '',
```
with:
```
        const rawContent = choice?.message?.content || choice?.message?.reasoning || '';
        return {
          content: rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*?(?=<file)/, '').trim(),
```

FILE 2: packages/shared/src/types/llm.ts

find:
```
export type LLMProvider = 'openai' | 'anthropic' | 'ollama' | 'openrouter';
```
replace with:
```
export type LLMProvider = 'openai' | 'anthropic' | 'ollama' | 'openrouter' | 'minimax';
```

FILE 3: apps/api/src/routes/orchestrator.ts

find ALL three occurrences of:
```
as 'openai' | 'anthropic' | 'ollama' | 'openrouter'
```
replace ALL three with:
```
as 'openai' | 'anthropic' | 'ollama' | 'openrouter' | 'minimax'
```

after making all changes run: cd /app && npx tsc -p apps/api/tsconfig.json --skipLibCheck
if it compiles clean, git add -A && git commit -m "add minimax m3 provider with thinking block handling" && git push origin master
then restart the atom_api container

go.
