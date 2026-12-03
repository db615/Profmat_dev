import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { PageHeader, Empty, Tag } from '../../components/ui'
import { useNoticeStore } from '../../app/store'
import { revealDetail } from '../../lib/format'
import { useCatalogStore } from '../catalog/store'

export function CountriesTab() {
  const err = useNoticeStore(state => state.fail)
  const { countries, visas, loadCountries, loadVisas } = useCatalogStore(useShallow(state => ({
    countries: state.countries,
    visas: state.visas,
    loadCountries: state.loadCountries,
    loadVisas: state.loadVisas,
  })))
  const [selected, setSelected] = useState('')
  const activeCode = selected || countries[0]?.country_code || ''
  const country = countries.find((item: any) => item.country_code === activeCode)
  const visaList = visas[activeCode] || []

  useEffect(() => {
    void loadCountries().catch(err)
  }, [loadCountries, err])

  useEffect(() => {
    if (activeCode) void loadVisas(activeCode).catch(err)
  }, [activeCode, loadVisas, err])

  const selectCountry = async (code: string) => {
    setSelected(code)
    revealDetail()
    try {
      await loadVisas(code)
    } catch (e) {
      err(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader
        index="09 / Record"
        title="Countries"
        description="Destinations, living costs, and entry requirements, read side by side with the universities you are considering."
        actions={<Tag>{countries.length} destinations</Tag>}
      />

      <div className="catalogue">
        <div className="catalogue-list">
          <div className="list-head">
            <span>Country</span>
            <span>{countries.length} listed</span>
          </div>
          <div className="record-list">
            {countries.length === 0 && <Empty>No countries listed yet.</Empty>}
            {countries.map((item: any) => (
              <button
                key={item.country_code}
                className={`record ${activeCode === item.country_code ? 'is-selected' : ''}`}
                aria-pressed={activeCode === item.country_code}
                onClick={() => void selectCountry(item.country_code)}
              >
                <span className="record-main">
                  <span className="record-title">{item.name}</span>
                  <span className="record-meta">{item.country_code}</span>
                </span>
                <span className="record-aside">
                  <Tag>{item.country_code}</Tag>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="catalogue-detail">
          {!country && (
            <div className="detail-placeholder">
              <p className="folio">Country detail</p>
              <h2>Select a destination</h2>
              <p>Choose a country to read its study notes, living costs, and visa requirements.</p>
            </div>
          )}
          {country && (
            <section className="panel">
              <div className="panel-header">
                <div className="detail-title">
                  <div>
                    <p className="folio">{country.country_code} / Destination record</p>
                    <h2>{country.name}</h2>
                    <p>{country.living_cost ? `Living cost: ${country.living_cost}` : 'Living cost not listed'}</p>
                  </div>
                </div>
              </div>
              <div className="panel-body">
                <p className="muted">{country.study_information}</p>

                <div className="detail-section">
                  <h3>Visa routes</h3>
                  {visaList.length === 0 && <p className="muted">No visa details listed for this country.</p>}
                  {visaList.map((item: any) => (
                    <div key={item.id} className="list-row">
                      <div>
                        <strong>{item.visa_type}</strong>
                        <p>{item.requirements}</p>
                      </div>
                      <Tag>{item.processing_time}</Tag>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
