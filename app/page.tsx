"use client";

import { FormEvent, useMemo, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ModeToggle } from "@/components/mode-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ScoreItem = {
  name: string;
  score: number;
  weight: number;
  reason: string;
  evidence: string[];
};

type MatchAnalysis = {
  overallScore: number;
  confidence: number;
  summary: string;
  scoreBreakdown: ScoreItem[];
  matchedStrengths: string[];
  gaps: string[];
  actionPlan: string[];
  risks: string[];
  disclaimer: string;
};

type MatchResponse = {
  message: string;
  data: MatchAnalysis;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
};

type ApiErrorPayload = {
  message?: string;
  error?: {
    code?: string;
    details?: unknown;
  };
};

type RequestErrorState = {
  title: string;
  code?: string;
  details: string[];
};

const minInputLength = 50;

const defaultResume = `王小明
5年前端工程师，熟悉 React、TypeScript、Next.js。
负责过电商平台重构，将首屏加载时间从 4.2s 降到 1.9s。
主导过 A/B 测试平台开发，支撑日均 200 万 PV。
与产品、设计、测试协作推进迭代，带过 2 名初级工程师。`;

const defaultJd = `高级前端工程师
岗位职责：负责公司增长业务前端架构设计与核心功能开发，优化性能和稳定性。
任职要求：
1. 3 年以上前端开发经验，精通 React、TypeScript；
2. 有 Next.js 或 SSR 项目经验；
3. 具备复杂交互和性能优化经验；
4. 有跨团队协作能力，能够推动项目落地；
5. 加分项：有数据看板或实验平台经验。`;

export default function Page() {
  const [resume, setResume] = useState(defaultResume);
  const [jd, setJd] = useState(defaultJd);
  const [result, setResult] = useState<MatchResponse | null>(null);
  const [error, setError] = useState<RequestErrorState | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const resumeLength = resume.trim().length;
  const jdLength = jd.trim().length;

  const readyToSubmit = useMemo(() => {
    return resumeLength >= minInputLength && jdLength >= minInputLength;
  }, [jdLength, resumeLength]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ resume, jd }),
      });

      const payload = (await response.json()) as MatchResponse | ApiErrorPayload;

      if (!response.ok) {
        throw toRequestError(payload as ApiErrorPayload);
      }

      setResult(payload as MatchResponse);
    } catch (submitError) {
      setResult(null);
      setError(normalizeRequestError(submitError));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
        <PageHeader />

        <section className="space-y-8">
          <Card className="overflow-hidden">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle>输入内容</CardTitle>
                  <CardDescription>
                    粘贴简历和岗位 JD，提交后直接查看匹配结果。
                  </CardDescription>
                </div>
                <Badge variant="outline">DeepSeek Structured Output</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="grid gap-6 xl:grid-cols-2">
                  <FieldBlock
                    description="至少 50 个字符，建议粘贴完整工作经历、项目经历和关键成果。"
                    label="简历内容"
                    value={resume}
                    onChange={setResume}
                  />

                  <FieldBlock
                    description="至少 50 个字符，建议保留岗位职责、硬性要求和加分项。"
                    label="岗位 JD"
                    value={jd}
                    onChange={setJd}
                  />
                </div>

                <div className="flex flex-col gap-4 rounded-2xl border border-border bg-linear-to-b from-muted/70 to-card/90 p-4 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">输入校验</p>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <LengthBadge current={resumeLength} label="简历" />
                      <LengthBadge current={jdLength} label="JD" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      className="min-w-28"
                      disabled={!readyToSubmit || isLoading}
                      size="lg"
                      type="submit"
                    >
                      {isLoading ? "分析中..." : "开始分析"}
                    </Button>
                    <Button
                      disabled={isLoading}
                      onClick={() => {
                        setResume(defaultResume);
                        setJd(defaultJd);
                        setError(null);
                      }}
                      type="button"
                      variant="outline"
                    >
                      重置示例
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>

          <SectionDivider />

          <section className="space-y-6">
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>{error.title}</AlertTitle>
                <AlertDescription>
                  {error.code ? <p>错误代码：{error.code}</p> : null}
                  {error.details.length > 0 ? (
                    <ul>
                      {error.details.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>请检查输入内容或稍后重试。</p>
                  )}
                </AlertDescription>
              </Alert>
            ) : null}

            {result ? (
              <>
                <SummaryPanel
                  confidence={result.data.confidence}
                  disclaimer={result.data.disclaimer}
                  overallScore={result.data.overallScore}
                  summary={result.data.summary}
                  usage={result.usage}
                />
                <ResumeAnalysis data={result.data} />
              </>
            ) : (
              <EmptyState isLoading={isLoading} />
            )}
          </section>
        </section>
      </div>
    </main>
  );
}

