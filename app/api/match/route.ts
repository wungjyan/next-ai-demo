import { createDeepSeek } from '@ai-sdk/deepseek';
import { generateText } from 'ai';
import { z } from 'zod';

const deepseek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY ?? ''
});

const requestSchema = z.object({
  resume: z
    .string()
    .trim()
    .min(50, '简历内容至少 50 个字符')
    .max(20000, '简历内容过长，请精简到 20000 字符以内'),
  jd: z
    .string()
    .trim()
    .min(50, 'JD 内容至少 50 个字符')
    .max(20000, 'JD 内容过长，请精简到 20000 字符以内'),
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

function buildPrompt(resume: string, jd: string): string {
  return `你是资深招聘顾问与简历优化专家。请对候选人简历与岗位 JD 进行匹配分析，输出严格的 JSON 格式结果。

评分规则：
- scoreBreakdown 维度固定使用以下名称：技能匹配、经验匹配、行业与业务匹配、教育与资质、软技能与协作、岗位优先要求。
- 每个维度给出 score(0-100)、weight(0-1) 和简短 reason；所有维度的 weight 之和必须等于 1。
- overallScore = 各维度 score × weight 的加权总和，四舍五入到整数。
- evidence 只能逐字引用简历或 JD 中的关键短句，禁止杜撰或改写。
- summary 用 2-3 句话概括候选人与岗位的整体契合情况。
- confidence 反映信息完整度：简历/JD 信息充分则接近 1，信息模糊或缺失则接近 0。
- matchedStrengths、gaps、actionPlan 必须具体可执行，避免泛泛而谈。
- risks 指出评估盲区，例如关键信息不足、描述过于模糊等。
- disclaimer 需强调该结果仅作求职辅助参考，不替代真实面试与人工筛选。

输出格式示例：
{
  "overallScore": 75,
  "confidence": 0.85,
  "summary": "...",
  "scoreBreakdown": [
    {"name": "技能匹配", "score": 80, "weight": 0.25, "reason": "...", "evidence": ["..."]}
  ],
  "matchedStrengths": ["..."],
  "gaps": ["..."],
  "actionPlan": ["..."],
  "risks": ["..."],
  "disclaimer": "..."
}

【简历】
${resume}

【JD】
${jd}

请直接输出 JSON，不要包含任何其他文字。`;
}

function extractJson(text: string): string {
  // 尝试提取 JSON 块
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    return jsonMatch[1].trim();
  }
  // 尝试找到 JSON 对象
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return text.slice(start, end + 1);
  }
  return text;
}

export async function POST(req: Request) {
  try {
    if (typeof process.env.DEEPSEEK_API_KEY !== 'string' || process.env.DEEPSEEK_API_KEY.length === 0) {
      return Response.json(
        { error: '服务端缺少 DEEPSEEK_API_KEY 环境变量' },
        { status: 500 },
      );
    }

    const json = await req.json();
    const parsed = requestSchema.safeParse(json);

    if (parsed.success === false) {
      return Response.json(
        {
          error: '请求参数不合法',
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const { resume, jd } = parsed.data;

    const result = await generateText({
      model: deepseek('deepseek-chat'),
      prompt: buildPrompt(resume, jd),
      temperature: 0.2,
      maxOutputTokens: 3500,
    });

    const jsonText = extractJson(result.text);
    let output: unknown;
    try {
      output = JSON.parse(jsonText);
    } catch {
      return Response.json(
        { error: '匹配分析失败', message: '模型返回内容无法解析为 JSON' },
        { status: 500 },
      );
    }

    const validationResult = analysisSchema.safeParse(output);
    if (!validationResult.success) {
      return Response.json(
        {
          error: '匹配分析失败',
          message: '模型返回内容不符合预期格式',
          details: validationResult.error.flatten(),
        },
        { status: 500 },
      );
    }

    return Response.json({
      data: validationResult.data,
      usage: result.usage,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '匹配分析失败，请稍后重试';

    return Response.json(
      {
        error: '匹配分析失败',
        message,
      },
      { status: 500 },
    );
  }
}