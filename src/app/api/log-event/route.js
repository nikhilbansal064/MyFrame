import { supabase as supabaseServer } from '@/lib/supabaseClient';
import { logger } from '@/lib/logger';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 60;
const ipHits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter(ts => now - ts < RATE_WINDOW_MS);
  hits.push(now);
  ipHits.set(ip, hits);
  if (ipHits.size > 1000) {
    for (const [key, timestamps] of ipHits) {
      if (timestamps.every(ts => now - ts >= RATE_WINDOW_MS)) ipHits.delete(key);
    }
  }
  return hits.length > RATE_LIMIT;
}

export async function POST(request) {
  logger.info('API_LogEvent', 'Received log request');

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (isRateLimited(ip)) {
    return Response.json({ error: 'Too many requests' }, { status: 429 });
  }

  if (!supabaseServer) {
    const errMsg = 'Supabase environment config is missing on the server.';
    logger.error('API_LogEvent', errMsg);
    return new Response(JSON.stringify({ error: errMsg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const body = await request.json();
    const { campaignId, eventType } = body;

    if (!UUID_RE.test(String(campaignId || '')) || !['view', 'download'].includes(eventType)) {
      return new Response(JSON.stringify({ error: 'Invalid campaignId or eventType parameters' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Extract headers telemetry
    const userAgent = request.headers.get('user-agent') || 'Unknown';
    const acceptLanguage = request.headers.get('accept-language') || '';
    
    // Parse primary locale (e.g. "en-US,en;q=0.9" -> "en-US")
    const locale = acceptLanguage ? acceptLanguage.split(',')[0].trim() : null;
    const region = locale?.includes('-') ? locale.split('-')[1] : null;

    logger.debug('API_LogEvent', 'Logging participant telemetry:', {
      campaignId,
      eventType,
      locale,
      region,
      userAgent: userAgent.substring(0, 50) + '...'
    });

    // Resolve the frame from the campaign rather than trusting a client-supplied ID.
    const { data: campaign, error: lookupError } = await supabaseServer.from('campaigns')
      .select('frame_id').eq('id', campaignId).eq('is_active', true)
      .lte('start_date', new Date().toISOString()).gte('end_date', new Date().toISOString())
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!campaign) return Response.json({ error: 'Campaign unavailable' }, { status: 404 });

    // Anonymous callers can insert but cannot select participant records under RLS.
    const { error } = await supabaseServer.from('participants').insert({
      campaign_id: campaignId, frame_id: campaign.frame_id,
      event_type: eventType, user_agent: userAgent, locale, region,
    });

    if (error) throw error;

    logger.info('API_LogEvent', 'Event successfully logged to database', eventType);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err) {
    logger.error('API_LogEvent', 'Failed logging event telemetry', err);
    return new Response(JSON.stringify({ error: 'Internal Server Error logs failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
