# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # Start development server
pnpm build        # Build for production
pnpm start        # Start production server
pnpm lint         # Run ESLint
```

## Architecture

Next.js 16 App Router application for AI-powered resume/JD matching analysis.

**Tech Stack**: Next.js 16, React 19, TypeScript, Tailwind CSS 4, Vercel AI SDK, DeepSeek (LLM)

**Key Directories**:
- `app/` - App Router pages and API routes
- `app/api/chat/route.ts` - Streaming chat endpoint using DeepSeek
- `app/api/match/route.ts` - Resume/JD matching analysis with structured output

**AI Integration**: Uses `@ai-sdk/deepseek` and the `ai` package. Requires `DEEPSEEK_API_KEY` environment variable.

**Path Alias**: `@/*` maps to root directory.

## Next.js 16 Notes

This version has breaking changes. Consult `node_modules/next/dist/docs/` for current APIs before writing code. Heed deprecation notices.