import { Link } from '@tanstack/react-router'
import { match, P } from 'ts-pattern'
import { useJobs } from '../hooks/useJobs'
import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'
import type { Job } from '../types'
import { z } from 'zod'

// A failed AI call stores the service's reply as is: `{"error":{"code":503,"message":"This model is currently…"}}`.
const serviceError = z.object({ error: z.object({ message: z.string() }) })

function readableError(error: string): string {
  try {
    const parsed = serviceError.safeParse(JSON.parse(error))
    return parsed.success ? parsed.data.error.message : error
  } catch {
    return error
  }
}

const STATUS_LABEL_KEY: Record<Job['status'], 'jobStatusQueued' | 'jobStatusRunning' | 'jobStatusDone' | 'jobStatusFailed'> = {
  queued: 'jobStatusQueued',
  running: 'jobStatusRunning',
  done: 'jobStatusDone',
  failed: 'jobStatusFailed',
}

const STATUS_CLASS: Record<Job['status'], string> = {
  queued: 'bg-tint/10 text-ink/50',
  running: 'bg-wine/10 text-wine',
  done: 'bg-herb/10 text-herb',
  failed: 'bg-red-500/10 text-red-400',
}

export default function JobsPage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { jobs, loading } = useJobs()

  return (
    <div className="max-w-2xl mx-auto min-w-0">
      {loading ? (
        <p className="text-ink/30 text-sm">{tx.loading}</p>
      ) : jobs.length === 0 ? (
        <p className="text-ink/30 text-sm">{tx.noJobsYet}</p>
      ) : (
        <div className="space-y-3">
          {jobs.map(job => (
            <div key={job.id} className="card p-4 min-w-0">
              <div className="flex items-center justify-between gap-3 mb-1">
                <p dir="auto" className="min-w-0 text-sm text-ink/80 wrap-anywhere">{job.label ?? job.type}</p>
                <span className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_CLASS[job.status]}`}>
                  {tx[STATUS_LABEL_KEY[job.status]]}
                </span>
              </div>
              <p className="text-[11px] text-ink/30 mb-2">
                {new Date(job.createdAt).toLocaleString(lang === 'he' ? 'he-IL' : 'en-US')}
              </p>
              {job.status === 'done' && match(job.resultRecipeIds)
                .with([], () => null)
                .with([P.string], ([id]) => (
                  <Link to="/recipes/$id/edit" params={{ id }} className="text-xs text-wine hover:text-wine/80 transition-colors">
                    {tx.viewResult}
                  </Link>
                ))
                .otherwise(ids => (
                  <Link to="/my-recipes" className="text-xs text-wine hover:text-wine/80 transition-colors">
                    {tx.jobDoneBatch(ids.length)}
                  </Link>
                ))}
              {job.status === 'failed' && job.error && (
                <p dir="auto" className="text-xs text-red-400/80 wrap-anywhere">{readableError(job.error)}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
