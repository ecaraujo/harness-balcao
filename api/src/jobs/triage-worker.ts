import { config } from '../config/env'
import { requireCopyConfig } from '../config/required'
import { createAiClient } from '../integrations/ai-client'
import { ticketRepository } from '../repositories/ticket-repository'
import { TriageService } from '../services/triage-service'

const runtimeConfig = requireCopyConfig(config)
const triage = new TriageService(ticketRepository, createAiClient({ mode: runtimeConfig.AI_MODE, apiKey: runtimeConfig.OPENAI_API_KEY }))

async function loop() {
  try {
    await triage.runOnce()
  } catch (err) {
    console.log('erro no worker', err)
  }
  setTimeout(() => { void loop() }, config.TRIAGE_INTERVAL_MS)
}

console.log(`worker de triagem rodando a cada ${runtimeConfig.TRIAGE_INTERVAL_MS}ms`)
void loop()
