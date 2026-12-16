# Fact Checker AI

Fact Checker AI is an interactive, terminal-inspired fact-checking app built with Next.js. Enter a claim or provide an article URL, and the app searches the web, compares the available evidence, and produces a credibility verdict with supporting sources and analysis signals.

The interface presents results as a `CREDIBLE`, `SUSPICIOUS`, or `LIKELY FAKE` assessment, along with confidence, source links, red flags, positive indicators, and six credibility signal scores.

## Features

- Analyze a text claim or a submitted URL
- Stream audit progress through the browser
- Search the web for relevant, recent supporting or conflicting evidence
- Generate a structured AI verdict
- Display a confidence score and evidence-based summary
- View source support, credibility signals, red flags, and positive indicators
- Responsive neon-noir terminal interface with animated scanning effects
- Built-in safeguards that downgrade unsupported credible claims and require stronger support for death claims

## Verdicts

| Verdict | Meaning |
| --- | --- |
| `CREDIBLE` | Direct evidence supports the claim |
| `SUSPICIOUS` | Evidence is missing, mixed, or insufficient |
| `LIKELY FAKE` | Available evidence contradicts or fails to support the claim |

Verdicts are based on the evidence available during one run and should not replace professional fact-checking or primary sources.

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- Radix UI and shadcn/ui components
- Framer Motion
- Prisma with SQLite
- Z AI web development SDK for web search, page reading, and verdict generation

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) 1.x or [Node.js](https://nodejs.org/) 20+
- The Z AI SDK must be configured for the environment where the app runs

### Installation

```bash
git clone https://github.com/harsh200623/Fact-Checker-AI.git
cd Fact-Checker-AI
bun install
```

With npm:

```bash
npm install
```

### Environment

For the bundled Prisma configuration, create a `.env.local` file if you plan to use the database:

```env
DATABASE_URL="file:./dev.db"
```

The analysis endpoint uses `z-ai-web-dev-sdk` directly. Configure that SDK's credentials or runtime access according to your deployment environment. Do not commit API credentials or `.env` files.

Initialize the Prisma client:

```bash
bun run db:generate
bun run db:push
```

### Development

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Usage

1. Enter a claim in the claim field.
2. Optionally provide an article URL.
3. Start the audit.
4. Follow the streamed search and analysis status.
5. Review the verdict, confidence score, evidence sources, and credibility signals.

## API

### `POST /api/analyze`

Accepts a JSON body containing one or both of `text` and `url`.

```json
{
  "text": "The United States declared 2026 as the International Year of Facts.",
  "url": ""
}
```

The response is streamed as newline-delimited JSON (`application/x-ndjson`). It can contain status updates, fetched-source details, search results, and a final result event:

```json
{"type":"status","label":"Searching the web...","query":"example query"}
{"type":"search_results","query":"example query","results":[]}
{"type":"result","result":{"verdict":"SUSPICIOUS","confidence":50},"searchQueries":[]}
```

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start the Next.js development server on port 3000 |
| `bun run build` | Build the production application |
| `bun run start` | Run the built application |
| `bun run lint` | Run ESLint |
| `bun run db:generate` | Generate the Prisma client |
| `bun run db:push` | Push the Prisma schema to SQLite |
| `bun run db:migrate` | Create and apply a development migration |
| `bun run db:reset` | Reset the database |

The npm equivalents use `npm run <script>`.

## Project Structure

```text
src/
  app/
    api/analyze/route.ts  # Search and verdict streaming endpoint
    page.tsx              # Main fact-checking interface
  components/
    truth/                # Verdict and terminal UI components
    ui/                   # Reusable shadcn-style UI components
  lib/
    truth.ts              # Verdict types and client-side result helpers
    db.ts                 # Shared Prisma client
prisma/
  schema.prisma           # SQLite data schema
public/                   # Static assets
```

## Deployment

Build the application before starting it:

```bash
bun install
bun run db:generate
bun run build
bun run start
```

The production startup script expects Bun and the standalone Next.js server under `.next/standalone`.

## Limitations

- Results depend on live web-search coverage and third-party evidence quality.
- AI-generated assessments can contain errors or miss context.
- The app does not independently prove facts and does not establish article authenticity.
- Always inspect the linked primary sources before acting on or sharing a verdict.

## License

This project is licensed under the [MIT License](LICENSE).
