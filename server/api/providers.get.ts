export default defineEventHandler(() => ({
  OpenAI: Boolean(process.env.OPENAI_API_KEY),
  history: Boolean(process.env.HARVEST_HISTORY_DIR),
}))
