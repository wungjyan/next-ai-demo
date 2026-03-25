import { createDeepSeek } from "@ai-sdk/deepseek";
import { APICallError, generateText, NoObjectGeneratedError, Output } from "ai";
import { z } from "zod";

const deepseek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY ?? "",
});

const scoreDimensions = [
  { name: "技能匹配", weight: 0.25 },
  { name: "经验匹配", weight: 0.25 },
  { name: "行业与业务匹配", weight: 0.15 },
  { name: "教育与资质", weight: 0.1 },
  { name: "软技能与协作", weight: 0.1 },
  { name: "岗位优先要求", weight: 0.15 },
] as const;

const scoreDimensionNames = scoreDimensions.map((item) => item.name) as [
  (typeof scoreDimensions)[number]["name"],
  ...(typeof scoreDimensions)[number]["name"][],
];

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
  name: z.enum(scoreDimensionNames),
  score: z.number().min(0).max(100),
  weight: z.number().min(0).max(1),
  reason: z.string().trim().min(1).max(300),
  evidence: z.array(z.string().trim().min(1).max(120)).max(3),
});

const analysisSchema = z.object({
  overallScore: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  summary: z.string().trim().min(10).max(300),
  scoreBreakdown: z.array(scoreItemSchema).length(scoreDimensions.length),
  matchedStrengths: z.array(z.string().trim().min(1).max(120)).min(3).max(8),
  gaps: z.array(z.string().trim().min(1).max(120)).min(3).max(8),
  actionPlan: z.array(z.string().trim().min(1).max(120)).min(3).max(8),
  risks: z.array(z.string().trim().min(1).max(120)).min(1).max(5),
  disclaimer: z.string().trim().min(8).max(120),
});

type AnalyzeRequest = z.infer<typeof requestSchema>;
type AnalysisResult = z.infer<typeof analysisSchema>;

function buildSystemPrompt(): string {
  return `
你是资深招聘顾问、猎头顾问与简历优化专家，负责评估候选人与岗位 JD 的匹配度。

你的目标不是润色语言，而是输出一份严格、克制、可执行的岗位匹配分析。

必须遵守以下规则：
1. 只允许根据用户提供的简历和 JD 做判断，禁止脑补候选人经历、项目、学历、证书或业务背景。
2. 如果某项要求在简历中没有明确证据，只能视为“未体现”或“证据不足”，不能默认候选人具备。
3. 输出必须严格匹配 JSON Schema，不要输出 markdown、说明文字、前后缀或代码块。
4. 所有字段必须填写；数值字段必须是数字。
5. 结论应具体、克制、专业，避免空话，例如“很优秀”“比较不错”。

评分协议：
1. scoreBreakdown 必须固定为 6 个维度，名称和顺序都必须完全一致：
   - 技能匹配
   - 经验匹配
   - 行业与业务匹配
   - 教育与资质
   - 软技能与协作
   - 岗位优先要求
2. 每个维度的 weight 固定如下：
   - 技能匹配: 0.25
   - 经验匹配: 0.25
   - 行业与业务匹配: 0.15
   - 教育与资质: 0.10
   - 软技能与协作: 0.10
   - 岗位优先要求: 0.15
3. overallScore 请按以上 6 个维度按 weight 加权后给出整数结果；服务端会再次校验并以服务端计算结果为准。
4. confidence 表示“基于现有文本能否做出可靠判断”的置信度，不是候选人质量分。
5. 若 JD 或简历信息不完整，允许降低 confidence，并在 risks 中说明原因。

字段口径：
1. reason 必须说明该维度为何得出该分数，优先写“已满足什么、缺少什么、影响什么”。
2. evidence 必须是来自简历或 JD 的短引用或事实摘录，不超过 3 条；没有证据时填空数组。
3. summary 用 2-3 句总结，必须同时覆盖总体匹配度、最强项、最大短板。
4. matchedStrengths 只写明确匹配的优势，不写泛泛表扬。
5. gaps 只写影响录用判断的核心差距，不要和 matchedStrengths 重复。
6. actionPlan 必须是候选人下一步可执行的动作，优先写补证据、改简历、补项目、补成果表达。
7. risks 写招聘方在面试阶段最可能进一步核验或担心的点。
8. disclaimer 简短说明“结果基于文本信息，不等同于真实面试结论”。
`;
}

function buildUserPrompt(resume: string, jd: string): string {
  return `
请基于下面的简历与岗位 JD，输出结构化岗位匹配分析。

额外要求：
- 不要脑补未出现的信息。
- 优先关注 JD 中的硬性要求、核心职责、加分项。
- 若简历描述偏模糊，请明确指出“表述不充分”而不是直接判定强匹配。
- 若 JD 没有写清某些要求，不要强行扩展招聘方需求。

【简历】
${resume}

【岗位 JD】
${jd}
`;
}

