import { NextRequest, NextResponse } from 'next/server';
import { getGasApiUrl } from '@/lib/gas-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Relay Webhook Telegram -> Google Apps Script (GAS).
 * Diperlukan karena server Telegram menolak respons HTTP 302 redirect bawaan GAS (/exec).
 * Endpoint ini mengembalikan HTTP 200 OK langsung ke Telegram tanpa redirect,
 * sambil meneruskan verifikasi secret token ke Script Properties di GAS.
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'SIGAP TAMU Telegram Webhook Relay',
  });
}

export async function POST(req: NextRequest) {
  const webhookSecret = req.headers.get('x-telegram-bot-api-secret-token')?.trim() || '';
  if (!webhookSecret) {
    return NextResponse.json(
      { ok: false, error: 'Missing Telegram webhook secret header.' },
      { status: 403 }
    );
  }

  let update: Record<string, unknown>;
  try {
    update = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  if (!update || typeof update.update_id !== 'number') {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const gasRes = await fetch(getGasApiUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'telegramWebhook',
        payload: {
          webhook_secret: webhookSecret,
          update,
        },
      }),
      redirect: 'follow',
      cache: 'no-store',
      signal: controller.signal,
    });

    const text = await gasRes.text();
    try {
      const parsed = JSON.parse(text) as { status?: string; message?: string };
      if (
        parsed.status === 'error' &&
        typeof parsed.message === 'string' &&
        parsed.message.toLowerCase().includes('tidak valid')
      ) {
        return NextResponse.json({ ok: false }, { status: 403 });
      }
    } catch {
      // Abaikan error parse agar Telegram tidak melakukan retry loop
    }

    return NextResponse.json({ ok: true });
  } catch {
    // Kembalikan 200 OK agar Telegram tidak membanjiri antrean retry saat GAS lambat sesaat
    return NextResponse.json({ ok: true, deferred: true });
  } finally {
    clearTimeout(timer);
  }
}
