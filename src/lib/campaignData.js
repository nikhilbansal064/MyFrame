import { supabase } from './supabaseClient';

export function withFrame(campaign) {
  return { ...campaign, frame_url: campaign.frames?.url ?? campaign.frame_url };
}

export async function createFrame(url, creatorId, isPublic) {
  const { data, error } = await supabase.from('frames')
    .insert({ url, creator_id: creatorId, is_public: isPublic }).select('id').single();
  if (error) throw error;
  return data.id;
}

export const eventKey = id => `mystory_campaign_events_${id}`;

export function localEvents(id) {
  return JSON.parse(localStorage.getItem(eventKey(id)) || '[]');
}

export async function recordEvent(campaignId, eventType, local) {
  if (local) {
    const events = localEvents(campaignId);
    events.push({
      event_type: eventType, created_at: new Date().toISOString(),
      locale: navigator.language, user_agent: navigator.userAgent,
    });
    localStorage.setItem(eventKey(campaignId), JSON.stringify(events));
    return;
  }
  const response = await fetch('/api/log-event', {
    method: 'POST', keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ campaignId, eventType }),
  });
  if (!response.ok) throw new Error(`Event logging failed (${response.status})`);
}

export function totals(events, baseline) {
  let views = baseline?.views ?? 0;
  let downloads = baseline?.downloads ?? 0;
  for (const event of events) {
    if (event.event_type === 'view') views++;
    if (event.event_type === 'download') downloads++;
  }
  return { views, downloads };
}

// Read all pages, including campaigns with more than PostgREST's default row limit.
export async function fetchEvents(ids, detail = false) {
  const rows = [];
  if (!ids.length) return rows;
  const fields = detail ? 'event_type,created_at,user_agent,locale' : 'campaign_id,event_type';
  let total = Infinity;
  while (rows.length < total) {
    const { data, error, count } = await supabase.from('participants')
      .select(fields, rows.length ? {} : { count: 'exact' })
      .in('campaign_id', ids).order('id').range(rows.length, rows.length + 999);
    if (error) throw error;
    rows.push(...data);
    total = count ?? total;
    if (!data.length) break;
  }
  return rows;
}