function SectionDivider() {
  return (
    <div className="relative py-2">
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[linear-gradient(90deg,transparent,rgba(21,94,117,0.18),rgba(21,94,117,0.55),rgba(180,83,9,0.45),transparent)]" />
      <div className="relative mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card shadow-sm">
        <div className="h-2 w-2 rounded-full bg-primary" />
      </div>
    </div>
  );
}

function PageHeader() {
  return (
    <header className="flex min-h-20 items-start justify-between gap-6 rounded-[28px] border border-border bg-background px-6 py-5 shadow-[0_16px_50px_-36px_rgba(15,23,42,0.4)] md:min-h-24 md:px-8">
      <div className="max-w-2xl space-y-2">
        <Badge className="bg-accent text-accent-foreground">
          Resume Match Analyzer
        </Badge>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            简历匹配度分析
          </h1>
          <p className="text-sm leading-6 text-muted-foreground md:text-base">
            快速评估简历与岗位描述的匹配程度，输出结构化分数、关键差距与可执行建议。
          </p>
        </div>
      </div>

      <div className="flex items-start justify-end">
        <ModeToggle />
      </div>
    </header>
  );
}

function FieldBlock({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const length = value.trim().length;
  const invalid = length < minInputLength;

  return (
    <label className="block space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Badge variant={invalid ? "outline" : "secondary"}>
          {length} / {minInputLength}+
        </Badge>
      </div>

      <Textarea
        className={cn(
          "min-h-80 resize-y bg-background/80",
          invalid && "border-destructive/55",
        )}
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={`粘贴${label}`}
        value={value}
      />
    </label>
  );
}

function LengthBadge({
  label,
  current,
}: {
  label: string;
  current: number;
}) {
  const ok = current >= minInputLength;

  return (
        <Badge
      className={cn(
        ok
          ? "bg-accent text-accent-foreground"
          : "border-destructive/45 text-destructive",
      )}
      variant={ok ? "secondary" : "outline"}
    >
      {label} {current >= minInputLength ? "已满足" : `还差 ${minInputLength - current} 字`}
    </Badge>
  );
}

function EmptyState({ isLoading }: { isLoading: boolean }) {
  return (
    <Card className="border-dashed bg-card/90">
      <CardHeader className="pb-4">
        <CardTitle className="text-base">
          {isLoading ? "正在生成分析结果" : "等待分析结果"}
        </CardTitle>
        <CardDescription>
          {isLoading
            ? "系统正在生成结构化匹配分析，请稍等。"
            : "提交后将在这里展示综合评分与摘要。"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="h-20 rounded-2xl border border-dashed border-border bg-background" />
          <div className="h-20 rounded-2xl border border-dashed border-border bg-background" />
          <div className="h-20 rounded-2xl border border-dashed border-border bg-background" />
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryPanel({
  overallScore,
  confidence,
  summary,
  disclaimer,
  usage,
}: {
  overallScore: number;
  confidence: number;
  summary: string;
  disclaimer: string;
  usage?: MatchResponse["usage"];
}) {
  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="space-y-2">
          <CardTitle className="text-base">结果总览</CardTitle>
          <CardDescription>
            从匹配分、信息完整度和模型摘要三个角度快速判断是否值得投递。
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-5 xl:grid-cols-[1.35fr_0.9fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-border bg-background p-5">
            <p className="text-sm font-medium text-foreground">摘要信息</p>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              {summary}
            </p>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              {disclaimer}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <MetricCard
              emphasize
              label="综合匹配分"
              tone={scoreTone(overallScore)}
              value={`${overallScore}`}
            />
            <MetricCard
              label="信息完整度"
              tone="neutral"
              value={formatPercent(confidence)}
            />
            <MetricCard
              label="总 Token"
              note="仅用于观察本次生成量，不作为匹配结果参考。"
              tone="neutral"
              value={usage?.totalTokens ? String(usage.totalTokens) : "未返回"}
            />
          </div>
        </div>

        <div
          className={cn(
            "flex h-full flex-col justify-between rounded-[28px] border p-6 shadow-sm",
            recommendationPanelClass(overallScore),
          )}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium">投递意见</p>
              <Badge className={recommendationBadgeClass(overallScore)}>
                匹配分 {overallScore}
              </Badge>
            </div>

            <div className="space-y-3">
              <p className={cn("text-2xl font-semibold tracking-tight", scoreTextClass(overallScore))}>
                {recommendationText(overallScore)}
              </p>
              <p className="text-sm leading-7 text-muted-foreground">
                {recommendationDetail(overallScore)}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-current/10 bg-background/70 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
              建议动作
            </p>
            <p className="mt-2 text-sm leading-6 text-foreground">
              {recommendationAction(overallScore)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MetricCard({
  label,
  value,
  tone,
  note,
  emphasize = false,
}: {
  label: string;
  value: string;
  tone: "good" | "warn" | "risk" | "neutral";
  note?: string;
  emphasize?: boolean;
}) {
  const toneClass = {
    good: "text-emerald-600 dark:text-emerald-400",
    warn: "text-amber-600 dark:text-amber-400",
    risk: "text-rose-600 dark:text-rose-400",
    neutral: "text-foreground",
  }[tone];

  return (
    <div className="rounded-2xl border border-border bg-background p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-2 font-semibold", emphasize ? "text-4xl" : "text-2xl", toneClass)}>
        {value}
      </p>
      {note ? (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  );
}

function ResumeAnalysis({ data }: { data: MatchAnalysis }) {
  const grouped = {
    core: data.scoreBreakdown.filter((item) => item.weight >= 0.2),
    important: data.scoreBreakdown.filter(
      (item) => item.weight >= 0.1 && item.weight < 0.2,
    ),
    supporting: data.scoreBreakdown.filter((item) => item.weight < 0.1),
  };

  return (
    <section className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <ScoreGroup
            description="对录用判断影响最大的硬性条件。"
            items={grouped.core}
            title="核心指标"
          />
          <ScoreGroup
            description="会显著影响岗位适配度，但通常不是唯一决定项。"
            items={grouped.important}
            title="重要指标"
          />
          <ScoreGroup
            description="支持性信息，用于补全整体判断。"
            items={grouped.supporting}
            title="参考项"
          />
        </div>

        <div className="space-y-6">
          <InsightList
            items={data.matchedStrengths}
            title="匹配亮点"
            tone="good"
          />
          <InsightList items={data.gaps} title="主要差距" tone="risk" />
          <InsightList items={data.actionPlan} title="行动建议" tone="warn" />
          <InsightList items={data.risks} title="评估风险" tone="neutral" />
        </div>
      </div>
    </section>
  );
}

function ScoreGroup({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: ScoreItem[];
}) {
  if (items.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.map((item) => (
          <ScoreCard item={item} key={item.name} />
        ))}
      </CardContent>
    </Card>
  );
}

function ScoreCard({ item }: { item: ScoreItem }) {
  const importance = getImportance(item.weight);

  return (
    <article className="rounded-2xl border border-border bg-background p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold">{item.name}</h3>
            <Badge className={importance.className} variant="secondary">
              {importance.label}
            </Badge>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">{item.reason}</p>
        </div>

        <div className="min-w-32 rounded-xl bg-card px-4 py-3 text-right">
          <p className="text-sm text-muted-foreground">维度得分</p>
          <p className={cn("text-2xl font-semibold", scoreTextClass(item.score))}>
            {item.score}
          </p>
          <p className="text-xs text-muted-foreground">
            权重 {formatPercent(item.weight)}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>匹配进度</span>
          <span>{item.score}%</span>
        </div>
        <Progress
          className={progressTrackClass(item.score)}
          value={item.score}
        />
      </div>

      {item.evidence.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {item.evidence.map((evidence) => (
            <Badge className="max-w-full whitespace-normal py-1 text-left leading-5" key={evidence} variant="outline">
              {evidence}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">未返回明确证据片段。</p>
      )}
    </article>
  );
}

function InsightList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "good" | "warn" | "risk" | "neutral";
}) {
  const toneClass = {
    good: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    warn: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    risk: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    neutral: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
  }[tone];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              className="rounded-xl border border-border bg-background px-4 py-3 text-sm leading-6"
              key={item}
            >
              <span className={cn("mr-2 inline-flex h-2.5 w-2.5 rounded-full", toneClass)} />
              {item}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function getImportance(weight: number) {
  if (weight >= 0.2) {
    return {
      label: "核心指标",
      className: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
    };
  }

  if (weight >= 0.1) {
    return {
      label: "重要指标",
      className: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    };
  }

  return {
    label: "参考项",
    className: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
  };
}

function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function recommendationText(score: number) {
  if (score >= 80) return "建议优先投递";
  if (score >= 60) return "可尝试投递，建议先优化";
  return "不建议直接投递";
}

function recommendationBadgeClass(score: number) {
  if (score >= 80) return "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
  if (score >= 60) return "bg-amber-500/12 text-amber-700 dark:text-amber-300";
  return "bg-rose-500/12 text-rose-700 dark:text-rose-300";
}

function recommendationPanelClass(score: number) {
  if (score >= 80) {
    return "border-emerald-500/20 bg-linear-to-br from-emerald-500/10 via-background to-background";
  }

  if (score >= 60) {
    return "border-amber-500/20 bg-linear-to-br from-amber-500/10 via-background to-background";
  }

  return "border-rose-500/20 bg-linear-to-br from-rose-500/10 via-background to-background";
}

function recommendationDetail(score: number) {
  if (score >= 80) {
    return "当前履历与岗位核心要求吻合度高，可以作为优先投递目标推进。";
  }

  if (score >= 60) {
    return "具备一定匹配基础，但建议先补强关键经历与成果表达，再提高投递成功率。";
  }

  return "当前关键信号不足，直接投递的性价比较低，建议先调整岗位方向或补足核心能力证据。";
}

function recommendationAction(score: number) {
  if (score >= 80) {
    return "优先完善项目亮点和量化成果，直接进入投递或内推流程。";
  }

  if (score >= 60) {
    return "先根据下方“主要差距”和“行动建议”优化简历，再决定是否投递。";
  }

  return "先重写简历重点或更换更匹配的岗位 JD，再继续评估。";
}

function scoreTone(score: number): "good" | "warn" | "risk" {
  if (score >= 80) return "good";
  if (score >= 60) return "warn";
  return "risk";
}

function scoreTextClass(score: number) {
  if (score >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 60) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function progressTrackClass(score: number) {
  if (score >= 80) return "[&_div]:bg-emerald-500";
  if (score >= 60) return "[&_div]:bg-amber-500";
  return "[&_div]:bg-rose-500";
}

function toRequestError(payload: ApiErrorPayload): RequestErrorState {
  return {
    title: payload.message ?? "请求失败，请稍后重试",
    code: payload.error?.code,
    details: normalizeErrorDetails(payload.error?.details),
  };
}

function normalizeRequestError(error: unknown): RequestErrorState {
  if (isRequestErrorState(error)) {
    return error;
  }

  if (error instanceof Error) {
    return {
      title: error.message || "分析失败，请稍后重试",
      details: [],
    };
  }

  return {
    title: "分析失败，请稍后重试",
    details: [],
  };
}

function isRequestErrorState(error: unknown): error is RequestErrorState {
  return (
    typeof error === "object" &&
    error !== null &&
    "title" in error &&
    typeof error.title === "string" &&
    "details" in error &&
    Array.isArray(error.details)
  );
}

function normalizeErrorDetails(details: unknown): string[] {
  if (Array.isArray(details)) {
    return details.flatMap((item) => {
      if (typeof item === "string") return [item];
      if (item && typeof item === "object") return [JSON.stringify(item)];
      return [];
    });
  }

  if (details && typeof details === "object") {
    return [JSON.stringify(details)];
  }

  if (typeof details === "string") {
    return [details];
  }

  return [];
}
