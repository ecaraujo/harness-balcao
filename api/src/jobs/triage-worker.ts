import { config } from '../config/env'
import { createAiClient } from '../integrations/ai-client'
import { ticketRepository } from '../repositories/ticket-repository'
import { TriageService } from '../services/triage-service'

const triage = new TriageService(ticketRepository, createAiClient({ mode: config.AI_MODE, apiKey: config.OPENAI_API_KEY }))

async function loop() {
  try {
    await triage.runOnce()
  } catch (err) {
    console.log('erro no worker', err)
  }
  setTimeout(() => { void loop() }, config.TRIAGE_INTERVAL_MS)
}

console.log(`worker de triagem rodando a cada ${config.TRIAGE_INTERVAL_MS}ms`)
void loop()
