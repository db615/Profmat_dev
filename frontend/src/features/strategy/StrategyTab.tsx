import { useEffect } from 'react'
import { Sparkles } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Panel, Empty, Tag } from '../../components/ui'
import { labelFor } from '../../app/constants'
import { useNoticeStore, useToken } from '../../app/store'
import { fmtDate } from '../../lib/format'
import { useApplicationsStore } from '../applications/store'
import { useOutreachStore } from '../outreach/store'
import { useStrategyStore } from './store'

export function StrategyTab() {
  const token = useToken()
  const show = useNoticeStore(state => state.show)
  const err = useNoticeStore(state => state.fail)
  const { strategies, loading, load, generate, act } = useStrategyStore(useShallow(state => ({
    strategies: state.strategies,
    loading: state.loading,
    load: state.load,
    generate: state.generate,
    act: state.act,
  })))
  const { applications, loadApplications } = useApplicationsStore(useShallow(state => ({
    applications: state.applications,
    loadApplications: state.loadApplications,
  })))
  const { threads, loadThreads } = useOutreachStore(useShallow(state => ({
    threads: state.threads,
    loadThreads: state.loadThreads,
  })))

  useEffect(() => {
    void load(token).catch(err)
    void loadApplications(token).catch(err)
    void loadThreads(token).catch(err)
  }, [token, load, loadApplications, loadThreads, err])

  const generateStrategy = async () => {
    try {
      const result = await generate(token)
      show(`Generated ${result.length} strategies`)
    } catch (e) {
      err(e)
    }
  }

  const actOnRecommendation = async (recommendationId: string, status: string) => {
    try {
      await act(token, recommendationId, status)
      show(`Recommendation ${status.toLowerCase()}`)
    } catch (e) {
      err(e)
    }
  }

  const targetName = (strategy: any) => {
    if (strategy.application_id) {
      const app = applications.find((item: any) => item.id === strategy.application_id)
      return app ? `Application (${labelFor(app.stage)})` : 'Application'
    }
    if (strategy.outreach_id) {
      const thread = threads.find((item: any) => item.id === strategy.outreach_id)
      return thread ? `Outreach — ${thread.purpose}` : 'Outreach'
    }
    return 'Target'
  }

  return (
    <div className="stack">
      <PageHeader
        index="07 / Pipeline"
        title="Strategy"
        description="A written plan for each target, generated locally from your profile, applications, and outreach. Read it as a memo, then accept only what holds."
        actions={
          <button className="primary-button" onClick={generateStrategy} disabled={loading}>
            <Sparkles size={16} aria-hidden="true" /> {loading ? 'Writing…' : 'Generate strategy'}
          </button>
        }
      />

      {strategies.length === 0 && (
        <Panel title="No plan on file" subtitle="Add a target first">
          <Empty>
            Create an application or outreach thread, then generate a plan. The engine drafts a
            tailored timeline and three concrete recommendations per target.
          </Empty>
        </Panel>
      )}

      {strategies.map((strategy: any) => (
        <article key={strategy.id} className="strategy-section">
          <header>
            <div>
              <p className="folio">{labelFor(strategy.target_type)} / {strategy.model_version}</p>
              <h2>{targetName(strategy)}</h2>
            </div>
            <Tag>{fmtDate(strategy.generated_at)}</Tag>
          </header>

          <blockquote className="pullquote">{strategy.strategy}</blockquote>

          <div className="detail-section">
            <h3>Recommended timeline</h3>
            <p className="muted">{strategy.recommended_timeline}</p>
          </div>

          <div className="stack">
            <h4>Recommendations</h4>
            {(strategy.recommendations || []).map((item: any, index: number) => (
              <div key={item.id} className="recommendation">
                <div>
                  <h3>
                    {String(index + 1).padStart(2, '0')} · {labelFor(item.recommendation_type)}
                  </h3>
                  <p>{item.rationale}</p>
                  <div className="row" style={{ marginTop: 8 }}>
                    <Tag>{item.priority}</Tag>
                    <Tag tone={item.status === 'ACCEPTED' ? 'success' : 'neutral'}>{labelFor(item.status)}</Tag>
                  </div>
                </div>
                <div className="row">
                  {item.status !== 'ACCEPTED' && (
                    <button className="secondary-button button-small" onClick={() => actOnRecommendation(item.id, 'ACCEPTED')}>
                      Accept
                    </button>
                  )}
                  {item.status !== 'DISMISSED' && (
                    <button className="ghost-button button-small" onClick={() => actOnRecommendation(item.id, 'DISMISSED')}>
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  )
}
