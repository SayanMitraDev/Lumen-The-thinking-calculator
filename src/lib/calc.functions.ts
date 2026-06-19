import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const NlSchema = z.object({
  expression: z.string().describe("A pure math expression evaluable by mathjs (no words, no units unless needed). Use standard JS-style operators. For percentages use *0.15 style."),
  explanation: z.string().describe("A concise plain-English explanation of how the answer is derived, max 3 sentences."),
  formatted: z.string().describe("The final answer formatted with units or currency symbols where relevant."),
});

export const aiSolve = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ query: z.string().min(1).max(500) }).parse(input),
  )
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);
    const { experimental_output } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      experimental_output: Output.object({ schema: NlSchema }),
      system:
        "You convert natural-language math/word problems into a mathjs-evaluable expression and a friendly explanation. Always include the final numeric result in `formatted`. Examples: '15% tip on 47.50 split 3 ways' → expression: '(47.50 * 1.15) / 3', formatted: '$18.21 per person'.",
      prompt: data.query,
    });
    return experimental_output;
  });

export const aiExplain = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ expression: z.string().min(1).max(300), result: z.string() }).parse(input),
  )
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);
    const { text } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      system:
        "You are a clear math tutor. Explain the given calculation step by step in 2-5 short bullet points using markdown (-). Be concise and friendly.",
      prompt: `Expression: ${data.expression}\nResult: ${data.result}\n\nExplain the steps.`,
    });
    return { explanation: text };
  });