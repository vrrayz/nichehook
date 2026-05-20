import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import React, { useState, useEffect } from 'react';
import { 
    Search, Globe, Phone, Mail, Link as LinkIcon, CheckCircle2, 
    XCircle, AlertCircle, Trash2, Plus, RefreshCw, Send, 
    SlidersHorizontal, Download, ExternalLink, Sparkles,
    Database, Activity, Check, Play, Wifi, Settings
} from 'lucide-react';
import { 
    AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid 
} from 'recharts';

// Define interface for types
interface Lead {
    id: number;
    lead_search_id: number;
    business_name: string;
    address: string | null;
    phone: string | null;
    website: string | null;
    emails: string[] | null;
    socials: Record<string, string> | null;
    email_verification_status: 'unverified' | 'valid' | 'invalid';
    webhook_status: 'pending' | 'sent' | 'failed';
    created_at: string;
}

interface LeadSearch {
    id: number;
    niche: string;
    city: string;
    status: 'pending' | 'scraping' | 'completed' | 'failed';
    leads_found_count: number;
    created_at: string;
}

interface WebhookConfig {
    id: number;
    name: string;
    url: string;
    headers: { key: string; value: string }[] | null;
    is_active: boolean;
}

interface DashboardProps {
    stats: {
        totalSearches: number;
        totalLeads: number;
        verifiedEmailRate: number;
        pushedToCrmCount: number;
    };
    searches: LeadSearch[];
    leads: Lead[];
    webhooks: WebhookConfig[];
    chartData: { date: string; leads: number }[];
    serperKeySet: boolean;
}

