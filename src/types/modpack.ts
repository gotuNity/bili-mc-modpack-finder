export interface ModpackAuthor {
  mid: number
  name: string
  face: string
}

export interface ModpackStats {
  view: number
  like: number
  favorite: number
  coin: number
  reply: number
}

export interface ModpackVideo {
  bvid: string
  aid: number
  title: string
  packName: string
  description: string
  cover: string
  duration: number
  durationText: string
  pubdate: number
  tname: string
  author: ModpackAuthor
  stats: ModpackStats
  mcVersions: string[]
  loaders: string[]
  gameplayTags: string[]
  downloadChannels: string[]
  biliTags: string[]
  isOriginal: boolean
  releaseScore: number
  releaseReasons: string[]
}

export interface ModpackDataset {
  schemaVersion: number
  updatedAt: string
  total: number
  meta?: {
    source?: string
    llmReviewEnabled?: boolean
    lastRunStats?: {
      searchHits: number
      inspected: number
      accepted: number
      grayZone: number
      rejected: number
    }
  }
  items: ModpackVideo[]
}

export type SortKey = 'latest' | 'plays' | 'favs' | 'score'
