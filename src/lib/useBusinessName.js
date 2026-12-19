import { useEffect, useState } from 'react'
import { fetchBusinessName } from '../services/api'

/** Loads the cloud business name for branding and reports. */
export function useBusinessName() {
  const [name, setName] = useState('')
  useEffect(() => {
    let on = true
    fetchBusinessName()
      .then((n) => on && setName(n))
      .catch(() => on && setName('Tapulgo Quarry'))
    return () => { on = false }
  }, [])
  return name
}