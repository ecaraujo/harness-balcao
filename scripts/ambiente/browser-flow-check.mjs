const debug = await (await fetch("http://localhost:9222/json/version")).json();
const browser = new WebSocket(debug.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { browser.addEventListener("open", resolve, { once: true }); browser.addEventListener("error", reject, { once: true }); });
let nextId = 0;
const pending = new Map();
browser.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  }
});
async function browserCommand(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve) => { pending.set(id, resolve); browser.send(JSON.stringify({ id, method, params })); });
}
async function page(base) {
  const { result: { targetId } } = await browserCommand("Target.createTarget", { url: `${base}/login` });
  let target;
  for (let attempt = 0; attempt < 40 && !target; attempt++) {
    const targets = await (await fetch("http://localhost:9222/json/list")).json();
    target = targets.find((item) => item.id === targetId);
    if (!target) await wait(50);
  }
  if (!target) throw new Error(`Chrome não publicou a aba ${targetId}`);
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let id = 0;
  const replies = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && replies.has(message.id)) { replies.get(message.id)(message); replies.delete(message.id); }
  });
  const command = (method, params = {}) => new Promise((resolve) => {
    const commandId = ++id;
    replies.set(commandId, resolve);
    socket.send(JSON.stringify({ id: commandId, method, params }));
  });
  const evaluate = async (expression) => {
    const response = await command("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (!response.result) throw new Error(`Resposta CDP inválida: ${JSON.stringify(response)}`);
    if (response.result.exceptionDetails) throw new Error(response.result.exceptionDetails.text);
    return response.result.result.value;
  };
  await command("Runtime.enable");
  await command("Page.enable");
  await command("Page.navigate", { url: `${base}/login` });
  return { evaluate, close: async () => { await browserCommand("Target.closeTarget", { targetId }); socket.close(); } };
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(tab, expression, description, timeout = 15000) {
  for (let elapsed = 0; elapsed < timeout; elapsed += 250) {
    if (await tab.evaluate(`Boolean(${expression})`)) return;
    await wait(250);
  }
  throw new Error(`Tempo esgotado aguardando ${description}`);
}
async function login(tab, email = "cliente@balcao.dev", password = "Cliente@123", successText = "Novo chamado") {
  await until(tab, "document.querySelectorAll('input').length >= 2", "formulário de login");
  await tab.evaluate(`(() => { const inputs=[...document.querySelectorAll('input')]; for (const [index,value] of ${JSON.stringify([email, password])}.entries()) { const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; setter.call(inputs[index],value); inputs[index].dispatchEvent(new Event('input',{bubbles:true})); } document.querySelector('button[type=submit]').click(); })()`);
  await until(tab, `document.body.innerText.includes(${JSON.stringify(successText)})`, "login no front");
}
async function openTicket(tab, title) {
  await tab.evaluate("[...document.querySelectorAll('a')].find((link)=>link.innerText==='Novo chamado').click()");
  await until(tab, "document.querySelector('textarea')", "formulário do chamado");
  await tab.evaluate(`(() => { const input=document.querySelector('input'); const text=document.querySelector('textarea'); const set=(element,proto,value,event)=>{Object.getOwnPropertyDescriptor(proto,'value').set.call(element,value);element.dispatchEvent(new Event(event,{bubbles:true}));}; set(input,HTMLInputElement.prototype,${JSON.stringify(title)},'input'); set(text,HTMLTextAreaElement.prototype,'Paguei duas vezes a mesma fatura.','input'); document.querySelector('button[type=submit]').click(); })()`);
  await until(tab, `document.body.innerText.includes(${JSON.stringify(title)}) && document.querySelector('input[type=file]')`, "detalhe do chamado");
}

const titleA = "Fatura em dobro, urgente";
const a = await page("http://localhost:5173");
await login(a);
await openTicket(a, titleA);
await until(a, "document.body.innerText.includes('Financeiro / prioridade Urgente')", "triagem Financeiro / prioridade Urgente");
await a.evaluate("(() => { const file=new File(['anexo de teste'], 'ui-verificacao.txt', {type:'text/plain'}); const transfer=new DataTransfer(); transfer.items.add(file); const input=document.querySelector('input[type=file]'); input.files=transfer.files; input.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('form:last-of-type button[type=submit]').click(); })()");
await until(a, "document.body.innerText.includes('ui-verificacao.txt')", "upload de arquivo .txt");
await a.evaluate(`(() => { const input=document.querySelector('textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,'Resposta de verificação da interface'); input.dispatchEvent(new Event('input',{bubbles:true})); [...document.querySelectorAll('button')].find((button)=>button.innerText==='Enviar resposta').click(); })()`);
await until(a, "document.body.innerText.includes('Resposta de verificação da interface')", "resposta na conversa");
await a.evaluate("(() => { window.__downloadedFile=''; HTMLAnchorElement.prototype.click=function(){ window.__downloadedFile=this.download; }; [...document.querySelectorAll('button')].find((button)=>button.innerText==='Baixar').click(); })()");
await until(a, "window.__downloadedFile==='ui-verificacao.txt'", "download do anexo pela interface");

const admin = await page("http://localhost:5173");
await login(admin, "admin@balcao.dev", "Admin@123", "Estatísticas");
await admin.evaluate("location.href='/stats'");
await until(admin, "document.body.innerText.includes('Por status') && document.body.innerText.includes('Por categoria') && document.body.innerText.includes('Por prioridade')", "estatísticas do admin");

const b = await page("http://localhost:5174");
await login(b);
if (await b.evaluate(`document.body.innerText.includes(${JSON.stringify(titleA)})`)) throw new Error("Chamado da cópia A visível na lista da cópia B");
await openTicket(b, "Chamado criado na cópia B");
await until(b, "document.body.innerText.includes(' / prioridade ')", "triagem do chamado da cópia B");
console.log("Front A/B: login do cliente e admin; lista, chamado novo, detalhe, triagem, resposta, upload e download; estatísticas; isolamento e triagem nas cópias A/B.");
await a.close();
await b.close();
await admin.close();
browser.close();