export default function Dashboard({ 
    stats, 
    searches, 
    leads, 
    webhooks, 
    chartData, 
    serperKeySet 
}: DashboardProps) {
    const pageProps = usePage().props;
    const flash = pageProps.flash as { type?: 'success' | 'error'; message?: string } | null;

    // Search launch form
    const { data: searchData, setData: setSearchData, post: postSearch, processing: searchProcessing, reset: resetSearch } = useForm({
        niche: '',
        city: '',
        demo_mode: !serperKeySet, // Default to demo mode if API key is not configured
    });

    // Webhook form
    const { data: hookData, setData: setHookData, post: postHook, processing: hookProcessing, reset: resetHook } = useForm({
        id: null as number | null,
        name: '',
        url: '',
        headers: [{ key: '', value: '' }] as { key: string; value: string }[],
        is_active: true,
    });

    // Active state filters
    const [selectedSearchId, setSelectedSearchId] = useState<number | null>(null);
    const [emailFilter, setEmailFilter] = useState<string>('all');
    const [leadSearchQuery, setLeadSearchQuery] = useState<string>('');
    
    // Testing state for webhooks
    const [testingWebhookId, setTestingWebhookId] = useState<number | null>(null);
    const [webhookTestResult, setWebhookTestResult] = useState<Record<number, { success: boolean; status: number; msg: string; time: number }>>({});

    // Live terminal output simulator to show background worker activity
    const [logs, setLogs] = useState<string[]>([
        'System initialized. Awaiting leads search triggers...',
        'Queue worker connected successfully. Driver: database.',
        'Webhook dispatch dispatcher online.'
    ]);

    // Add visual logs based on search status changes
    useEffect(() => {
        const activeSearch = searches.find(s => s.status === 'scraping' || s.status === 'pending');
        if (activeSearch) {
            const interval = setInterval(() => {
                const stepLogs = [
                    `[Job #${activeSearch.id}] Scraper dispatched for '${activeSearch.niche}' in '${activeSearch.city}'...`,
                    `[Job #${activeSearch.id}] Resolving places listings...`,
                    `[Job #${activeSearch.id}] Scrape Completed. Found leads, dispatching website enrichment jobs...`,
                    `[Worker] Crawling business domains to find social handles and email addresses...`,
                    `[Worker] Crawling pages: index, contact, about...`,
                    `[Verifier] Running DNS MX checks on discovered lead emails...`,
                    `[Webhook] Dispatching lead details to active CRM endpoints...`
                ];
                setLogs(prev => [stepLogs[Math.floor(Math.random() * stepLogs.length)], ...prev.slice(0, 15)]);
            }, 3000);
            return () => clearInterval(interval);
        }
    }, [searches]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        postSearch(route('searches.store'), {
            onSuccess: () => {
                resetSearch('niche', 'city');
                setLogs(prev => [
                    `[Trigger] Search requested for '${searchData.niche}' in '${searchData.city}'. Dispatching background queue jobs...`,
                    ...prev
                ]);
            }
        });
    };

    const handleWebhookSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        postHook(route('webhooks.store'), {
            onSuccess: () => {
                resetHook();
                setHookData('headers', [{ key: '', value: '' }]);
            }
        });
    };

    const deleteSearch = (id: number) => {
        if (confirm('Are you sure you want to delete this search and all its leads?')) {
            router.delete(route('searches.destroy', id), {
                onSuccess: () => {
                    if (selectedSearchId === id) setSelectedSearchId(null);
                    setLogs(prev => [`[System] Search record #${id} deleted from database.`, ...prev]);
                }
            });
        }
    };

    const deleteWebhook = (id: number) => {
        if (confirm('Are you sure you want to delete this webhook integration?')) {
            router.delete(route('webhooks.destroy', id));
        }
    };

    const testWebhookConnection = async (id: number) => {
        setTestingWebhookId(id);
        try {
            const response = await fetch(route('webhooks.test', id), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || ''
                }
            });
            const result = await response.json();
            
            setWebhookTestResult(prev => ({
                ...prev,
                [id]: {
                    success: result.success,
                    status: result.status_code,
                    msg: result.message,
                    time: result.response_time
                }
            }));
            
            setLogs(prev => [
                `[Test] Hook #${id} test executed. Status: ${result.status_code} (${result.message}) in ${result.response_time}ms.`,
                ...prev
            ]);
        } catch (err) {
            setWebhookTestResult(prev => ({
                ...prev,
                [id]: { success: false, status: 500, msg: 'Network Error', time: 0 }
            }));
        } finally {
            setTestingWebhookId(null);
        }
    };

    const pushLeadManually = (leadId: number) => {
        router.post(route('leads.push', leadId), {}, {
            onSuccess: () => {
                setLogs(prev => [`[Manual Push] Triggered webhook push for Lead #${leadId}...`, ...prev]);
            }
        });
    };

    // Filter leads
    const filteredLeads = leads.filter(lead => {
        // Filter by selected search
        if (selectedSearchId && lead.lead_search_id !== selectedSearchId) return false;
        
        // Filter by email status
        if (emailFilter === 'verified' && lead.email_verification_status !== 'valid') return false;
        if (emailFilter === 'unverified' && lead.email_verification_status === 'valid') return false;
        if (emailFilter === 'no_emails' && lead.emails && lead.emails.length > 0) return false;
        if (emailFilter === 'has_emails' && (!lead.emails || lead.emails.length === 0)) return false;

        // Filter by text search
        if (leadSearchQuery) {
            const query = leadSearchQuery.toLowerCase();
            return (
                lead.business_name.toLowerCase().includes(query) ||
                (lead.website && lead.website.toLowerCase().includes(query)) ||
                (lead.phone && lead.phone.includes(query)) ||
                (lead.emails && lead.emails.some(e => e.toLowerCase().includes(query)))
            );
        }

        return true;
    });

    // Header values
    const selectedSearchDetails = searches.find(s => s.id === selectedSearchId);

    // Header row config helper
    const addHeaderRow = () => {
        setHookData('headers', [...hookData.headers, { key: '', value: '' }]);
    };

    const removeHeaderRow = (index: number) => {
        const newHeaders = [...hookData.headers];
        newHeaders.splice(index, 1);
        setHookData('headers', newHeaders);
    };

    const handleHeaderChange = (index: number, field: 'key' | 'value', value: string) => {
        const newHeaders = [...hookData.headers];
        newHeaders[index][field] = value;
        setHookData('headers', newHeaders);
    };

    // Export leads to CSV
    const exportCSV = () => {
        if (filteredLeads.length === 0) return;
        
        const headers = ['Business Name', 'Website', 'Phone', 'Address', 'Emails', 'Socials', 'Email Status', 'Webhook Status', 'Scraped At'];
        const rows = filteredLeads.map(l => [
            `"${l.business_name.replace(/"/g, '""')}"`,
            l.website || '',
            l.phone || '',
            `"${(l.address || '').replace(/"/g, '""')}"`,
            `"${(l.emails || []).join(', ')}"`,
            `"${Object.entries(l.socials || {}).map(([k, v]) => `${k}: ${v}`).join(' | ')}"`,
            l.email_verification_status,
            l.webhook_status,
            l.created_at
        ]);

        const csvContent = "data:text/csv;charset=utf-8," 
            + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
            
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `localleads_${selectedSearchId ? `job_${selectedSearchId}` : 'all'}_${nowDateSlug()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Export leads to JSON
    const exportJSON = () => {
        if (filteredLeads.length === 0) return;
        
        const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
            JSON.stringify(filteredLeads, null, 2)
        )}`;
        
        const link = document.createElement("a");
        link.setAttribute("href", jsonString);
        link.setAttribute("download", `localleads_${selectedSearchId ? `job_${selectedSearchId}` : 'all'}_${nowDateSlug()}.json`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const nowDateSlug = () => {
        const d = new Date();
        return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    };

    return (
        <AuthenticatedLayout>
            <Head title="Lead Scraper & Delivery Console" />

            <div className="min-h-screen bg-[#080B11] text-gray-100 py-8 px-4 sm:px-6 lg:px-8">
                
                {/* --- HEADER TITLE BANNER --- */}
                <div className="max-w-7xl mx-auto mb-8 flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-800/80 pb-6">
                    <div>
                        <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center glow-emerald">
                                <Sparkles className="h-5 w-5 text-white animate-pulse" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-emerald-400 bg-clip-text text-transparent">
                                    LocalLeadDelivery
                                </h1>
                                <p className="text-xs text-slate-400 mt-0.5">Automated local scraping, enrichment & outreach pipeline</p>
                            </div>
                        </div>
                    </div>

                    <div className="mt-4 md:mt-0 flex items-center space-x-3">
                        {/* API Config Mode Indicator */}
                        {serperKeySet ? (
                            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold glow-emerald">
                                <span className="h-2 w-2 rounded-full bg-emerald-400 pulse-glow-dot"></span>
                                <Wifi className="h-3 w-3 inline" />
                                <span>Serper.dev Engine Active</span>
                            </div>
                        ) : (
                            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold glow-cyan">
                                <span className="h-2 w-2 rounded-full bg-cyan-400 pulse-glow-dot"></span>
                                <Database className="h-3 w-3 inline" />
                                <span>Demo Mode (Zero-Config Sim)</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* --- FLASH MESSAGE ALERTS --- */}
                {flash?.message && (
                    <div className="max-w-7xl mx-auto mb-8">
                        <div className={`p-4 rounded-xl flex items-start space-x-3 border ${
                            flash.type === 'success' 
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                                : 'bg-red-500/10 border-red-500/30 text-red-400'
                        }`}>
                            {flash.type === 'success' ? (
                                <CheckCircle2 className="h-5 w-5 shrink-0" />
                            ) : (
                                <AlertCircle className="h-5 w-5 shrink-0" />
                            )}
                            <div>
                                <p className="text-sm font-medium">{flash.message}</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* --- STATS OVERVIEW CARDS --- */}
                <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    {/* STAT 1: TOTAL SCRAPED */}
                    <div className="glass-card rounded-2xl p-5 relative overflow-hidden glass-card-hover">
                        <div className="absolute right-4 top-4 text-slate-800">
                            <Search className="h-8 w-8" />
                        </div>
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Leads Scraped</p>
                        <h3 className="text-3xl font-extrabold mt-2 text-white bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
                            {stats.totalLeads}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">Found across {stats.totalSearches} targets</p>
                    </div>

                    {/* STAT 2: VERIFIED RATE */}
                    <div className="glass-card rounded-2xl p-5 relative overflow-hidden glass-card-hover">
                        <div className="absolute right-4 top-4 text-emerald-950">
                            <CheckCircle2 className="h-8 w-8" />
                        </div>
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Email Deliverability</p>
                        <div className="flex items-baseline space-x-2 mt-2">
                            <h3 className="text-3xl font-extrabold text-emerald-400 text-glow">
                                {stats.verifiedEmailRate}%
                            </h3>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Verified with MX record lookups</p>
                    </div>

                    {/* STAT 3: CRM DISPATCHED */}
                    <div className="glass-card rounded-2xl p-5 relative overflow-hidden glass-card-hover">
                        <div className="absolute right-4 top-4 text-cyan-950">
                            <Send className="h-8 w-8" />
                        </div>
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pushed to CRMs</p>
                        <h3 className="text-3xl font-extrabold mt-2 text-cyan-400 text-glow">
                            {stats.pushedToCrmCount}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">Delivered via active webhooks</p>
                    </div>

                    {/* STAT 4: WEBHOOKS ACTIVE */}
                    <div className="glass-card rounded-2xl p-5 relative overflow-hidden glass-card-hover">
                        <div className="absolute right-4 top-4 text-slate-800">
                            <SlidersHorizontal className="h-8 w-8" />
                        </div>
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Integrations</p>
                        <h3 className="text-3xl font-extrabold mt-2 text-white">
                            {webhooks.filter(w => w.is_active).length} <span className="text-sm font-medium text-slate-400">/ {webhooks.length}</span>
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">Active receiver webhooks</p>
                    </div>
                </div>

                {/* --- ANALYTICS SECTION --- */}
                <div className="max-w-7xl mx-auto mb-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Recharts Area Chart */}
                    <div className="glass-card rounded-2xl p-6 lg:col-span-2">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center">
                                <Activity className="h-4 w-4 mr-2 text-emerald-400" />
                                Lead Acquisition History
                            </h3>
                            <span className="text-xs text-slate-500">Daily collections (last 14 days)</span>
                        </div>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.2}/>
                                            <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                                    <XAxis dataKey="date" stroke="#64748B" fontSize={10} tickLine={false} />
                                    <YAxis stroke="#64748B" fontSize={10} tickLine={false} />
                                    <Tooltip 
                                        contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.08)', borderRadius: '12px' }}
                                        labelStyle={{ color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                                    />
                                    <Area type="monotone" dataKey="leads" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorLeads)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* LIVE CRAWLER SYSTEM LOGS TERMINAL */}
                    <div className="glass-card rounded-2xl p-6 flex flex-col">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-4 flex items-center">
                            <Activity className="h-4 w-4 mr-2 text-emerald-400 animate-pulse" />
                            Live Background Activity Feed
                        </h3>
                        <div className="flex-1 bg-black/40 rounded-xl p-4 font-mono text-xs text-slate-300 overflow-y-auto max-h-[220px] border border-slate-900">
                            {logs.map((log, index) => (
                                <div key={index} className="mb-2 leading-relaxed flex items-start">
                                    <span className="text-emerald-500 mr-2 shrink-0">➜</span>
                                    <span>{log}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* --- SCRAPE CONTROL GRID & INTEGRATIONS --- */}
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
                    
                    {/* COLUMN 1: SCRAPER LAUNCHER (5/12 width) */}
                    <div className="lg:col-span-5 flex flex-col gap-6">
                        {/* Search Panel */}
                        <div className="glass-card rounded-2xl p-6">
                            <h3 className="text-lg font-bold text-white mb-4 flex items-center">
                                <Sparkles className="h-5 w-5 mr-2 text-emerald-400" />
                                Launch New Lead Scraper
                            </h3>
                            <form onSubmit={handleSearchSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Search Niche</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            required
                                            value={searchData.niche}
                                            onChange={e => setSearchData('niche', e.target.value)}
                                            placeholder="e.g. Plumbers, Local Gyms, Dentists"
                                            className="w-full bg-[#0d121f]/80 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-gray-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                        />
                                        <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Target City & State</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            required
                                            value={searchData.city}
                                            onChange={e => setSearchData('city', e.target.value)}
                                            placeholder="e.g. Austin, TX or Miami, FL"
                                            className="w-full bg-[#0d121f]/80 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-gray-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                        />
                                        <Globe className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
                                    </div>
                                </div>

                                <div className="flex items-center space-x-2 py-1">
                                    <input
                                        type="checkbox"
                                        id="demo_mode"
                                        checked={searchData.demo_mode}
                                        onChange={e => setSearchData('demo_mode', e.target.checked)}
                                        className="h-4 w-4 rounded bg-[#0d121f] border-slate-800 text-emerald-500 focus:ring-emerald-500/50"
                                    />
                                    <label htmlFor="demo_mode" className="text-xs font-semibold text-slate-400 select-none">
                                        Run in Demo Simulator Mode (Zero Cost)
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    disabled={searchProcessing}
                                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-bold text-sm tracking-wide shadow-lg hover:shadow-emerald-500/10 flex items-center justify-center space-x-2 transition disabled:opacity-50"
                                >
                                    {searchProcessing ? (
                                        <RefreshCw className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Play className="h-4 w-4 fill-current" />
                                    )}
                                    <span>Dispatch Scrape Pipeline</span>
                                </button>
                            </form>
                        </div>

                        {/* Search History */}
                        <div className="glass-card rounded-2xl p-6 flex-1 max-h-[300px] overflow-y-auto">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">Searches Pipeline Log</h3>
                                {selectedSearchId && (
                                    <button 
                                        onClick={() => setSelectedSearchId(null)}
                                        className="text-xs font-medium text-emerald-400 hover:underline flex items-center"
                                    >
                                        Show All Leads
                                    </button>
                                )}
                            </div>

                            {searches.length === 0 ? (
                                <div className="text-center py-6 text-slate-500 text-sm">
                                    No scrape jobs executed yet.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {searches.map(s => {
                                        const isSelected = selectedSearchId === s.id;
                                        return (
                                            <div 
                                                key={s.id}
                                                onClick={() => setSelectedSearchId(isSelected ? null : s.id)}
                                                className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                                                    isSelected 
                                                        ? 'bg-emerald-500/5 border-emerald-500/40' 
                                                        : 'bg-slate-900/35 border-slate-800/60 hover:border-slate-700'
                                                }`}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <h4 className="font-bold text-sm text-white truncate">{s.niche}</h4>
                                                    <p className="text-xs text-slate-400 truncate">{s.city}</p>
                                                    <span className="text-[10px] text-slate-500 mt-0.5 block">{new Date(s.created_at).toLocaleDateString()}</span>
                                                </div>

                                                <div className="flex items-center space-x-2 shrink-0 ml-3">
                                                    {/* Status Badge */}
                                                    {s.status === 'scraping' ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                            <RefreshCw className="h-2 w-2 mr-1 animate-spin" />
                                                            Scraping
                                                        </span>
                                                    ) : s.status === 'completed' ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                            {s.leads_found_count} leads
                                                        </span>
                                                    ) : s.status === 'failed' ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                                                            Failed
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
                                                            Pending
                                                        </span>
                                                    )}

                                                    {/* Delete button */}
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            deleteSearch(s.id);
                                                        }}
                                                        className="p-1 rounded-lg hover:bg-red-500/15 text-slate-500 hover:text-red-400 transition"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* COLUMN 2: CRM WEBHOOK INTEGRATIONS (7/12 width) */}
                    <div className="lg:col-span-7 glass-card rounded-2xl p-6">
                        <h3 className="text-lg font-bold text-white mb-4 flex items-center">
                            <Settings className="h-5 w-5 mr-2 text-cyan-400" />
                            Active CRM Webhook Dispatches
                        </h3>

                        {/* Integration form */}
                        <form onSubmit={handleWebhookSubmit} className="mb-6 p-4 rounded-xl bg-slate-900/40 border border-slate-800/80 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Integration Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={hookData.name}
                                        onChange={e => setHookData('name', e.target.value)}
                                        placeholder="e.g. Instantly Cold CRM, Lemlist"
                                        className="w-full bg-[#0d121f] border border-slate-800 rounded-xl py-2 px-3 text-xs text-gray-200 focus:outline-none focus:border-cyan-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Webhook URL</label>
                                    <input
                                        type="url"
                                        required
                                        value={hookData.url}
                                        onChange={e => setHookData('url', e.target.value)}
                                        placeholder="https://hooks.zapier.com/hooks/catch/..."
                                        className="w-full bg-[#0d121f] border border-slate-800 rounded-xl py-2 px-3 text-xs text-gray-200 focus:outline-none focus:border-cyan-500"
                                    />
                                </div>
                            </div>

                            {/* Headers sub-inputs */}
                            <div>
                                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                                    <span>Custom Headers (e.g. Api Auth keys)</span>
                                    <button 
                                        type="button" 
                                        onClick={addHeaderRow}
                                        className="text-[10px] text-cyan-400 hover:underline flex items-center font-bold"
                                    >
                                        <Plus className="h-3 w-3 mr-0.5" /> Add Row
                                    </button>
                                </label>
                                <div className="space-y-2 mt-2">
                                    {hookData.headers.map((hdr, idx) => (
                                        <div key={idx} className="flex items-center space-x-2">
                                            <input
                                                type="text"
                                                placeholder="Key: Authorization, X-API-KEY"
                                                value={hdr.key}
                                                onChange={e => handleHeaderChange(idx, 'key', e.target.value)}
                                                className="w-1/2 bg-[#0d121f] border border-slate-800 rounded-lg py-1 px-2.5 text-[11px] text-gray-200 focus:outline-none"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Value"
                                                value={hdr.value}
                                                onChange={e => handleHeaderChange(idx, 'value', e.target.value)}
                                                className="w-1/2 bg-[#0d121f] border border-slate-800 rounded-lg py-1 px-2.5 text-[11px] text-gray-200 focus:outline-none"
                                            />
                                            {hookData.headers.length > 1 && (
                                                <button 
                                                    type="button" 
                                                    onClick={() => removeHeaderRow(idx)}
                                                    className="p-1 text-slate-500 hover:text-red-400"
                                                >
                                                    <XCircle className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={hookProcessing}
                                className="py-2 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md transition disabled:opacity-50"
                            >
                                Save CRM Connection
                            </button>
                        </form>

                        {/* List Webhooks */}
                        {webhooks.length === 0 ? (
                            <div className="text-center py-6 text-slate-500 text-xs border border-dashed border-slate-800/80 rounded-xl bg-[#080B11]/50">
                                No CRM webhook configurations mapped yet.
                            </div>
                        ) : (
                            <div className="space-y-3 max-h-[220px] overflow-y-auto">
                                {webhooks.map(w => {
                                    const testResult = webhookTestResult[w.id];
                                    return (
                                        <div key={w.id} className="p-3 bg-slate-900/20 border border-slate-800/60 rounded-xl flex flex-col md:flex-row md:items-center md:justify-between">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center space-x-2">
                                                    <span className="h-2 w-2 rounded-full bg-emerald-400 glow-emerald"></span>
                                                    <h4 className="font-bold text-sm text-white">{w.name}</h4>
                                                    {!w.is_active && (
                                                        <span className="px-1.5 py-0.5 rounded text-[8px] bg-slate-800 text-slate-400">Inactive</span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-500 truncate mt-0.5">{w.url}</p>
                                            </div>

                                            <div className="mt-3 md:mt-0 flex items-center space-x-2 shrink-0">
                                                {/* Live Test Feedback */}
                                                {testResult && (
                                                    <div className={`px-2 py-1 rounded text-[10px] font-mono flex items-center space-x-1 ${
                                                        testResult.success 
                                                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15' 
                                                            : 'bg-red-500/10 text-red-400 border border-red-500/15'
                                                    }`}>
                                                        <span>{testResult.status}</span>
                                                        <span>({testResult.time}ms)</span>
                                                    </div>
                                                )}

                                                <button
                                                    onClick={() => testWebhookConnection(w.id)}
                                                    disabled={testingWebhookId === w.id}
                                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 flex items-center space-x-1 border border-slate-700 transition"
                                                >
                                                    {testingWebhookId === w.id ? (
                                                        <RefreshCw className="h-3 w-3 animate-spin" />
                                                    ) : (
                                                        <Play className="h-3 w-3" />
                                                    )}
                                                    <span>Test Dispatch</span>
                                                </button>

                                                <button
                                                    onClick={() => deleteWebhook(w.id)}
                                                    className="p-2 rounded-lg hover:bg-red-500/15 text-slate-500 hover:text-red-400 transition border border-transparent"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* --- LEADS EXPLORER SECTION (FULL WIDTH) --- */}
                <div className="max-w-7xl mx-auto glass-card rounded-2xl overflow-hidden">
                    
                    {/* Header Explorer Panel */}
                    <div className="p-6 border-b border-slate-800/80 bg-slate-900/10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                            <h3 className="text-lg font-bold text-white flex items-center">
                                <Database className="h-5 w-5 mr-2 text-emerald-400" />
                                Scraped Leads Explorer
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">
                                {selectedSearchId 
                                    ? `Showing leads for ${selectedSearchDetails?.niche} in ${selectedSearchDetails?.city}` 
                                    : 'Showing all scraped business leads'} 
                                {filteredLeads.length > 0 && ` (${filteredLeads.length} leads matched)`}
                            </p>
                        </div>

                        {/* Actions & Filters */}
                        <div className="flex flex-wrap items-center gap-3">
                            {/* Text search */}
                            <div className="relative">
                                <input
                                    type="text"
                                    value={leadSearchQuery}
                                    onChange={e => setLeadSearchQuery(e.target.value)}
                                    placeholder="Filter by name, domain, mail..."
                                    className="bg-[#0d121f] border border-slate-800 rounded-xl py-1.5 pl-8 pr-3 text-xs text-gray-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-[180px]"
                                />
                                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                            </div>

                            {/* Email filter select */}
                            <div className="relative">
                                <select
                                    value={emailFilter}
                                    onChange={e => setEmailFilter(e.target.value)}
                                    className="bg-[#0d121f] border border-slate-800 rounded-xl py-1.5 pl-3 pr-8 text-xs text-gray-300 focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer"
                                >
                                    <option value="all">All Deliverability</option>
                                    <option value="verified">Verified Deliverable</option>
                                    <option value="unverified">Unverified/Pending</option>
                                    <option value="has_emails">Has Emails</option>
                                    <option value="no_emails">No Emails</option>
                                </select>
                            </div>

                            {/* Export Buttons */}
                            {filteredLeads.length > 0 && (
                                <div className="flex items-center space-x-1.5">
                                    <button 
                                        onClick={exportCSV}
                                        className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold flex items-center space-x-1 border border-slate-700"
                                    >
                                        <Download className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">CSV</span>
                                    </button>
                                    <button 
                                        onClick={exportJSON}
                                        className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold flex items-center space-x-1 border border-slate-700"
                                    >
                                        <Download className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">JSON</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Table View */}
                    <div className="overflow-x-auto">
                        {filteredLeads.length === 0 ? (
                            <div className="text-center py-12 text-slate-500 text-sm">
                                {leads.length === 0 
                                    ? 'No business records exist. Launch a search above to crawl local listings!' 
                                    : 'No leads matching the current filter criteria.'}
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-800/80 bg-slate-900/20 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                        <th className="py-4 px-6">Business Name / Location</th>
                                        <th className="py-4 px-6">Domain / Contact</th>
                                        <th className="py-4 px-6 text-center">Verified Emails</th>
                                        <th className="py-4 px-6 text-center">Social Profiles</th>
                                        <th className="py-4 px-6 text-center">Email Verification</th>
                                        <th className="py-4 px-6 text-center">CRM Delivery</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50 text-xs">
                                    {filteredLeads.map(l => (
                                        <tr key={l.id} className="hover:bg-slate-900/10 transition">
                                            {/* Business Name & Address */}
                                            <td className="py-4 px-6">
                                                <div className="font-bold text-white">{l.business_name}</div>
                                                <div className="text-[10px] text-slate-400 mt-1 max-w-[260px] truncate">{l.address || 'No Address Listed'}</div>
                                            </td>

                                            {/* Domain / Contacts */}
                                            <td className="py-4 px-6">
                                                {l.website ? (
                                                    <a 
                                                        href={l.website} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer" 
                                                        className="text-cyan-400 hover:underline flex items-center font-medium"
                                                    >
                                                        <Globe className="h-3 w-3 mr-1 shrink-0" />
                                                        <span className="truncate max-w-[150px]">{l.website.replace('https://www.', '').replace('http://www.', '').replace('https://', '').replace('http://', '')}</span>
                                                        <ExternalLink className="h-2.5 w-2.5 ml-1 shrink-0 opacity-70" />
                                                    </a>
                                                ) : (
                                                    <span className="text-slate-500 italic">No Website</span>
                                                )}

                                                {l.phone && (
                                                    <div className="text-[10px] text-slate-400 mt-1 flex items-center">
                                                        <Phone className="h-3 w-3 mr-1 shrink-0 text-slate-500" />
                                                        <span>{l.phone}</span>
                                                    </div>
                                                )}
                                            </td>

                                            {/* Email discovery list */}
                                            <td className="py-4 px-6 text-center">
                                                {l.emails && l.emails.length > 0 ? (
                                                    <div className="flex flex-col items-center gap-1.5">
                                                        {l.emails.map((e, idx) => (
                                                            <div key={idx} className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center max-w-[180px] truncate">
                                                                <Mail className="h-2.5 w-2.5 mr-1 shrink-0 text-slate-500" />
                                                                <span className="truncate">{e}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-600 italic">Scanning...</span>
                                                )}
                                            </td>

                                            {/* Social Handles */}
                                            <td className="py-4 px-6">
                                                <div className="flex items-center justify-center gap-2">
                                                    {l.socials && Object.keys(l.socials).length > 0 ? (
                                                        Object.entries(l.socials).map(([net, url]) => (
                                                            <a 
                                                                key={net} 
                                                                href={url} 
                                                                target="_blank" 
                                                                rel="noopener noreferrer" 
                                                                title={net}
                                                                className="h-6 w-6 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white border border-slate-700 transition"
                                                            >
                                                                <span className="text-[10px] font-bold uppercase truncate max-w-[12px]">{net.charAt(0)}</span>
                                                            </a>
                                                        ))
                                                    ) : (
                                                        <span className="text-slate-600 italic text-[10px]">None</span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Verification tag */}
                                            <td className="py-4 px-6 text-center">
                                                {l.email_verification_status === 'valid' ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 glow-emerald">
                                                        <Check className="h-2.5 w-2.5 mr-1" />
                                                        Valid MX
                                                    </span>
                                                ) : l.email_verification_status === 'invalid' ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                                                        <XCircle className="h-2.5 w-2.5 mr-1" />
                                                        Invalid
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                                                        <RefreshCw className="h-2.5 w-2.5 mr-1 animate-spin" />
                                                        Scanning
                                                    </span>
                                                )}
                                            </td>

                                            {/* Webhook integration status */}
                                            <td className="py-4 px-6 text-center">
                                                {l.webhook_status === 'sent' ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 glow-cyan">
                                                        <Check className="h-2.5 w-2.5 mr-1" />
                                                        Pushed
                                                    </span>
                                                ) : l.webhook_status === 'failed' ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                                                        <AlertCircle className="h-2.5 w-2.5 mr-1" />
                                                        Failed
                                                    </span>
                                                ) : l.webhook_status === 'pending' ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse">
                                                        <RefreshCw className="h-2.5 w-2.5 mr-1 animate-spin" />
                                                        Queued
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-500">-</span>
                                                )}
                                            </td>

                                            {/* Manual dispatch push button */}
                                            <td className="py-4 px-6 text-right">
                                                <button
                                                    onClick={() => pushLeadManually(l.id)}
                                                    disabled={l.email_verification_status === 'unverified'}
                                                    title="Manually dispatch to CRMs"
                                                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 hover:text-white border border-slate-700 transition disabled:opacity-30 disabled:pointer-events-none"
                                                >
                                                    <Send className="h-2.5 w-2.5 inline mr-1" /> Push CRM
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

            </div>
        </AuthenticatedLayout>
    );
}
