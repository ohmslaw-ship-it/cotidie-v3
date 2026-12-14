import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChartColumnIncreasing,
  FileText,
  Quote,
  RefreshCw,
} from 'lucide-react'
import { Button, Card, Heading, IconButton } from '../../components/ui'
import { activity, dayNumber, prompts } from './model'

export function Prompt({ now, write }: { now: Date; write: (text: string) => void }) {
  const [offset, setOffset] = useState(0)
  const prompt = prompts[(dayNumber(now) + offset) % prompts.length]!
  return (
    <Card className="prompt flex flex-col">
      <Heading icon={Quote} title="Today’s Prompt">
        <IconButton
          label="Refresh prompt"
          icon={RefreshCw}
          onClick={() => setOffset((n) => n + 1)}
        />
      </Heading>
      <p aria-live="polite">{prompt}</p>
      <Button onClick={() => write(prompt)}>
        Write in Journal <ArrowRight />
      </Button>
    </Card>
  )
}

export function Week({ counts, days }: ReturnType<typeof activity>) {
  const max = Math.max(1, ...days.map((d) => d.total))
  return (
    <Card className="week flex flex-col">
      <Heading icon={ChartColumnIncreasing} title="Your Week" />
      <p>
        <FileText /> Notes Created <strong>{counts.Notes}</strong>
      </p>
      <p>
        <BookOpen /> Journal Entries <strong>{counts.Journal}</strong>
      </p>
      <ol className="chart flex justify-between">
        {days.map(({ label, total }) => (
          <li
            key={label}
            title={label + ': ' + total}
            className="flex flex-col items-center justify-end"
          >
            <span className="bar" style={{ height: (total / max) * 74 + '%' }} />
            {label}
            <span className="sr-only"> {total} created</span>
          </li>
        ))}
      </ol>
    </Card>
  )
}
