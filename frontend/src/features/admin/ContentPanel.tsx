import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Panel, Empty, Tag } from '../../components/ui'
import { useConfirm } from '../../components/feedback/confirmContext'
import * as adminApi from './adminApi'
import type { AdminAdvertisement, AdminInformation, AdminNews, AdminOpportunity, AdminUniversity } from './adminApi'

type Common = {
  token: string
  show: (message: string) => void
  err: (error: unknown) => void
}

function NewsSection({ token, show, err }: Common) {
  const confirm = useConfirm()
  const [rows, setRows] = useState<AdminNews[]>([])
  const [form, setForm] = useState({ title: '', category: '', content: '' })

  const load = async () => {
    try {
      const page = await adminApi.getNews(token, { limit: 100 })
      setRows(page.items)
    } catch (error) {
      err(error)
    }
  }

  useEffect(() => {
    load()
  }, [token])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await adminApi.createNews(token, {
        title: form.title,
        category: form.category || null,
        content: form.content || null,
      })
      show('News created.')
      setForm({ title: '', category: '', content: '' })
      await load()
    } catch (error) {
      err(error)
    }
  }

  const toggle = async (item: AdminNews) => {
    try {
      await adminApi.updateNews(token, item.id, { is_published: !item.is_published })
      show(item.is_published ? 'News unpublished.' : 'News published.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  const remove = async (item: AdminNews) => {
    const accepted = await confirm({
      title: 'Delete this news item?',
      message: `"${item.title}" will be removed from the home page.`,
      confirmLabel: 'Delete news',
      tone: 'danger',
    })
    if (!accepted) return
    try {
      await adminApi.deleteNews(token, item.id)
      show('News deleted.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  return (
    <Panel id="admin-news" title="News" subtitle={`${rows.length} item${rows.length === 1 ? '' : 's'}`}>
      <form className="form-grid" onSubmit={create}>
        <div className="field">
          <label htmlFor="admin-news-title">Title</label>
          <input
            id="admin-news-title"
            value={form.title}
            onChange={event => setForm({ ...form, title: event.target.value })}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="admin-news-category">Category</label>
          <input
            id="admin-news-category"
            value={form.category}
            onChange={event => setForm({ ...form, category: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="admin-news-content">Content</label>
          <textarea
            id="admin-news-content"
            value={form.content}
            onChange={event => setForm({ ...form, content: event.target.value })}
          />
        </div>
        <div className="form-actions">
          <button className="primary-button" type="submit">
            Add news
          </button>
        </div>
      </form>
      {rows.length === 0 && <Empty>No news yet.</Empty>}
      {rows.map(item => (
        <div key={item.id} className="list-row">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <div>
              <strong>{item.title}</strong>
              <p className="muted">{item.category || 'Uncategorised'}</p>
            </div>
            <div className="row">
              <Tag>{item.is_published ? 'Published' : 'Draft'}</Tag>
              <button className="ghost-button" onClick={() => toggle(item)}>
                {item.is_published ? 'Unpublish' : 'Publish'}
              </button>
              <button className="ghost-button" onClick={() => remove(item)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ))}
    </Panel>
  )
}

function AdvertisementsSection({ token, show, err, universities }: Common & { universities: AdminUniversity[] }) {
  const confirm = useConfirm()
  const [rows, setRows] = useState<AdminAdvertisement[]>([])
  const [form, setForm] = useState({ university_id: '', title: '', target_url: '' })

  const load = async () => {
    try {
      const page = await adminApi.getAdvertisements(token, { limit: 100 })
      setRows(page.items)
    } catch (error) {
      err(error)
    }
  }

  useEffect(() => {
    load()
  }, [token])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.university_id) {
      err(new Error('Choose a university first.'))
      return
    }
    try {
      await adminApi.createAdvertisement(token, {
        university_id: form.university_id,
        title: form.title,
        target_url: form.target_url || null,
      })
      show('Advertisement created.')
      setForm({ university_id: form.university_id, title: '', target_url: '' })
      await load()
    } catch (error) {
      err(error)
    }
  }

  const toggle = async (item: AdminAdvertisement) => {
    try {
      await adminApi.updateAdvertisement(token, item.id, { is_active: !item.is_active })
      show(item.is_active ? 'Advertisement paused.' : 'Advertisement activated.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  const reset = async (item: AdminAdvertisement) => {
    try {
      await adminApi.resetAdvertisementClicks(token, item.id)
      show('Click counter reset.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  const remove = async (item: AdminAdvertisement) => {
    const accepted = await confirm({
      title: 'Delete this advertisement?',
      message: `"${item.title}" and its click count will be removed.`,
      confirmLabel: 'Delete advertisement',
      tone: 'danger',
    })
    if (!accepted) return
    try {
      await adminApi.deleteAdvertisement(token, item.id)
      show('Advertisement deleted.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  return (
    <Panel id="admin-ads" title="University advertisements" subtitle={`${rows.length} item${rows.length === 1 ? '' : 's'}`}>
      <form className="form-grid" onSubmit={create}>
        <div className="field">
          <label htmlFor="admin-ad-university">University</label>
          <select
            id="admin-ad-university"
            value={form.university_id}
            onChange={event => setForm({ ...form, university_id: event.target.value })}
            required
          >
            <option value="">Select a university</option>
            {universities.map(university => (
              <option key={university.id} value={university.id}>
                {university.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="admin-ad-title">Title</label>
          <input
            id="admin-ad-title"
            value={form.title}
            onChange={event => setForm({ ...form, title: event.target.value })}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="admin-ad-url">Target URL</label>
          <input
            id="admin-ad-url"
            value={form.target_url}
            onChange={event => setForm({ ...form, target_url: event.target.value })}
          />
        </div>
        <div className="form-actions">
          <button className="primary-button" type="submit">
            Add advertisement
          </button>
        </div>
      </form>
      {rows.length === 0 && <Empty>No advertisements yet.</Empty>}
      {rows.map(item => (
        <div key={item.id} className="list-row">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <div>
              <strong>{item.title}</strong>
              <p className="muted">{item.clicks} click{item.clicks === 1 ? '' : 's'}</p>
            </div>
            <div className="row">
              <Tag>{item.is_active ? 'Active' : 'Paused'}</Tag>
              <button className="ghost-button" onClick={() => toggle(item)}>
                {item.is_active ? 'Pause' : 'Activate'}
              </button>
              <button className="ghost-button" onClick={() => reset(item)}>
                Reset clicks
              </button>
              <button className="ghost-button" onClick={() => remove(item)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ))}
    </Panel>
  )
}

function InformationSection({ token, show, err }: Common) {
  const confirm = useConfirm()
  const [rows, setRows] = useState<AdminInformation[]>([])
  const [form, setForm] = useState({ title: '', category: '', content: '' })

  const load = async () => {
    try {
      const page = await adminApi.getInformation(token, { limit: 100 })
      setRows(page.items)
    } catch (error) {
      err(error)
    }
  }

  useEffect(() => {
    load()
  }, [token])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await adminApi.createInformation(token, {
        title: form.title,
        category: form.category || null,
        content: form.content || null,
      })
      show('Information created.')
      setForm({ title: '', category: '', content: '' })
      await load()
    } catch (error) {
      err(error)
    }
  }

  const toggle = async (item: AdminInformation) => {
    try {
      await adminApi.updateInformation(token, item.id, { is_active: !item.is_active })
      show(item.is_active ? 'Information hidden.' : 'Information shown.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  const remove = async (item: AdminInformation) => {
    const accepted = await confirm({
      title: 'Delete this information item?',
      message: `"${item.title}" will be removed from the home page.`,
      confirmLabel: 'Delete item',
      tone: 'danger',
    })
    if (!accepted) return
    try {
      await adminApi.deleteInformation(token, item.id)
      show('Information deleted.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  return (
    <Panel id="admin-information" title="Important information" subtitle={`${rows.length} item${rows.length === 1 ? '' : 's'}`}>
      <form className="form-grid" onSubmit={create}>
        <div className="field">
          <label htmlFor="admin-info-title">Title</label>
          <input
            id="admin-info-title"
            value={form.title}
            onChange={event => setForm({ ...form, title: event.target.value })}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="admin-info-category">Category</label>
          <input
            id="admin-info-category"
            value={form.category}
            onChange={event => setForm({ ...form, category: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="admin-info-content">Content</label>
          <textarea
            id="admin-info-content"
            value={form.content}
            onChange={event => setForm({ ...form, content: event.target.value })}
          />
        </div>
        <div className="form-actions">
          <button className="primary-button" type="submit">
            Add information
          </button>
        </div>
      </form>
      {rows.length === 0 && <Empty>No information items yet.</Empty>}
      {rows.map(item => (
        <div key={item.id} className="list-row">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <div>
              <strong>{item.title}</strong>
              <p className="muted">{item.category || 'Uncategorised'}</p>
            </div>
            <div className="row">
              <Tag>{item.is_active ? 'Active' : 'Hidden'}</Tag>
              <button className="ghost-button" onClick={() => toggle(item)}>
                {item.is_active ? 'Hide' : 'Show'}
              </button>
              <button className="ghost-button" onClick={() => remove(item)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ))}
    </Panel>
  )
}

function OpportunitiesSection({ token, show, err, universities }: Common & { universities: AdminUniversity[] }) {
  const confirm = useConfirm()
  const [rows, setRows] = useState<AdminOpportunity[]>([])
  const [form, setForm] = useState({ university_id: '', title: '', target_url: '' })

  const load = async () => {
    try {
      const page = await adminApi.getOpportunities(token, { limit: 100 })
      setRows(page.items)
    } catch (error) {
      err(error)
    }
  }

  useEffect(() => {
    load()
  }, [token])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await adminApi.createOpportunity(token, {
        university_id: form.university_id || null,
        title: form.title,
        target_url: form.target_url || null,
      })
      show('Opportunity created.')
      setForm({ university_id: form.university_id, title: '', target_url: '' })
      await load()
    } catch (error) {
      err(error)
    }
  }

  const toggle = async (item: AdminOpportunity) => {
    try {
      await adminApi.updateOpportunity(token, item.id, { is_active: !item.is_active })
      show(item.is_active ? 'Opportunity paused.' : 'Opportunity activated.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  const remove = async (item: AdminOpportunity) => {
    const accepted = await confirm({
      title: 'Delete this opportunity?',
      message: `"${item.title}" and its click count will be removed.`,
      confirmLabel: 'Delete opportunity',
      tone: 'danger',
    })
    if (!accepted) return
    try {
      await adminApi.deleteOpportunity(token, item.id)
      show('Opportunity deleted.')
      await load()
    } catch (error) {
      err(error)
    }
  }

  return (
    <Panel id="admin-opportunities" title="Featured opportunities" subtitle={`${rows.length} item${rows.length === 1 ? '' : 's'}`}>
      <form className="form-grid" onSubmit={create}>
        <div className="field">
          <label htmlFor="admin-opportunity-university">University</label>
          <select
            id="admin-opportunity-university"
            value={form.university_id}
            onChange={event => setForm({ ...form, university_id: event.target.value })}
          >
            <option value="">No university</option>
            {universities.map(university => (
              <option key={university.id} value={university.id}>
                {university.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="admin-opportunity-title">Title</label>
          <input
            id="admin-opportunity-title"
            value={form.title}
            onChange={event => setForm({ ...form, title: event.target.value })}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="admin-opportunity-url">Target URL</label>
          <input
            id="admin-opportunity-url"
            value={form.target_url}
            onChange={event => setForm({ ...form, target_url: event.target.value })}
          />
        </div>
        <div className="form-actions">
          <button className="primary-button" type="submit">
            Add opportunity
          </button>
        </div>
      </form>
      {rows.length === 0 && <Empty>No featured opportunities yet.</Empty>}
      {rows.map(item => (
        <div key={item.id} className="list-row">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <div>
              <strong>{item.title}</strong>
              <p className="muted">{item.clicks} click{item.clicks === 1 ? '' : 's'}</p>
            </div>
            <div className="row">
              <Tag>{item.is_active ? 'Active' : 'Paused'}</Tag>
              <button className="ghost-button" onClick={() => toggle(item)}>
                {item.is_active ? 'Pause' : 'Activate'}
              </button>
              <button className="ghost-button" onClick={() => remove(item)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ))}
    </Panel>
  )
}

export function ContentPanel(props: Common) {
  const [universities, setUniversities] = useState<AdminUniversity[]>([])

  useEffect(() => {
    adminApi
      .getUniversities(props.token, { limit: 100 })
      .then(page => setUniversities(page.items))
      .catch(props.err)
  }, [props.token])

  return (
    <div className="stack">
      <NewsSection {...props} />
      <AdvertisementsSection {...props} universities={universities} />
      <InformationSection {...props} />
      <OpportunitiesSection {...props} universities={universities} />
    </div>
  )
}
