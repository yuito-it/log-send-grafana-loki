export default {
  // HTTP リクエストで手動実行
  async fetch(request, env, ctx) {
    return handleWorker(env);
  },

  // Scheduled Trigger用（Cron）
  async scheduled(event, env, ctx) {
    return handleWorker(env);
  },
};

// 共通処理関数
async function handleWorker(env) {
  // ----------------------------
  // Settings
  // ----------------------------
  const CF_TOKEN = `${env.CF_TOKEN}`; // API Token (Audit Logs 読み取り権限が必要)
  const ACCOUNT_ID = `${env.ACCOUNT_ID}`; // Cloudflare アカウントID
  const LOKI_URL = `https://${env.LOKI_HOST}/loki/api/v1/push`;
  const LOKI_USER = `${env.LOKI_USER}`; // Loki 認証ユーザ名
  const LOKI_PASS = `${env.LOKI_PASS}`; // Loki 認証パスワード

  const since = new Date(Date.now() - 10 * 60 * 1000); // 5分前

  const auditRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/audit_logs?per_page=10&since=${since.toISOString()}`,
    {
      headers: {
        Authorization: `Bearer ${CF_TOKEN}`,
      },
    }
  );

  const auditData = await auditRes.json();
  const logs = [...(auditData.result || [])];

  if (logs.length === 0)
    return new Response("No audit logs found", { status: 200 });

  const streams = [{ stream: { job: "cloudflare-audit-log" }, values: [] }];

  logs.forEach((entry) => {
    const ts = entry.when
      ? (BigInt(new Date(entry.when).getTime()) * 1_000_000n).toString()
      : (BigInt(Date.now()) * 1_000_000n).toString();
    streams[0].values.push([ts, JSON.stringify(entry)]);
  });

  const lokiPayload = { streams };

  const Authorization =
    LOKI_USER != undefined &&
    LOKI_PASS != undefined &&
    LOKI_USER != "undefined" &&
    LOKI_PASS != "undefined"
      ? `Basic ${btoa(`${LOKI_USER}:${LOKI_PASS}`)}`
      : undefined;
  console.log(`Loki Authorization: ${Authorization ? "Yes" : "No"}`);
  console.log(`Auth Header: ${Authorization}`);

  const lokiRes = await fetch(LOKI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(Authorization ? { Authorization: Authorization } : {}),
    },
    body: JSON.stringify(lokiPayload),
  });
  console.log(`LokiSend: ${JSON.stringify(lokiPayload)}`);

  const text = await lokiRes.text();
  console.log(`Loki Response: ${lokiRes.status} - ${text}`);
  return new Response(`Loki Response: ${lokiRes.status} - ${text}`);
}
