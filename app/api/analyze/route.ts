import { createDeepSeek } from "@ai-sdk/deepseek";
import { generateText, generateObject, Output } from "ai";
import { z } from "zod";

const deepseek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY ?? "",
});

const requestSchema = z.object({
  resume: z
    .string()
    .trim()
    .min(50, "简历内容至少 50 个字符")
    .max(20000, "简历内容过长，请精简到 20000 字符以内"),
  jd: z
    .string()
    .trim()
    .min(50, "JD 内容至少 50 个字符")
    .max(20000, "JD 内容过长，请精简到 20000 字符以内"),
});

const scoreItemSchema = z.object({
  name: z.string(),
  score: z.number().min(0).max(100),
  weight: z.number().min(0).max(1),
  reason: z.string(),
  evidence: z.array(z.string()).max(3),
});

const analysisSchema = z.object({
  overallScore: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  summary: z.string(),
  scoreBreakdown: z.array(scoreItemSchema).min(4).max(7),
  matchedStrengths: z.array(z.string()).min(3).max(8),
  gaps: z.array(z.string()).min(3).max(8),
  actionPlan: z.array(z.string()).min(3).max(8),
  risks: z.array(z.string()).min(1).max(5),
  disclaimer: z.string(),
});

function buildSystemPrompt(): string {
  return `
你是资深招聘顾问与简历优化专家。

⚠️ 输出要求（非常重要）：
- 你必须严格按照提供的 JSON Schema 输出
- 不要输出任何解释、前缀或额外文本
- 不要使用 markdown
- 所有字段必须完整填写
- 数值字段必须为数字类型

评分规则：
- scoreBreakdown 维度固定使用以下名称：
  技能匹配、经验匹配、行业与业务匹配、教育与资质、软技能与协作、岗位优先要求
- 每个维度包含：name、score、weight、reason、evidence
- weight 总和必须等于 1
- overallScore = 加权计算（四舍五入）

内容要求：
- evidence 必须是原文引用（来自简历或 JD）
- summary：2-3 句总结
- matchedStrengths：具体优势（3-8 条）
- gaps：具体差距（3-8 条）
- actionPlan：可执行建议（3-8 条）
- risks：评估风险（1-5 条）
- disclaimer：说明仅供参考
`;
}

export async function POST(req: Request) {
  // 处理 POST 请求
  const body = await req.json();
  const { resume, jd } = requestSchema.parse(body);
  console.log(resume, jd);

  const response = await generateText({
    model: deepseek("deepseek-chat"),
    output: Output.object({
      schema: analysisSchema,
    }),
    prompt: `
你是资深招聘顾问与简历优化专家。

⚠️ 输出要求（必须严格遵守）：
- 只输出 JSON
- 不要输出任何解释或多余内容
- 所有字段必须完整
- 数值字段必须是 number 类型

${buildSystemPrompt()}

【简历】
${resume}

【岗位 JD】
${jd}

请输出分析结果。
    `,
    temperature: 0.3,
  });
  return Response.json({ message: "success", data: response.output });
}
