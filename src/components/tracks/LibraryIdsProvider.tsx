import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDownloadedIds } from '../../services/db/downloads'
import { getFavoriteIds } from '../../services/db/favorites'
import { DownloadedIdsContext, FavoriteIdsContext } from './favoritesContext'

/**
 * One live query each for favourite and downloaded track ids, for the whole
 * app. Every track list, row menu and work-level heart/download button reads
 * these through context. Before, each list and each work button ran its own
 * pair of queries, so a single heart tap on a work page re-ran four.
 */
export default function LibraryIdsProvider({ children }: { children: ReactNode }) {
  const favoriteIds = useLiveQuery(getFavoriteIds, [])
  const downloadedIds = useLiveQuery(getDownloadedIds, [])
  return (
    <FavoriteIdsContext.Provider value={favoriteIds}>
      <DownloadedIdsContext.Provider value={downloadedIds}>{children}</DownloadedIdsContext.Provider>
    </FavoriteIdsContext.Provider>
  )
}
