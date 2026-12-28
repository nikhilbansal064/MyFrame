'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useRouter } from 'next/navigation';
import { eventKey, fetchEvents, localEvents, totals, withFrame } from '@/lib/campaignData';
import { logger } from '@/lib/logger';
import DashboardHeader from '@/components/DashboardHeader';
import CampaignCreator from '@/components/CampaignCreator';
import CampaignEditor from '@/components/CampaignEditor';
import { 
  Plus, 
  Copy, 
  ExternalLink, 
  BarChart3, 
  Trash2, 
  Eye, 
  Download, 
  Lock, 
  Unlock, 
  Sparkles,
  ToggleLeft,
  ToggleRight,
  TrendingUp,
  Terminal,
  Edit,
  Check
} from 'lucide-react';
import GoogleIcon from '@/components/GoogleIcon';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { PageContainer } from '@/components/ui/PageContainer';

export default function Dashboard() {
  const { user, supabase, loading: authLoading, devBypassEnabled, signInWithGoogle, signInWithDevMode } = useAuth();
  const router = useRouter();
  
  const [campaigns, setCampaigns] = useState([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [copiedSlug, setCopiedSlug] = useState(null);
  const [stats, setStats] = useState({
    activeCount: 0,
    totalViews: 0,
    totalDownloads: 0,
    overallConversion: 0
  });

  // Redirect if logged out
  useEffect(() => {
    if (!authLoading && !user) {
      logger.info('Dashboard', 'No session found. Redirecting user to page home.');
    }
  }, [user, authLoading]);

  const fetchCampaigns = async () => {
    if (!user) return;
    setLoadingCampaigns(true);
    try {
      let list;
      if (!supabase) {
        const stored = JSON.parse(localStorage.getItem('mystory_campaigns') || '[]');
        list = stored.filter(c => c.creator_id === user.id)
          .map(c => ({ ...c, stats: totals(localEvents(c.id), c.stats) }));
      } else {
        const { data, error } = await supabase.from('campaigns').select('*,frames(url)')
          .eq('creator_id', user.id).order('created_at', { ascending: false });
        if (error) throw error;
        const events = await fetchEvents(data.map(c => c.id));
        const grouped = new Map(data.map(c => [c.id, []]));
        for (const event of events) grouped.get(event.campaign_id)?.push(event);
        list = data.map(c => ({ ...withFrame(c), stats: totals(grouped.get(c.id)) }));
      }
      const now = new Date();
      const views = list.reduce((sum, c) => sum + c.stats.views, 0);
      const downloads = list.reduce((sum, c) => sum + c.stats.downloads, 0);
      setCampaigns(list);
      setStats({
        activeCount: list.filter(c => c.is_active && now >= new Date(c.start_date) && now <= new Date(c.end_date)).length,
        totalViews: views,
        totalDownloads: downloads,
        overallConversion: views ? Math.round(downloads / views * 100) : 0,
      });
    } catch (error) {
      logger.error('Dashboard', 'Could not load campaign metrics', error);
    } finally {
      setLoadingCampaigns(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    fetchCampaigns();
    const refresh = event => {
      if (event.key?.startsWith('mystory_campaign_events_') || event.key === 'mystory_campaigns') fetchCampaigns();
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [user]);

  // Toggle active/inactive campaign
  const handleToggleActive = async (campaign) => {
    try {
      if (supabase) {
        const { error } = await supabase.from('campaigns')
          .update({ is_active: !campaign.is_active }).eq('id', campaign.id);
        if (error) throw error;
      } else {
        const stored = JSON.parse(localStorage.getItem('mystory_campaigns') || '[]');
        const updated = stored.map(c => c.id === campaign.id ? { ...c, is_active: !c.is_active } : c);
        localStorage.setItem('mystory_campaigns', JSON.stringify(updated));
      }
      fetchCampaigns();
    } catch (error) {
      logger.error('Dashboard', 'Campaign toggle failed', error);
      alert('Failed to update campaign state.');
    }
  };

  // Delete Campaign (Optimistic Update)
  const handleDeleteCampaign = async (campaignId) => {
    if (!confirm('Are you absolutely sure you want to delete this campaign? This will permanently delete all associated analytics and frame storage assets. This action is irreversible.')) {
      return;
    }

    // 1. Capture previous state for rollback
    const previousCampaigns = [...campaigns];
    const previousStats = { ...stats };

    // 2. Identify the target campaign
    const targetCampaign = campaigns.find(c => c.id === campaignId);
    if (!targetCampaign) return;

    // 3. Optimistically compute new campaigns list
    const updatedCampaigns = campaigns.filter(c => c.id !== campaignId);

    // 4. Optimistically recalculate activeCount based on dates
    const now = new Date();
    const activeList = updatedCampaigns.filter(c => {
      const start = new Date(c.start_date);
      const end = new Date(c.end_date);
      return c.is_active && now >= start && now <= end;
    });

    // 5. Update local states immediately
    setCampaigns(updatedCampaigns);
    setStats(prev => {
      const viewsToSubtract = targetCampaign.stats?.views || 0;
      const downloadsToSubtract = targetCampaign.stats?.downloads || 0;
      const newViews = Math.max(0, prev.totalViews - viewsToSubtract);
      const newDownloads = Math.max(0, prev.totalDownloads - downloadsToSubtract);
      return {
        activeCount: activeList.length,
        totalViews: newViews,
        totalDownloads: newDownloads,
        overallConversion: newViews > 0 ? Math.round((newDownloads / newViews) * 100) : 0
      };
    });

    // 6. Execute actual deletion in the background
    try {
      if (supabase) {
        const { error } = await supabase.from('campaigns').delete().eq('id', campaignId);
        if (error) throw error;
      } else {
        const stored = JSON.parse(localStorage.getItem('mystory_campaigns') || '[]');
        localStorage.setItem('mystory_campaigns', JSON.stringify(stored.filter(c => c.id !== campaignId)));
        localStorage.removeItem(eventKey(campaignId));
      }
    } catch (error) {
      setCampaigns(previousCampaigns);
      setStats(previousStats);
      alert(`Failed to delete campaign: ${error.message}`);
    }
  };

  // Copy campaign share link to clipboard
  const handleCopyLink = (slug) => {
    const shareUrl = `${window.location.origin}/c/${slug}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(current => (current === slug ? null : current)), 1800);
    }).catch(err => {
      logger.error('Dashboard', 'Failed copying link', err);
    });
  };

  // Determine campaign status badge
  const getCampaignStatus = (campaign) => {
    const now = new Date();
    const start = new Date(campaign.start_date);
    const end = new Date(campaign.end_date);

    if (!campaign.is_active) {
      return { label: 'Paused', style: 'text-slate-600 ring-slate-300', dot: 'bg-slate-400' };
    }
    if (now < start) {
      return { label: 'Scheduled', style: 'text-amber-700 ring-amber-300', dot: 'bg-amber-500' };
    }
    if (now > end) {
      return { label: 'Expired', style: 'text-rose-700 ring-rose-300', dot: 'bg-rose-500' };
    }
    return { label: 'Active', style: 'text-emerald-700 ring-emerald-300', dot: 'bg-emerald-500' };
  };

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background text-foreground gap-4">
        <div className="w-10 h-10 rounded-full border-[3px] border-purple-500/25 border-t-purple-600 animate-spin"></div>
        <p className="text-sm text-slate-500">Loading your session…</p>
      </div>
    );
  }

  // Lockscreen for unauthenticated users (with Dev Mode bypass for offline testing)
  if (!user) {
    return (
      <div className="flex flex-col min-h-screen bg-background text-foreground">
        <DashboardHeader />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col items-center justify-center">
          <Card className="max-w-md w-full p-6 sm:p-8 rounded-2xl flex flex-col items-center text-center gap-6 animate-slide-up">
            <div className="w-12 h-12 rounded-2xl bg-purple-100 ring-1 ring-inset ring-purple-200 flex items-center justify-center text-purple-600">
              <Lock className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Access Locked</h1>
              <CardDescription className="max-w-xs mx-auto">
                The organiser dashboard is protected. Sign in to manage campaigns and view metrics.
              </CardDescription>
            </div>
            
            {/* Info Box explaining offline behavior */}
            {devBypassEnabled && (
              <div className="w-full p-4 rounded-xl border border-purple-200 bg-purple-50 flex gap-3 items-start text-left">
                <Terminal className="w-4 h-4 shrink-0 mt-0.5 text-purple-600" />
                <div className="flex flex-col gap-1 leading-relaxed">
                  <span className="text-sm font-medium text-slate-900">Local testing</span>
                  <span className="text-xs text-slate-600">Google Sign-In needs a local Supabase stack running in Docker. For offline testing, use the bypass option below.</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 w-full">
              {devBypassEnabled && (
                <Button onClick={signInWithDevMode} variant="accent" size="lg" className="w-full">
                  <Terminal className="w-4 h-4" />
                  <span>Developer Bypass (Offline Sandbox)</span>
                </Button>
              )}

              <Button onClick={signInWithGoogle} variant="light" size="lg" className="w-full">
                <GoogleIcon />
                <span>Sign In with Google</span>
              </Button>
            </div>
            
            <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
              Organiser accounts are isolated securely. Google sign-in registers your profile in Supabase automatically.
            </p>
          </Card>
        </main>
      </div>
    );
  }

  const overview = [
    { label: 'Active Campaigns', value: stats.activeCount, suffix: `/ ${campaigns.length} total`, icon: Sparkles, tone: 'text-purple-600 bg-purple-100' },
    { label: 'Total Views', value: stats.totalViews.toLocaleString(), icon: Eye, tone: 'text-sky-600 bg-sky-100' },
    { label: 'Total Downloads', value: stats.totalDownloads.toLocaleString(), icon: Download, tone: 'text-emerald-600 bg-emerald-100' },
    { label: 'Conversion Rate', value: `${stats.overallConversion}%`, icon: TrendingUp, tone: 'text-pink-600 bg-pink-100' },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <DashboardHeader />

      <main className="flex-1 w-full py-8 sm:py-12">
        <PageContainer className="flex flex-col gap-8 sm:gap-10">
        
        {/* Page heading */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-5">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">Organiser Dashboard</h1>
            <p className="text-slate-500 text-sm">Manage frames, schedule campaigns and track participant analytics.</p>
          </div>
          <Button onClick={() => setIsCreatorOpen(true)} className="w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            Create Campaign
          </Button>
        </div>

        {/* Aggregated Overview Cards */}
        {campaigns.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {overview.map(({ label, value, suffix, icon: Icon, tone }) => (
              <Card key={label} className="p-4 sm:p-5 flex flex-col gap-3 sm:gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow truncate">{label}</span>
                  <span className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center ${tone}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</span>
                  {suffix && <span className="text-xs text-slate-500">{suffix}</span>}
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Campaigns Listing Grid */}
        <section className="flex flex-col gap-5">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <span>Your Campaigns</span>
            <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-md bg-slate-200/70 text-xs font-medium text-slate-600 tabular-nums">
              {campaigns.length}
            </span>
          </h2>

          {loadingCampaigns ? (
            <div className="w-full py-20 flex flex-col items-center justify-center gap-4">
              <div className="w-8 h-8 rounded-full border-[3px] border-purple-500/20 border-t-purple-600 animate-spin"></div>
              <p className="text-sm text-slate-500">Loading campaigns…</p>
            </div>
          ) : campaigns.length === 0 ? (
            /* Empty State */
            <Card className="w-full py-16 sm:py-20 px-6 sm:px-8 flex flex-col items-center justify-center text-center gap-6 border-dashed border-slate-300">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 ring-1 ring-inset ring-purple-200 flex items-center justify-center text-purple-600">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-2 max-w-sm">
                <CardTitle className="text-lg">No campaigns yet</CardTitle>
                <CardDescription>
                  Launch your first branded frame campaign in under 5 minutes. Participants don&apos;t need to sign up.
                </CardDescription>
              </div>
              <Button onClick={() => setIsCreatorOpen(true)}>
                <Plus className="w-4 h-4" />
                Create Your First Campaign
              </Button>
            </Card>
          ) : (
            /* Card Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {campaigns.map(campaign => {
                const status = getCampaignStatus(campaign);
                const isCopied = copiedSlug === campaign.slug;
                return (
                  <Card key={campaign.id} className="card-hover overflow-hidden flex flex-col">

                    {/* Frame Visual Preview thumbnail */}
                    <div className="relative w-full aspect-[16/10] bg-slate-100 border-b border-slate-200/80 flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,rgba(15,23,42,0.06)_1px,transparent_1px)] [background-size:16px_16px]">
                      <img 
                        src={campaign.frame_url} 
                        alt="PNG Overlay Frame Preview" 
                        className="max-h-full max-w-full object-contain pointer-events-none p-4"
                        onError={(e) => { e.target.src = '/favicon.ico'; }}
                      />

                      {/* Status Badges */}
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-xxs font-medium ring-1 ring-inset bg-white/90 backdrop-blur shadow-xs ${status.style}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`}></span>
                          {status.label}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 h-6 px-2 rounded-full text-xxs font-medium ring-1 ring-inset ring-slate-200 bg-white/90 backdrop-blur shadow-xs text-slate-600"
                          title={campaign.is_public ? 'Public Profile Visibility Enabled' : 'Private'}
                        >
                          {campaign.is_public ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          {campaign.is_public ? 'Public' : 'Private'}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 flex flex-col gap-4 flex-1">
                      {/* Title and slug */}
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 text-base truncate" title={campaign.title}>
                          {campaign.title}
                        </h3>
                        <p className="text-slate-500 text-xs font-mono mt-1 truncate select-all">
                          /c/{campaign.slug}
                        </p>
                      </div>

                      {/* Stats row */}
                      <dl className="grid grid-cols-3 rounded-xl bg-slate-50 ring-1 ring-inset ring-slate-200/80 divide-x divide-slate-200/80">
                        <div className="px-3 py-2.5">
                          <dt className="eyebrow text-slate-500">Views</dt>
                          <dd className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">{(campaign.stats?.views || 0).toLocaleString()}</dd>
                        </div>
                        <div className="px-3 py-2.5">
                          <dt className="eyebrow text-slate-500">Downloads</dt>
                          <dd className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">{(campaign.stats?.downloads || 0).toLocaleString()}</dd>
                        </div>
                        <div className="px-3 py-2.5">
                          <dt className="eyebrow text-slate-500">Ends</dt>
                          <dd className="mt-0.5 text-sm font-medium text-slate-700 truncate" title={new Date(campaign.end_date).toLocaleDateString()}>
                            {new Date(campaign.end_date).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}
                          </dd>
                        </div>
                      </dl>

                      {/* Actions */}
                      <div className="flex items-center justify-between gap-2 mt-auto pt-1">
                        <div className="flex items-center gap-1">
                          <Button 
                            onClick={() => handleCopyLink(campaign.slug)}
                            title="Copy Shareable Link"
                            aria-label="Copy shareable link"
                            variant="ghost"
                            size="icon-sm"
                          >
                            {isCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </Button>
                          
                          <a 
                            href={`/c/${campaign.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="View Live Campaign Page"
                            aria-label="View live campaign page"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>

                          <Button 
                            onClick={() => handleToggleActive(campaign)}
                            title={campaign.is_active ? 'Pause Campaign' : 'Resume Campaign'}
                            aria-label={campaign.is_active ? 'Pause campaign' : 'Resume campaign'}
                            variant="ghost"
                            size="icon-sm"
                          >
                            {campaign.is_active ? (
                              <ToggleRight className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <ToggleLeft className="w-4 h-4" />
                            )}
                          </Button>

                          <Button 
                            onClick={() => setEditingCampaign(campaign)}
                            title="Edit Campaign"
                            aria-label="Edit campaign"
                            variant="ghost"
                            size="icon-sm"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>

                          <Button 
                            onClick={() => handleDeleteCampaign(campaign.id)}
                            title="Delete Campaign"
                            aria-label="Delete campaign"
                            variant="ghost-danger"
                            size="icon-sm"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>

                        <Button 
                          onClick={() => router.push(`/dashboard/campaign/${campaign.id}`)}
                          variant="secondary"
                          size="sm"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>Analytics</span>
                        </Button>
                      </div>
                    </div>

                  </Card>
                );
              })}
            </div>
          )}
        </section>
        </PageContainer>
      </main>

      {/* Campaign Creator Overlaid Wizard Modal */}
      {isCreatorOpen && (
        <CampaignCreator 
          onClose={() => {
            setIsCreatorOpen(false);
            fetchCampaigns();
          }}
        />
      )}

      {/* Campaign Editor Overlaid Modal */}
      {editingCampaign && (
        <CampaignEditor 
          campaign={editingCampaign}
          onClose={() => setEditingCampaign(null)}
          onUpdate={(updatedCampaign) => {
            // Update the campaign list in place instantly
            const updatedCampaignsList = campaigns.map(c => 
              c.id === updatedCampaign.id ? { ...c, ...updatedCampaign, stats: c.stats } : c
            );
            setCampaigns(updatedCampaignsList);
            
            // Instantly recalculate stats local values
            const now = new Date();
            const activeList = updatedCampaignsList.filter(c => {
              const start = new Date(c.start_date);
              const end = new Date(c.end_date);
              return c.is_active && now >= start && now <= end;
            });
            
            setStats(prev => ({
              ...prev,
              activeCount: activeList.length
            }));
            
            setEditingCampaign(null);
          }}
        />
      )}

    </div>
  );
}
