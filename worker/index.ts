/**
 * Cloudflare Worker entrypoint (Static Assets + POST /api/contact)
 */

interface Fetcher {
	fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface Env {
	ASSETS: Fetcher;
	RESEND_API_KEY?: string;
	CONTACT_TO?: string;
	CONTACT_FROM?: string;
}

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
	});

const clip = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeHtml = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
	);

async function handleContact(request: Request, env: Env): Promise<Response> {
	if (request.method !== 'POST') {
		return json({ error: 'method_not_allowed' }, 405);
	}

	let data: Record<string, unknown>;
	try {
		data = await request.json();
	} catch {
		return json({ error: 'invalid_json' }, 400);
	}

	const name = clip(data.name, 100);
	const email = clip(data.email, 200);
	const subject = clip(data.subject, 200);
	const message = clip(data.message, 4000);

	if (!name || !message || !EMAIL_RE.test(email)) {
		return json({ error: 'validation' }, 422);
	}

	// 環境変数が未設定の場合（開発時や設定前）は構造化ログを出力して成功を返す
	if (!env.RESEND_API_KEY || !env.CONTACT_TO || !env.CONTACT_FROM) {
		console.log(
			JSON.stringify({
				event: 'contact_dry_run',
				name,
				email,
				subject,
				messageLength: message.length,
			}),
		);
		return json({ ok: true, notice: 'dry_run' });
	}

	const text = [
		`お名前: ${name}`,
		`メールアドレス: ${email}`,
		`表題: ${subject || '-'}`,
		'',
		message,
	].join('\n');

	const html = `<p>ポートフォリオサイトからお問い合わせがありました。</p>
<table cellpadding="6">
<tr><th align="left">お名前</th><td>${escapeHtml(name)}</td></tr>
<tr><th align="left">メールアドレス</th><td>${escapeHtml(email)}</td></tr>
<tr><th align="left">表題</th><td>${escapeHtml(subject) || '-'}</td></tr>
</table>
<p style="white-space:pre-wrap">${escapeHtml(message)}</p>`;

	const mail = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${env.RESEND_API_KEY}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			from: env.CONTACT_FROM,
			to: [env.CONTACT_TO],
			reply_to: email,
			subject: `【お問い合わせ】${subject || 'ご連絡'}（${name} 様）`,
			text,
			html,
		}),
	});

	if (!mail.ok) {
		const detail = await mail.text().catch(() => '');
		console.error(JSON.stringify({ event: 'contact_send_failed', status: mail.status, detail }));
		return json({ error: 'send_failed' }, 502);
	}

	return json({ ok: true });
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === '/api/contact') {
			return handleContact(request, env);
		}
		return env.ASSETS.fetch(request);
	},
};
