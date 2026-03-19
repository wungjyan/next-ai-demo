'use client';

import { FormEvent, useMemo, useState } from 'react';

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
  data: MatchAnalysis;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
};

const defaultResume = `王小明\n5年前端工程师，熟悉 React、TypeScript、Next.js。\n负责过电商平台重构，将首屏加载时间从 4.2s 降到 1.9s。\n主导过 A/B 测试平台开发，支撑日均 200 万 PV。\n与产品、设计、测试协作推进迭代，带过 2 名初级工程师。`;

const defaultJd = `高级前端工程师\n岗位职责：负责公司增长业务前端架构设计与核心功能开发，优化性能和稳定性。\n任职要求：\n1. 3 年以上前端开发经验，精通 React、TypeScript；\n2. 有 Next.js 或 SSR 项目经验；\n3. 具备复杂交互和性能优化经验；\n4. 有跨团队协作能力，能够推动项目落地；\n5. 加分项：有数据看板或实验平台经验。`;

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function scoreColor(score: number): string {
  if (score >= 75) return 'text-green-600 dark:text-green-400';
  if (score >= 50) return 'text-yellow-600 dark:text-yellow-400';
  return 'text-red-600 dark:text-red-400';
}

function scoreBarColor(score: number): string {
  if (score >= 75) return 'bg-green-500';
  if (score >= 50) return 'bg-yellow-500';
  return 'bg-red-500';
}

export default function Page() {
  const [resume, setResume] = useState(defaultResume);
  const [jd, setJd] = useState(defaultJd);
  const [result, setResult] = useState<MatchResponse | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const readyToSubmit = useMemo(() => {
    return resume.trim().length >= 50 && jd.trim().length >= 50;
  }, [resume, jd]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ resume, jd }),
      });

      const payload = await response.json();

      if (!response.ok) {
        const message =
          typeof payload?.message === 'string'
            ? payload.message
            : typeof payload?.error === 'string'
              ? payload.error
              : '请求失败，请稍后重试';
        throw new Error(message);
      }

      setResult(payload as MatchResponse);
    } catch (submitError) {
      const message =
        submitError instanceof Error
          ? submitError.message
          : '分析失败，请稍后重试';
      setError(message);
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <section className="space-y-2">
        <h1 className="text-2xl font-semibold">简历与 JD 匹配分析</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          输入简历与岗位描述，AI 会给出匹配分、依据、差距和优化建议。
        </p>
      </section>

      <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">简历内容</span>
          <textarea
            className="min-h-72 rounded border border-zinc-300 bg-white p-3 text-sm outline-none ring-zinc-400 transition focus:ring-2 dark:border-zinc-700 dark:bg-zinc-900"
            value={resume}
            onChange={event => setResume(event.currentTarget.value)}
            placeholder="粘贴你的简历文本（至少 50 字）"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">招聘 JD</span>
          <textarea
            className="min-h-72 rounded border border-zinc-300 bg-white p-3 text-sm outline-none ring-zinc-400 transition focus:ring-2 dark:border-zinc-700 dark:bg-zinc-900"
            value={jd}
            onChange={event => setJd(event.currentTarget.value)}
            placeholder="粘贴岗位描述（至少 50 字）"
          />
        </label>

        <div className="md:col-span-2 flex items-center gap-3">
          <button
            className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            disabled={isLoading || readyToSubmit === false}
            type="submit"
          >
            {isLoading ? '分析中...' : '开始分析'}
          </button>
          <span className="text-xs text-zinc-500">
            输入不足 50 字将无法提交。
          </span>
        </div>
      </form>

      {error ? (
        <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {result ? (
        <section className="space-y-4 rounded border border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <p className="text-xs text-zinc-500">综合匹配分</p>
              <p className={`text-3xl font-semibold ${scoreColor(result.data.overallScore)}`}>
                {result.data.overallScore}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">信息完整度</p>
              <p className="text-lg font-medium">{formatPercent(result.data.confidence)}</p>
            </div>
            {result.usage?.totalTokens ? (
              <div>
                <p className="text-xs text-zinc-500">Token</p>
                <p className="text-lg font-medium">{result.usage.totalTokens}</p>
              </div>
            ) : null}
          </div>

          <p className="text-sm text-zinc-700 dark:text-zinc-300">{result.data.summary}</p>

          <div className="space-y-2">
            <h2 className="text-sm font-semibold">维度评分</h2>
            {result.data.scoreBreakdown.map(item => (
              <article
                key={item.name}
                className="rounded border border-zinc-200 p-3 text-sm dark:border-zinc-800"
              >
                <div className="flex items-center justify-between">
                  <p className="font-medium">{item.name}</p>
                  <p className={`text-sm font-medium ${scoreColor(item.score)}`}>
                    {item.score} / 100 · 权重 {formatPercent(item.weight)}
                  </p>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                  <div
                    className={`h-full rounded-full ${scoreBarColor(item.score)}`}
                    style={{ width: `${item.score}%` }}
                  />
                </div>
                <p className="mt-1 text-zinc-600 dark:text-zinc-400">{item.reason}</p>
                {item.evidence.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-zinc-600 dark:text-zinc-400">
                    {item.evidence.map(point => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <ListCard title="匹配亮点" items={result.data.matchedStrengths} />
            <ListCard title="主要差距" items={result.data.gaps} />
            <ListCard title="行动建议" items={result.data.actionPlan} />
          </div>

          <ListCard title="评估风险" items={result.data.risks} />
          <p className="text-xs text-zinc-500">{result.data.disclaimer}</p>
        </section>
      ) : null}
    </main>
  );
}

function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <article className="rounded border border-zinc-200 p-3 dark:border-zinc-800">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
        {items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  );
}
