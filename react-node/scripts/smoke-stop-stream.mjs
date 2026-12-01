/**
 * 冒烟：POST /api/chat → stop_stream → 期望 incomplete + 200
 * 用法：先启动后端，再 node scripts/smoke-stop-stream.mjs
 */
const BASE = process.env.API_BASE || 'http://127.0.0.1:3001/api';

const sessionId = `smoke_sess_${Date.now()}`;
const messageId = `smoke_msg_${Date.now()}`;

async function main() {
  const controller = new AbortController();
  const chatRes = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: '演示表格',
      sessionId,
      messageId,
      demo: true,
    }),
    signal: controller.signal,
  });

  if (!chatRes.ok || !chatRes.body) {
    throw new Error(`chat failed: ${chatRes.status}`);
  }

  // 稍等几帧再 stop
  await new Promise((r) => setTimeout(r, 400));
  const stopRes = await fetch(`${BASE}/chat/stop_stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, messageId }),
  });
  const stopJson = await stopRes.json();
  console.log('stop_stream:', stopRes.status, stopJson);

  const reader = chatRes.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let sawIncomplete = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    if (buf.includes('"type":"incomplete"')) sawIncomplete = true;
  }

  console.log('chat status:', chatRes.status);
  console.log('saw incomplete:', sawIncomplete);
  if (chatRes.status !== 200 || !sawIncomplete || !stopJson.found) {
    process.exitCode = 1;
    console.error('SMOKE FAILED');
  } else {
    console.log('SMOKE OK');
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
