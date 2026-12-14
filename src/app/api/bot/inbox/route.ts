import { NextResponse } from 'next/server';

const EXCLUDED_USERS = new Set(['kiaelmarques', 'yorchcroquer', 'manuelpimentel', 'johnnyrc']);
const PHONE_RE = /(?:\+?58[\s-]*)?0?4(?:12|14|16|22|24|26)[\s-]*\d{3}[\s-]*\d{4}/g;
const RIF_RE = /\b[VJEGP]-?\d{6,9}(?:-?\d)?\b/i;
const STUCK_PHRASES = [
  'dame un momento para confirmar',
  'sigo pendiente',
  'déjame confirmarlo',
  'déjame revisarlo',
  'a qué carro te refieres',
];

async function getPageToken(): Promise<{ pageId: string; pageToken: string }> {
  const pageId = process.env.META_PAGE_ID || '';
  const userToken = process.env.META_ACCESS_TOKEN || '';
  if (!pageId || !userToken) throw new Error('Faltan META_PAGE_ID o META_ACCESS_TOKEN en .env.local');
  const res = await fetch(
    `https://graph.facebook.com/v21.0/${pageId}?fields=access_token&access_token=${encodeURIComponent(userToken)}`,
    { cache: 'no-store' },
  );
  const data = await res.json();
  if (!res.ok || !data.access_token) throw new Error(data?.error?.message || 'No se pudo obtener Page Access Token');
  return { pageId, pageToken: data.access_token };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const after = searchParams.get('after') || '';
    const { pageId, pageToken } = await getPageToken();
    const url =
      `https://graph.facebook.com/v21.0/${pageId}/conversations?platform=instagram` +
      `&fields=id,updated_time,participants,messages.limit(6){created_time,from,message,attachments}` +
      `&limit=35${after ? `&after=${encodeURIComponent(after)}` : ''}&access_token=${encodeURIComponent(pageToken)}`;
    const res = await fetch(url, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: data?.error?.message || 'Error consultando Meta Graph API' }, { status: res.status });
    }

    const items = [];
    for (const conv of data.data || []) {
      const participants = (conv.participants?.data || []) as { id: string; username?: string }[];
      const client = participants.find((p) => !EXCLUDED_USERS.has((p.username || '').toLowerCase()));
      if (!client) continue;
      const msgs = [...(conv.messages?.data || [])].reverse();
      if (!msgs.length) continue;

      const last = msgs[msgs.length - 1];
      const lastFrom = (last.from?.username || '').toLowerCase();
      const lastText = (last.message || '').trim();
      const clientTexts = msgs
        .filter((m: { from?: { username?: string } }) => (m.from?.username || '').toLowerCase() !== 'kiaelmarques')
        .map((m: { message?: string }) => m.message || '');
      const botTexts = msgs
        .filter((m: { from?: { username?: string } }) => (m.from?.username || '').toLowerCase() === 'kiaelmarques')
        .map((m: { message?: string }) => m.message || '');

      const allClient = clientTexts.join(' ');
      const allBot = botTexts.join(' ');
      const phones = [...new Set(allClient.match(PHONE_RE) || [])];
      const hasSim = allBot.includes('drive.google.com') || allBot.includes('Simulación para');
      const hasRif =
        RIF_RE.test(allClient) ||
        allBot.toLowerCase().includes('documento recibido') ||
        msgs.some(
          (m: { from?: { username?: string }; attachments?: { data?: unknown[] } }) =>
            (m.from?.username || '').toLowerCase() !== 'kiaelmarques' &&
            Boolean(m.attachments?.data?.length) &&
            allBot.toLowerCase().includes('rif'),
        );

      let status: 'ok' | 'unanswered' | 'stuck' = 'ok';
      if (lastFrom !== 'kiaelmarques' && lastText) {
        status = 'unanswered';
      } else if (lastFrom === 'kiaelmarques' && STUCK_PHRASES.some((p) => lastText.toLowerCase().includes(p))) {
        status = 'stuck';
      }

      items.push({
        id: conv.id,
        recipientId: client.id,
        username: client.username || client.id,
        updatedTime: conv.updated_time,
        lastFrom,
        lastText,
        status,
        hasSim,
        hasRif,
        phones,
        recentMessages: msgs.slice(-4).map((m: { created_time?: string; from?: { username?: string }; message?: string }) => ({
          at: m.created_time,
          from: m.from?.username || 'cliente',
          text: m.message || '[adjunto]',
        })),
      });
    }

    return NextResponse.json({
      conversations: items,
      nextCursor: data?.paging?.next ? data?.paging?.cursors?.after || null : null,
      hasMore: Boolean(data?.paging?.next),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { recipientId, text } = await req.json();
    if (!recipientId || !text || typeof text !== 'string' || !text.trim()) {
      return NextResponse.json({ error: 'Faltan recipientId o text' }, { status: 400 });
    }
    const { pageId, pageToken } = await getPageToken();
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${pageId}/messages?access_token=${encodeURIComponent(pageToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text: text.trim() },
        }),
      },
    );
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: data?.error?.message || 'No se pudo enviar el DM' }, { status: res.status });
    }
    return NextResponse.json({ ok: true, result: data });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
