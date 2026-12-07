import { readdir } from "node:fs/promises";
import { join } from "node:path";

const baseA = process.env.API_URL_A;
const baseB = process.env.API_URL_B;
if (!baseA || !baseB) {
  console.error("Defina API_URL_A e API_URL_B com os endereços informados por npm run up.");
  process.exit(2);
}

async function login(base) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "cliente@balcao.dev", password: "Cliente@123" }),
  });
  if (!response.ok) throw new Error(`Login em ${base} respondeu ${response.status}`);
  return (await response.json()).token;
}

async function createTicket(base, token, title) {
  const response = await fetch(`${base}/api/tickets`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ title, description: "Paguei duas vezes a mesma fatura." }),
  });
  if (!response.ok) throw new Error(`Abertura de chamado em ${base} respondeu ${response.status}: ${await response.text()}`);
  return response.json();
}

async function waitForTriage(base, token, id) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch(`${base}/api/tickets/${id}`, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(`Consulta do chamado respondeu ${response.status}`);
    const ticket = await response.json();
    if (ticket.triageStatus === "done") return ticket;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Triagem do chamado ${id} não terminou em 15 segundos`);
}

const tokenA = await login(baseA);
const tokenB = await login(baseB);
const ticketA = await createTicket(baseA, tokenA, "Fatura em dobro, urgente");
const triagedA = await waitForTriage(baseA, tokenA, ticketA.id);
if (triagedA.category !== "billing" || triagedA.priority !== "urgent") {
  throw new Error(`Triagem de A inesperada: ${triagedA.category}/${triagedA.priority}`);
}

const upload = new FormData();
upload.append("file", new Blob(["anexo de verificação\n"], { type: "text/plain" }), "verificacao.txt");
const uploaded = await fetch(`${baseA}/api/tickets/${ticketA.id}/attachments`, {
  method: "POST", headers: { authorization: `Bearer ${tokenA}` }, body: upload,
});
if (!uploaded.ok) throw new Error(`Upload na cópia A respondeu ${uploaded.status}: ${await uploaded.text()}`);
const uploadedAttachment = await uploaded.json();
const uploadDir = process.env.UPLOAD_DIR_A;
if (uploadDir && !(await readdir(uploadDir)).includes(uploadedAttachment.storedName)) {
  throw new Error(`O anexo ${uploadedAttachment.storedName} não apareceu em ${uploadDir}`);
}

const ticketB = await createTicket(baseB, tokenB, `Chamado da cópia B ${Date.now()}`);
const triagedB = await waitForTriage(baseB, tokenB, ticketB.id);
const listBResponse = await fetch(`${baseB}/api/tickets`, { headers: { authorization: `Bearer ${tokenB}` } });
if (!listBResponse.ok) throw new Error(`Lista da cópia B respondeu ${listBResponse.status}`);
const listB = await listBResponse.json();
if (listB.items.some((ticket) => ticket.id === ticketA.id)) throw new Error("Chamado da cópia A apareceu na lista da cópia B");

if (uploadDir) {
  const otherUploads = process.env.UPLOAD_DIR_B;
  if (!otherUploads) throw new Error("Defina UPLOAD_DIR_B para verificar isolamento dos anexos");
  const filesA = await readdir(uploadDir);
  const filesB = await readdir(otherUploads);
  if (filesB.includes(uploadedAttachment.storedName)) throw new Error("Anexo da cópia A apareceu na pasta da cópia B");
}

console.log(`Login A/B: ok\nTriagem A: ${triagedA.category} / prioridade ${triagedA.priority}\nUpload A: HTTP ${uploaded.status}\nTriagem B: ${triagedB.category} / prioridade ${triagedB.priority}\nChamado de A visível em B: não`);
