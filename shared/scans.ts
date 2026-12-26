import type { Roll } from './harvest'

export interface ScanSummary {
  id: string
  created: string
  original: Roll
  confirmed: Roll | null
  review: boolean
  problem: string
}

export interface SavedScan extends ScanSummary {
  model: string
  image: string
  raw: string
  scores: {name: string, choice: string, confidence: number}[]
}

export type ScanUpdate =
  | { dice: number[] }
  | { roll: Roll, diagnostics: { model: string, raw: string, scanId?: string } }
