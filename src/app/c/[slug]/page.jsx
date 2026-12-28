import { cache } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { withFrame } from '@/lib/campaignData';
import CampaignParticipantClient from '@/components/CampaignParticipantClient';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

// Metadata and page rendering share one lookup per request.
const loadCampaign = cache(async slug => {
  if (!supabase) return null;
  const { data, error } = await supabase
    .rpc('get_campaign_by_slug', { p_slug: slug })
    .maybeSingle();
  if (error) logger.error('CampaignPageServer', 'Campaign lookup failed', error);
  return data ? withFrame(data) : null;
});

// Dynamic Server-Side SEO & Social Card Preview Tags Generation
export async function generateMetadata({ params }) {
  const { slug } = await params; // Await params promise for Next.js 15+ compatibility
  
  try {
    const campaign = await loadCampaign(slug);
    if (!campaign) {
      return {
        title: 'Campaign Not Found | My Story',
        description: 'This campaign overlay page does not exist or has been disabled by the organiser.'
      };
    }

    const titleStr = `${campaign.title} | My Story Frame Campaign`;
    const descStr = campaign.description || 'Join this campaign by adding your photo to their official custom branded frame! Ready in seconds, no login required.';

    return {
      title: titleStr,
      description: descStr,
      ...(campaign.is_public === false ? { robots: { index: false, follow: false } } : {}),
      openGraph: {
        title: titleStr,
        description: descStr,
        images: [{ url: campaign.frame_url }],
        type: 'website',
        url: `${process.env.NEXT_PUBLIC_SITE_URL || ''}/c/${slug}`
      },
      twitter: {
        card: 'summary_large_image',
        title: titleStr,
        description: descStr,
        images: [campaign.frame_url]
      }
    };
  } catch (err) {
    logger.error('MetadataGenerator', 'Error generating metadata tags', err);
    return { title: 'Campaign Overlay | My Story' };
  }
}

// Server Component: Fetches campaign object and mounts the client component
export default async function CampaignPage({ params }) {
  const { slug } = await params; // Await params promise for Next.js 15+ compatibility
  
  const campaign = await loadCampaign(slug);
  return <CampaignParticipantClient key={slug} slug={slug} campaign={campaign} />;
}