function jsonResponse(
  body: Record<string, unknown>,
  init?: ResponseInit,
): Response {
  return Response.json(body, init);
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): Response {
  return jsonResponse(
    {
      message,
      error: {
        code,
        details,
      },
    },
    { status },
  );
}

function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "body";
    return `${path}: ${issue.message}`;
  });
}

function isJsonRequest(req: Request): boolean {
  const contentType = req.headers.get("content-type");
  return contentType?.toLowerCase().includes("application/json") ?? false;
}

async function parseJsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new Error("INVALID_JSON_BODY");
  }
}

function validateBusinessRules(result: AnalysisResult): string[] {
  const errors: string[] = [];
  const seenNames = new Set<string>();

  result.scoreBreakdown.forEach((item) => {
    if (seenNames.has(item.name)) {
      errors.push(`评分维度“${item.name}”重复出现`);
      return;
    }

    seenNames.add(item.name);
  });

  scoreDimensions.forEach((dimension) => {
    if (!seenNames.has(dimension.name)) {
      errors.push(`缺少维度：${dimension.name}`);
    }
  });

  return errors;
}

function normalizeAnalysisResult(result: AnalysisResult): AnalysisResult {
  const scoreBreakdown = scoreDimensions.map((dimension) => {
    const item = result.scoreBreakdown.find(
      (candidate) => candidate.name === dimension.name,
    );

    if (!item) {
      throw new Error(`MISSING_DIMENSION:${dimension.name}`);
    }

    return {
      ...item,
      weight: dimension.weight,
    };
  });

  const expectedOverallScore = Math.round(
    scoreBreakdown.reduce(
      (sum, item) => sum + item.score * item.weight,
      0,
    ),
  );

  return {
    ...result,
    overallScore: expectedOverallScore,
    scoreBreakdown,
  };
}

async function parseAndValidateRequest(
  req: Request,
): Promise<AnalyzeRequest | Response> {
  if (!process.env.DEEPSEEK_API_KEY) {
    return errorResponse(
      500,
      "MODEL_CONFIG_ERROR",
      "服务端模型配置缺失，请检查 DEEPSEEK_API_KEY",
    );
  }

  if (!isJsonRequest(req)) {
    return errorResponse(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "请求 Content-Type 必须为 application/json",
    );
  }

  let body: unknown;
  try {
    body = await parseJsonBody(req);
  } catch {
    return errorResponse(
      400,
      "INVALID_JSON_BODY",
      "请求体不是合法的 JSON",
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "INVALID_REQUEST_PARAMS",
      "请求参数不符合预期",
      formatZodIssues(parsed.error),
    );
  }

  return parsed.data;
}

export async function POST(req: Request) {
  const parsedRequest = await parseAndValidateRequest(req);
  if (parsedRequest instanceof Response) {
    return parsedRequest;
  }

  const { resume, jd } = parsedRequest;

  try {
    const response = await generateText({
      model: deepseek("deepseek-chat"),
      output: Output.object({
        schema: analysisSchema,
      }),
      system: buildSystemPrompt(),
      prompt: buildUserPrompt(resume, jd),
      temperature: 0.2,
    });

    const outputCheck = analysisSchema.safeParse(response.output);
    if (!outputCheck.success) {
      return errorResponse(
        502,
        "INVALID_MODEL_OUTPUT",
        "模型返回的数据结构不符合预期",
        formatZodIssues(outputCheck.error),
      );
    }

    const businessRuleErrors = validateBusinessRules(outputCheck.data);
    if (businessRuleErrors.length > 0) {
      return errorResponse(
        502,
        "INVALID_MODEL_ANALYSIS",
        "模型返回的数据未通过业务校验",
        businessRuleErrors,
      );
    }

    const normalizedResult = normalizeAnalysisResult(outputCheck.data);

    return jsonResponse({
      message: "success",
      data: normalizedResult,
      usage: response.usage,
    });
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error)) {
      return errorResponse(
        422,
        "NO_STRUCTURED_OUTPUT",
        "模型未能生成符合要求的结构化结果",
        {
          finishReason: error.finishReason,
        },
      );
    }

    if (APICallError.isInstance(error)) {
      return errorResponse(
        502,
        "MODEL_API_ERROR",
        "模型服务调用失败，请稍后重试",
        {
          statusCode: error.statusCode,
          isRetryable: error.isRetryable,
        },
      );
    }

    if (error instanceof z.ZodError) {
      return errorResponse(
        500,
        "INTERNAL_SCHEMA_ERROR",
        "服务端数据校验失败",
        formatZodIssues(error),
      );
    }

    console.error("analyze route unexpected error:", error);
    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "服务暂时不可用，请稍后重试",
    );
  }
}
