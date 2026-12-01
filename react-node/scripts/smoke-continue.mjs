const BASE = process.env.API_BASE || 'http://127.0.0.1:3001/api';
const sessionId = `cont_${Date.now()}`;
const messageId = `msg_${Date.now()}`;

const chatRes = await fetch(`${BASE}/chat`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: '演示表格',
    sessionId,
    messageId,
    demo: true,
  }),
});
await new Promise((r) => setTimeout(r, 300));
await fetch(`${BASE}/chat/stop_stream`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ sessionId, messageId }),
});
const reader = chatRes.body.getReader();
while (true) {
  const { done } = await reader.read();
  if (done) break;
}

const contRes = await fetch(`${BASE}/chat/continue`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId,
    messageId,
    fallback_to_resume: true,
    message: '演示表格',
  }),
});
const text = await contRes.text();
console.log('continue status', contRes.status, contRes.headers.get('content-type'));
console.log('body sample', text.slice(0, 200));
if (contRes.status !== 200 || !text.includes('"type"')) {
  console.error('CONTINUE SMOKE FAILED');
  process.exit(1);
}
console.log('CONTINUE SMOKE OK');
